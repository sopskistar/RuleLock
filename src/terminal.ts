import {decimalUnits, evaluateRule, type Candle, type SettlementRule} from './rule.ts';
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

const sourceName = 'Binance SOL/USDT · 1m close';
const bracketRule = compact(bracket.rulesPrimary);
export function settlementModel(slug: string, title: string, rule: string, secondary: string): (SettlementRule & {source: string}) | null {
  if (secondary) return null;
  if (/^solana-above-on-[a-z]+-\d{1,2}-\d{4}$/.test(slug) &&
      /^\d{1,6}(\.\d{1,8})?$/.test(title) && compact(rule) === listedRule) {
    return {type: 'threshold', strike: title, source: sourceName};
  }
  if (/^solana-price-on-[a-z]+-\d{1,2}-\d{4}$/.test(slug) && compact(rule) === bracketRule) {
    const bounds = title.match(/^(\d{1,6}(?:\.\d{1,8})?)\s*[-–]\s*(\d{1,6}(?:\.\d{1,8})?)$/);
    if (bounds && decimalUnits(bounds[1]) < decimalUnits(bounds[2])) {
      return {type: 'bracket', lower: bounds[1], upper: bounds[2], source: sourceName};
    }
  }
  return null;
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
  const cutoff = num(m.closeTime);
  const provider = str(m.provider);
  const labels = Array.isArray(m.outcomes) ? m.outcomes.filter((o): o is string => typeof o === 'string').slice(0, 2) : [];
  return {
    eventId, marketId, eventTitle, title, provider, slug, category: str(e.category), rules, secondary,
    status: str(m.status), result: str(m.result), cutoff: cutoff && cutoff > 0 ? cutoff * 1000 : null,
    resultAccount: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(str(m.marketResultPubkey)) ? str(m.marketResultPubkey) : '',
    yes: price(pricing.buyYesPriceUsd), no: price(pricing.buyNoPriceUsd),
    volume: num(pricing.volume), model: settlementModel(slug, title, rules, secondary), labels,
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

export async function terminalApi(url: URL) {
  const params = url.searchParams;
  const action = params.get('view');
  const eventId = params.get('event') ?? '';
  const marketId = params.get('market') ?? '';
  const respond = (value: unknown, status = 200) => Response.json(value, {status, headers: {'Cache-Control': 'no-store'}});
  try {
    if (action === 'list') {
      const category = params.get('category') ?? '';
      const query = (params.get('q') ?? '').trim().slice(0, 90);
      const start = Math.min(200, Math.max(0, Number(params.get('start')) || 0));
      const upstream = new URLSearchParams({includeMarkets: 'true', start: String(Math.floor(start)), end: String(Math.floor(start) + 10)});
      if (query) upstream.set('query', query);
      else if (categories.includes(category)) upstream.set('category', category);
      if (!query && (category === 'crypto' || !category) && params.get('supported') === '1') {
        upstream.set('category','crypto');
        upstream.set('subcategory','sol');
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
      const sourceParams = new URLSearchParams({symbol: 'SOLUSDT', interval: '1m', limit: '3'});
      if (settled) sourceParams.set('endTime', String(market.cutoff - 1));
      const host = 'https://data-api.binance.vision';
      const path = '/api/v3/klines?' + sourceParams;
      const snap = await read(path, settled ? 600_000 : 25_000, host);
      if (!Array.isArray(snap.data)) throw new UpstreamError(502);
      const candles: Candle[] = snap.data.flatMap(bar => {
        if (!Array.isArray(bar) || !Number.isSafeInteger(bar[0]) || !Number.isSafeInteger(bar[6]) ||
            bar[6] >= snap.checkedAt || !bar.slice(1, 5).every(field => typeof field === 'string')) return [];
        return [{openTime: bar[0], open: bar[1], high: bar[2], low: bar[3], close: bar[4], closeTime: bar[6]}];
      });
      const independent = settled ? evaluateRule(candles, market.cutoff, market.model, market.result || null) : null;
      return respond({checkedAt: snap.checkedAt, candle: settled ? candles.find(c => c.closeTime === market.cutoff! - 1) : candles.at(-1),
        settled, independent, source: host + path});
    }
    return respond({error: 'Unknown market request.'}, 400);
  } catch (error) {
    const status = error instanceof UpstreamError ? error.status : 502;
    if (status === 429) return respond({error: 'Jupiter is rate limiting requests. Try again shortly.'}, 429);
    if (status === 404) return respond({error: 'Market unavailable from Jupiter.'}, 404);
    return respond({error: 'The data provider is unavailable. Try again shortly.'}, 503);
  }
}
