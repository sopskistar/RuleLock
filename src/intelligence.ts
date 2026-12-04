import {decimalUnits, evaluateRule, type Candle, type SettlementRule} from './rule.ts';

export const observationMaxAge = 120_000;
export const binanceHost = 'https://data-api.binance.vision';
const minute = 60_000;

export function candlePath(limit: string, cutoff?: number, asset = 'SOL') {
  return '/api/v3/klines?' + new URLSearchParams({symbol:asset+'USDT', interval:'1m', limit,
    ...(cutoff ? {endTime:String(cutoff-1)} : {})});
}

export function completedCandles(payload: unknown, checkedAt: number): Candle[] {
  if (!Array.isArray(payload)) return [];
  const unique = new Map<number, Candle>();
  for (const bar of payload) {
    if (!Array.isArray(bar) || !Number.isSafeInteger(bar[0]) || bar[0] <= 0 || bar[0] % minute ||
      bar[6] !== bar[0] + minute - 1 || bar[6] >= checkedAt ||
      !bar.slice(1,5).every(value => typeof value === 'string' && /^\d{1,12}(\.\d{1,8})?$/.test(value))) continue;
    unique.set(bar[0],{openTime:bar[0],open:bar[1],high:bar[2],low:bar[3],close:bar[4],closeTime:bar[6]});
  }
  return [...unique.values()].sort((a,b)=>a.openTime-b.openTime);
}

export function boundaryFacts(rule: SettlementRule, candles: readonly Candle[], now: number) {
  const latest = candles.at(-1);
  if (!latest) return null;
  const current = decimalUnits(latest.close);
  const edges = rule.type === 'threshold'
    ? [{label:'strike', price:rule.strike, above:(v: bigint,b: bigint)=>v>b}]
    : [rule.lower,rule.upper].map((price,i)=>({label:i?'upper':'lower',price,above:(v:bigint,b:bigint)=>v>=b}));
  const distance = (price:string) => {
    const delta = current - decimalUnits(price);
    return Number(delta < 0n ? -delta : delta) / 1e8;
  };
  const nearest = edges.reduce((a,b)=>distance(a.price)<=distance(b.price)?a:b);
  const crossings = edges.flatMap(edge => {
    const boundary=decimalUnits(edge.price);
    for(let i=candles.length-1;i>0;i--) {
      const after=candles[i], before=candles[i-1];
      if(after.openTime-before.openTime!==minute) continue;
      const first=edge.above(decimalUnits(before.close),boundary);
      const second=edge.above(decimalUnits(after.close),boundary);
      if(first!==second) return [{boundary:edge.price,edge:edge.label,direction:second?'up':'down',
        from:before.close,to:after.close,at:after.closeTime}];
    }
    return [];
  }).sort((a,b)=>b.at-a.at);
  const hypothetical=evaluateRule([latest],latest.closeTime+1,rule,null);
  return {close:latest.close,at:latest.closeTime,fresh:now-latest.closeTime<=observationMaxAge,
    nearest:{price:nearest.price,edge:nearest.label,distance:distance(nearest.price)},
    position:current===decimalUnits(nearest.price)?'at boundary':
      rule.type==='bracket'?(hypothetical.result==='yes'?'inside bracket':'outside bracket'):
        (hypothetical.result==='yes'?'above strike':'below strike'),
    crossings};
}

export function compatible(markets: readonly {cutoff:number|null; model:(SettlementRule & {source:string;asset?:string})|null}[]) {
  const first=markets[0];
  return markets.length>=2 && first?.model && first.cutoff
    ? markets.every(m=>m.cutoff===first.cutoff && m.model?.source===first.model?.source && m.model?.asset===first.model?.asset)
    : false;
}

export function verificationState(rule:SettlementRule, cutoff:number, candles:readonly Candle[], official:string, now:number) {
  if(now<cutoff) return {state:'tracking'};
  const binary=official==='yes'||official==='no' ? official : null;
  const result=evaluateRule(candles,cutoff,rule,binary);
  if(!result.result) return {state:now-cutoff<120_000?'awaiting-observation':'evidence-unavailable'};
  return {state:result.state==='match'?'verified':result.state==='mismatch'?'mismatch':
    official?'official-nonbinary':'awaiting-resolution', independent:result.result, decisive:result.candle};
}
