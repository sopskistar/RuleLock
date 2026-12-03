export type Candle = {
  openTime: number;
  closeTime: number;
  open: string;
  close: string;
  high: string;
  low: string;
};

export function decimalUnits(value: string): bigint {
  if (!/^\d{1,12}(\.\d{1,8})?$/.test(value)) throw new Error('Invalid source precision');
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(8, '0'));
}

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
  let result: 'yes' | 'no';
  try {
    const close = decimalUnits(candle.close);
    if (rule.type === 'threshold') {
      result = close > decimalUnits(rule.strike) ? 'yes' : 'no';
    } else {
      const lower = decimalUnits(rule.lower);
      const upper = decimalUnits(rule.upper);
      if (lower >= upper) return {state: 'invalid'} as const;
      result = close >= lower && close < upper ? 'yes' : 'no';
    }
  } catch {
    return {state: 'invalid'} as const;
  }
  return {state: reported === null ? 'unchecked' : reported === result ? 'match' : 'mismatch', candle, result} as const;
}
