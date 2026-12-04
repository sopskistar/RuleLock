import {evaluateClose} from '../public/payout-math.js';
export {decimalUnits} from '../public/payout-math.js';

export type Candle = {
  openTime: number;
  closeTime: number;
  open: string;
  close: string;
  high: string;
  low: string;
};

export type SettlementRule = {type: 'threshold'; strike: string} | {type: 'bracket'; lower: string; upper: string};

export function evaluate(candles: readonly Candle[], cutoff: number, strike: string, reported: string | null) {
  return evaluateRule(candles, cutoff, {type: 'threshold', strike}, reported);
}

export function evaluateRule(candles: readonly Candle[], cutoff: number, rule: SettlementRule, reported: string | null) {
  const matching = candles.filter(candle =>
    candle.openTime === cutoff - 60_000 && candle.closeTime === cutoff - 1
  );
  if (!Number.isSafeInteger(cutoff) || cutoff % 60_000 !== 0 || matching.length !== 1) {
    return {state: 'missing'} as const;
  }

  const [candle] = matching;
  const result = evaluateClose(rule,candle.close);
  if(!result) return {state: 'invalid'} as const;
  return {state: reported === null ? 'unchecked' : reported === result ? 'match' : 'mismatch', candle, result} as const;
}
