import evidence from '../evidence/sol-noon.json' with {type: 'json'};

const endpoint = 'https://api.jup.ag/prediction/v1/events?category=crypto&subcategory=sol&includeMarkets=true';
const freshFor = 30_000;
const selectedRule = evidence.open.rulesPrimary.replace(/\s+/g, ' ').trim();

type Market = {
  marketId: string;
  title: string;
  provider: string;
  status: string;
  closeTime: number;
  result: null;
  rulesPrimary: string;
  rulesSecondary: string;
  pricing?: {buyYesPriceUsd?: number; buyNoPriceUsd?: number};
};
type Event = {eventId: string; subcategory: string; metadata: {title: string; slug: string}; markets: Market[]};
type Live = {
  state: 'live'; fetchedAt: number; marketId: string; title: string; strike: string;
  cutoff: number; rules: string; venue: string; source: string;
} | {state: 'unsupported' | 'unavailable' | 'rate-limited' | 'malformed'};

function validEvent(event: unknown): event is Event {
  if (!event || typeof event !== 'object') return false;
  const item = event as Partial<Event>;
  return typeof item.eventId === 'string' && typeof item.metadata?.title === 'string' &&
    typeof item.metadata?.slug === 'string' && Array.isArray(item.markets);
}

export function selectMarket(payload: unknown, fetchedAt: number): Live {
  const data = (payload as {data?: unknown} | null)?.data;
  if (!Array.isArray(data) || !data.every(validEvent)) return {state: 'malformed'};
  for (const event of data) {
    if (event.subcategory !== 'sol' || !/^POLY-\d+$/.test(event.eventId) ||
       !/^solana-above-on-[a-z]+-\d{1,2}-\d{4}$/.test(event.metadata.slug)) continue;

    const markets = event.markets.filter(market => market && market.provider === 'polymarket' &&
      typeof market.marketId === 'string' && /^POLY-\d+$/.test(market.marketId) &&
      typeof market.title === 'string' && /^\d{1,6}(\.\d{1,8})?$/.test(market.title) &&
      market.status === 'open' && market.result === null && Number.isSafeInteger(market.closeTime) &&
      market.closeTime * 1000 > fetchedAt + freshFor && typeof market.rulesPrimary === 'string' &&
      market.rulesPrimary.replace(/\s+/g, ' ').trim() === selectedRule &&
      market.rulesSecondary === '' && [market.pricing?.buyYesPriceUsd, market.pricing?.buyNoPriceUsd]
        .every(price => typeof price === 'number' && Number.isInteger(price) && price > 0 && price < 1_000_000));
    const market = markets.find(market => market.title === '75') ?? markets[0];
    if (market) return {
      state: 'live', fetchedAt, marketId: market.marketId, title: event.metadata.title.replace('___', '$' + market.title),
      strike: market.title, cutoff: market.closeTime * 1000, rules: market.rulesPrimary,
      venue: 'https://jup.ag/prediction/' + event.eventId,
      source: 'https://api.jup.ag/prediction/v1/events/' + event.eventId + '/markets/' + market.marketId,
    };
  }
  return {state: 'unsupported'};
}

let cache: {expires: number; value: Live} | undefined;
let pending: Promise<Live> | undefined;

export async function getLive(): Promise<Live> {
  if (cache && cache.expires > Date.now()) return cache.value;
  if (pending) return pending;

  pending = (async (): Promise<Live> => {
    if (process.env.RULELOCK_OFFLINE === '1') return {state: 'unavailable'};
    const headers = new Headers({'accept': 'application/json', 'cache-control': 'no-cache'});
    if (process.env.JUPITER_API_KEY) headers.set('x-api-key', process.env.JUPITER_API_KEY);
    try {
      const response = await fetch(endpoint, {headers, signal: AbortSignal.timeout(4500)});
      if (response.status === 429) return {state: 'rate-limited'};
      if (!response.ok) return {state: 'unavailable'};
      const fetchedAt = Date.now();
      const age = response.headers.get('age');
      if (age && Number(age) * 1000 >= freshFor) return {state: 'unavailable'};
      return selectMarket(await response.json().catch(() => null), fetchedAt - Number(age || 0) * 1000);
    } catch {
      return {state: 'unavailable'};
    }
  })();
  try {
    const value = await pending;
    cache = {value, expires: value.state === 'live' ? value.fetchedAt + 10_000 : Date.now() + 3000};
    return value;
  } finally {
    pending = undefined;
  }
}
