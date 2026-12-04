import {binanceHost, boundaryFacts, candlePath, completedCandles, compatible, verificationState} from './intelligence.ts';
import {decimalUnits, evaluateRule, type SettlementRule} from './rule.ts';
import bracket from '../evidence/sol-noon-bracket.json' with {type: 'json'};
import evidence from '../evidence/sol-noon.json' with {type: 'json'};

const base = 'https://api.jup.ag/prediction/v1';
export const categories = ['crypto', 'sports', 'politics', 'esports', 'culture', 'economics', 'tech'];
const idPattern = /^(?:POLY|KALSHI|BISON)-[A-Za-z0-9-]{1,110}$/;
const entries = new Map<string, {expires: number; data: Snapshot}>();
const pending = new Map<string, Promise<Snapshot>>();
let nextRead = 0;

type Snapshot = {data: unknown; checkedAt: number};
type RecordData = Record<string, unknown>;
const record = (value: unknown): RecordData => value && typeof value === 'object' && !Array.isArray(value) ? value as RecordData : {};
const str = (value: unknown) => typeof value === 'string' ? value : '';
const num = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
const compact = (value: string) => value.replace(/\s+/g, ' ').trim();
const listedRule = compact(evidence.open.rulesPrimary);
const price = (value: unknown) => {
  const amount = num(value);
  return amount !== null && amount > 0 && amount < 1_000_000 ? amount / 10_000 : null;
};

export const settlementAssets = {SOL:'solana', BTC:'bitcoin', ETH:'ethereum', XRP:'xrp'} as const;
type Asset = keyof typeof settlementAssets;
const assetEntries = Object.entries(settlementAssets) as [Asset, string][];
const bracketRule = compact(bracket.rulesPrimary);
const digitPrice = '(?:\\d{1,12}|\\d{1,3}(?:,\\d{3}){1,3})(?:\\.\\d{1,8})?';
const strikePattern = new RegExp('^'+digitPrice+'$');
const bracketPattern = new RegExp('^('+digitPrice+')\\s*[-–]\\s*('+digitPrice+')$');
const settlementDay = new Intl.DateTimeFormat('en-US', {
  timeZone:'America/New_York', year:'numeric', month:'numeric', day:'numeric',
  hour:'numeric', minute:'numeric', hourCycle:'h23',
});
const slugDay = new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'long', day:'numeric', year:'numeric'});
const dateSuffix = (time:number) => slugDay.formatToParts(time)
  .filter(part=>part.type!=='literal').map(part=>part.value.toLowerCase()).join('-');

export function settlementModel(slug: string, title: string, rule: string, secondary: string, cutoff?: number | null):
  (SettlementRule & {source:string; asset:Asset}) | null {
  const match = slug.match(/^([a-z]+)-(above|price)-on-([a-z]+-\d{1,2}-\d{4})$/);
  if (secondary || !match) return null;
  const asset = assetEntries.find(([, name])=>name===match[1])?.[0];
  if (!asset) return null;
  if (cutoff !== undefined) {
    if (!cutoff || cutoff % 60_000 || cutoff > 8.64e15) return null;
    const day = Object.fromEntries(settlementDay.formatToParts(cutoff).map(part=>[part.type,Number(part.value)]));
    if (day.hour!==12 || day.minute!==0 || match[3]!==dateSuffix(Date.UTC(day.year,day.month-1,day.day))) return null;
  }
  const threshold = match[2]==='above';
  const expected = (threshold ? listedRule : bracketRule).replaceAll('SOL',asset);
  if (compact(rule)!==expected) return null;
  const source = 'Binance '+asset+'/USDT · 1m close';
  if (threshold) return strikePattern.test(title) ? {type:'threshold',strike:title.replaceAll(',',''),source,asset} : null;
  const bounds = title.match(bracketPattern);
  if (!bounds) return null;
  const [lower,upper] = bounds.slice(1).map(value=>value.replaceAll(',',''));
  return decimalUnits(lower)<decimalUnits(upper) ? {type:'bracket',lower,upper,source,asset} : null;
}

export function simulate(rule: SettlementRule, cutoff: number, price: string, offset: number) {
  if (![-1,0,1].includes(offset)) return {state: 'invalid'} as const;
  try { decimalUnits(price); } catch { return {state: 'invalid'} as const; }
  const end = cutoff + offset * 60_000;
  const candle = {openTime: end - 60_000, closeTime: end - 1, open: price, high: price, low: price, close: price};
  return evaluateRule([candle], cutoff, rule, null);
}

export function normalizeMarket(raw: unknown, event: unknown) {
  const m = record(raw);
  const e = record(event);
  const metadata = record(e.metadata);
  const pricing = record(m.pricing);
  const eventId = str(e.eventId);
  const marketId = str(m.marketId);
  if (!idPattern.test(eventId) || !idPattern.test(marketId)) return null;
  const eventTitle = str(metadata.title);
  const title = str(m.title);
  const rules = str(m.rulesPrimary);
  const secondary = str(m.rulesSecondary);
  const slug = str(metadata.slug);
  const seconds = num(m.closeTime);
  const cutoff = seconds && seconds > 0 ? seconds * 1000 : null;
  const provider = str(m.provider);
  const labels = Array.isArray(m.outcomes) ? m.outcomes.filter((o): o is string => typeof o === 'string').slice(0, 2) : [];
  return {
    eventId, marketId, eventTitle, title, provider, slug, category: str(e.category), rules, secondary,
    status: str(m.status), result: str(m.result), cutoff,
    resultAccount: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(str(m.marketResultPubkey)) ? str(m.marketResultPubkey) : '',
    yes: price(pricing.buyYesPriceUsd), no: price(pricing.buyNoPriceUsd),
    volume: num(pricing.volume), model: settlementModel(slug, title, rules, secondary, cutoff), labels,
    primary: `${base}/events/${eventId}/markets/${marketId}`,
    eventUrl: `https://jup.ag/prediction/${eventId}`,
  };
}

class UpstreamError extends Error {
  readonly status: number;
  constructor(status: number) {
    super('Upstream request failed');
    this.status = status;
  }
}

async function read(path: string, ttl = 20_000, host = base): Promise<Snapshot> {
  const url = host + path;
  const cached = entries.get(url);
  if (cached && cached.expires > Date.now()) return cached.data;
  const current = pending.get(url);
  if (current) return current;
  if (pending.size >= 8 || process.env.RULELOCK_OFFLINE === '1') throw new UpstreamError(503);
  const request = (async () => {
    const headers = new Headers({'accept': 'application/json'});
    if (host === base) {
      if (process.env.JUPITER_API_KEY) headers.set('x-api-key', process.env.JUPITER_API_KEY);
      const now = Date.now();
      const wait = Math.max(0, nextRead - now);
      if (wait > 4400) throw new UpstreamError(429);
      nextRead = now + wait + (process.env.JUPITER_API_KEY ? 1050 : 2050);
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    }
    const res = await fetch(url, {headers, signal: AbortSignal.timeout(5500)});
    if (!res.ok) throw new UpstreamError(res.status);
    const age = Math.max(0, Number(res.headers.get('age')) || 0);
    const snapshot = {data: await res.json(), checkedAt: Date.now() - age * 1000};
    if (entries.size >= 150) entries.delete(entries.keys().next().value!);
    entries.set(url, {expires: snapshot.checkedAt + ttl, data: snapshot});
    return snapshot;
  })();
  pending.set(url, request);
  try { return await request; } finally { pending.delete(url); }
}

const radarPath=(asset:Asset)=>'/events?category=crypto&subcategory='+asset.toLowerCase()+'&includeMarkets=true&start=0&end=60';
const samplePath='/events?includeMarkets=true&start=0&end=60';
type Market = NonNullable<ReturnType<typeof normalizeMarket>>;
function fromEvents(payload: unknown) {
  const data=record(payload);
  if(!Array.isArray(data.data))throw new UpstreamError(502);
  const items=new Map<string,Market>();
  for(const raw of data.data){
    const event=record(raw);
    if(!Array.isArray(event.markets))continue;
    for(const rawMarket of event.markets){
      const market=normalizeMarket(rawMarket,event);
      if(market)items.set(market.eventId+'/'+market.marketId,market);
    }
  }
  return {markets:[...items.values()],hasNext:record(data.pagination).hasNext===true};
}
async function sourceSnapshot(asset:Asset, cutoff?:number, limit='121') {
  const path=candlePath(limit,cutoff,asset);
  const snap=await read(path,cutoff&&Date.now()-cutoff>120_000?600_000:20_000,binanceHost);
  return {asset,checkedAt:snap.checkedAt,candles:completedCandles(snap.data,snap.checkedAt),source:binanceHost+path};
}
function parseRefs(params:URLSearchParams, maximum:number) {
  const refs=[...new Set(params.getAll('ref'))];
  if(refs.length>maximum||refs.some(ref=>{
    const ids=ref.split('/');
    return ids.length!==2||ids.some(id=>!idPattern.test(id));
  }))throw new UpstreamError(400);
  return refs;
}
function liveMarkets(markets:Market[], now:number) {
  return markets.filter(m=>m.model&&m.cutoff&&m.cutoff>now&&m.status==='open');
}

async function recentSettlements(now:number, asset:Asset) {
  const parts = Object.fromEntries(settlementDay.formatToParts(now).map(part=>[part.type,Number(part.value)]));
  for(let age=0;age<2;age++){
    const day=Date.UTC(parts.year,parts.month-1,parts.day-age-(parts.hour<12?1:0));
    const suffix=dateSuffix(day);
    const events=await Promise.all(['above','price'].map(async kind=>{
      const slug=settlementAssets[asset]+'-'+kind+'-on-'+suffix;
      const lookup=await read('/events/slug/'+slug,180_000,'https://gamma-api.polymarket.com');
      const eventId='POLY-'+str(record(lookup.data).id);
      if(!/^POLY-\d+$/.test(eventId))throw new UpstreamError(502);
      const event=await read('/events/'+eventId,60_000);
      if(str(record(record(event.data).metadata).slug)!==slug)throw new UpstreamError(502);
      return event.data;
    }).map(request=>request.catch(()=>null)));
    if(events.every(event=>event===null)&&age===1)throw new UpstreamError(502);
    const {markets}=fromEvents({data:events.filter(Boolean)});
    const settled=markets.filter(m=>m.model&&m.cutoff&&m.cutoff<=now&&(m.result==='yes'||m.result==='no'));
    if(settled.length)return settled.sort((a,b)=>b.cutoff!-a.cutoff!);
  }
  return [];
}

export async function terminalApi(url: URL) {
  const params = url.searchParams;
  const action = params.get('view');
  const eventId = params.get('event') ?? '';
  const marketId = params.get('market') ?? '';
  const respond = (value: unknown, status = 200) => Response.json(value, {status, headers: {'Cache-Control': 'no-store'}});
  try {
    const asset = params.get('asset') ?? 'SOL';
    if (!Object.hasOwn(settlementAssets,asset)) return respond({error:'Select a supported settlement asset.'},400);
    const selectedAsset = asset as Asset;
    if(action==='recent') return respond({asset,settled:await recentSettlements(Date.now(),selectedAsset),checkedAt:Date.now()});
    if (action === 'radar' || action === 'comparison' || action === 'coverage') {
      const snapshot=await read(radarPath(selectedAsset));
      const catalog=fromEvents(snapshot.data);
      const now=Date.now();
      const live=liveMarkets(catalog.markets,now);
      if(action==='coverage'){
        const broad=await read(samplePath);
        const discovery=fromEvents(broad.data);
        return respond({checkedAt:snapshot.checkedAt,discoverable:discovery.markets.length,discoverableHasNext:discovery.hasNext,
          asset,supported:live.length,hasNext:catalog.hasNext,solHasNext:asset==='SOL'&&catalog.hasNext,thresholds:live.filter(m=>m.model?.type==='threshold').length,
          brackets:live.filter(m=>m.model?.type==='bracket').length});
      }
      const source=await sourceSnapshot(selectedAsset).catch(()=>null);
      if(action==='comparison'){
        const refs=parseRefs(params,8);
        const selected=refs.flatMap(ref=>live.find(m=>m.eventId+'/'+m.marketId===ref)??[]);
        if(refs.length!==selected.length||!compatible(selected))return respond({error:'Choose two or more open contracts with the same asset, cutoff and settlement source.'},400);
        const input=(params.get('price')??'').trim();
        if(input && !/^\d{1,12}(\.\d{1,8})?$/.test(input))return respond({error:'Enter a price with up to eight decimal places.'},400);
        return respond({checkedAt:snapshot.checkedAt,source,rows:selected.map(m=>({market:m,
          scenario:input?simulate(m.model!,m.cutoff!,input,0).result:null}))});
      }
      return respond({asset,checkedAt:snapshot.checkedAt,source:source ? {asset,checkedAt:source.checkedAt,source:source.source,
        latest:source.candles.at(-1),candles:source.candles}:null,hasNext:catalog.hasNext,
        rows:live.map(m=>({market:m,boundary:boundaryFacts(m.model!,source?.candles??[],now)}))});
    }
    if (action === 'monitor') {
      const refs=parseRefs(params,16);
      const eventIds=[...new Set(refs.map(ref=>ref.split('/')[0]))];
      if(eventIds.length>3)return respond({error:'Choose at most three events per monitor request.'},400);
      const now=Date.now();
      const events=await Promise.all(eventIds.map(async id=>[id,await read('/events/'+id).catch(()=>null)] as const));
      const byId=new Map(events);
      const rows=await Promise.all(refs.map(async ref=>{
        const [eventId,marketId]=ref.split('/');
        const snapshot=byId.get(eventId);
        const event=record(snapshot?.data);
        if(!Array.isArray(event.markets))return {ref,error:'Jupiter status unavailable'};
        const market=normalizeMarket(event.markets.find(item=>record(item).marketId===marketId),event);
        if(!market)return {ref,error:'Contract unavailable in the Jupiter event'};
        const {model,cutoff}=market;
        if(!model||!cutoff)return {ref,market,checkedAt:snapshot!.checkedAt};
        const settled=now>=cutoff;
        const source=await sourceSnapshot(model.asset,settled?cutoff:undefined,settled?'3':'121').catch(()=>null);
        const observations=(source?.candles??[]).filter(c=>c.closeTime<cutoff);
        return {ref,market,checkedAt:snapshot!.checkedAt,boundary:boundaryFacts(model,observations,now),
          source:source?.source,verification:verificationState(model,cutoff,observations,market.result,now)};
      }));
      return respond({rows});
    }
    if (action === 'list') {
      const category = params.get('category') ?? '';
      const query = (params.get('q') ?? '').trim().slice(0, 90);
      const start = Math.min(200, Math.max(0, Number(params.get('start')) || 0));
      const upstream = new URLSearchParams({includeMarkets: 'true', start: String(Math.floor(start)), end: String(Math.floor(start) + 10)});
      if (query) upstream.set('query', query);
      else if (categories.includes(category)) upstream.set('category', category);
      if (!query && (category === 'crypto' || !category) && params.get('supported') === '1') {
        upstream.set('category','crypto');
        upstream.set('subcategory',selectedAsset.toLowerCase());
      }
      const snap = await read((query ? '/events/search?' : '/events?') + upstream.toString());
      const data = record(snap.data);
      if (!Array.isArray(data.data)) throw new UpstreamError(502);
      const markets = data.data.flatMap(event => {
        const e = record(event);
        if (query && categories.includes(category) && e.category !== category) return [];
        return Array.isArray(e.markets) ? e.markets.map(market => normalizeMarket(market, e)).filter(Boolean) : [];
      });
      return respond({checkedAt: snap.checkedAt, markets, hasNext: record(data.pagination).hasNext === true});
    }
    if (action === 'market' && idPattern.test(eventId) && idPattern.test(marketId)) {
      const snap = await read('/events/' + eventId);
      const e = record(snap.data);
      const m = Array.isArray(e.markets) ? e.markets.find(item => record(item).marketId === marketId) : undefined;
      const market = normalizeMarket(m, e);
      const related = Array.isArray(e.markets) ? e.markets.map(item => normalizeMarket(item,e)).flatMap(item =>
        item ? [{marketId:item.marketId,eventId:item.eventId,title:item.title}] : []) : [];
      return market ? respond({checkedAt: snap.checkedAt, market, related}) : respond({error: 'Market unavailable in this event.'}, 404);
    }
    if (action === 'orderbook' && idPattern.test(marketId)) {
      const snap = await read('/orderbook/' + marketId);
      const data = record(snap.data);
      if (!Array.isArray(data.yes_dollars) || !Array.isArray(data.no_dollars)) throw new UpstreamError(502);
      const bids = (values: unknown[]) => values.flatMap(value => {
        if (!Array.isArray(value) || value.length !== 2) return [];
        const [price, quantity] = value;
        if (typeof price !== 'string' || !/^(?:0\.\d{1,8}|0|1(?:\.0{1,8})?)$/.test(price) ||
          typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) return [];
        return [{price,quantity}];
      }).sort((a,b) => Number(b.price) - Number(a.price)).slice(0,5);
      return respond({checkedAt:snap.checkedAt,yes:bids(data.yes_dollars),no:bids(data.no_dollars)});
    }
    if (action === 'chart' && idPattern.test(eventId) && idPattern.test(marketId)) {
      const snap = await read('/forecast?marketId=' + marketId, 60_000);
      const history = record(snap.data).forecast_history;
      if (!Array.isArray(history)) throw new UpstreamError(502);
      const unique = new Map<number, number>();
      for (const point of history) {
        const p = record(point);
        const time = num(p.end_period_ts);
        const value = num(p.numerical_forecast);
        if (p.market_ticker === marketId && p.event_ticker === eventId && time && time > 0 &&
            time * 1000 <= Date.now() && value !== null && value >= 0 && value <= 100) unique.set(time * 1000, value);
      }
      const points = [...unique.entries()].sort((a, b) => a[0] - b[0]).slice(-1600);
      return respond({checkedAt: snap.checkedAt, points});
    }
    if ((action === 'source' || action === 'simulate') && idPattern.test(eventId) && idPattern.test(marketId)) {
      const event = await read('/events/' + eventId);
      const payload = record(event.data);
      const raw = Array.isArray(payload.markets) ? payload.markets.find(item => record(item).marketId === marketId) : undefined;
      const market = normalizeMarket(raw, payload);
      if (!market?.model || !market.cutoff) return respond({error: 'Settlement-source data is unsupported for this market.'}, 404);
      if (action === 'simulate') {
        return respond(simulate(market.model, market.cutoff, params.get('price') ?? '', Number(params.get('offset'))));
      }
      const settled = Date.now() >= market.cutoff;
      const snap=await sourceSnapshot(market.model.asset,settled?market.cutoff:undefined,settled?'31':'121');
      const independent=settled?evaluateRule(snap.candles,market.cutoff,market.model,market.result||null):null;
      return respond({checkedAt:snap.checkedAt,candle:settled?snap.candles.find(c=>c.closeTime===market.cutoff!-1):snap.candles.at(-1),
        asset:snap.asset,settled,independent,candles:snap.candles,source:snap.source});
    }
    return respond({error: 'Unknown market request.'}, 400);
  } catch (error) {
    const status = error instanceof UpstreamError ? error.status : 502;
    if (status === 400) return respond({error:'Invalid contract selection.'},400);
    if (status === 429) return respond({error: 'Jupiter is rate limiting requests. Try again shortly.'}, 429);
    if (status === 404) return respond({error: 'Market unavailable from Jupiter.'}, 404);
    return respond({error: 'The data provider is unavailable. Try again shortly.'}, 503);
  }
}
