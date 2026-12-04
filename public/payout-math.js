/** @typedef {{type:'threshold',strike:string}|{type:'bracket',lower:string,upper:string}} SettlementRule */

/** @param {string} value */
export function decimalUnits(value) {
  if (!/^\d{1,12}(\.\d{1,8})?$/.test(value)) throw new Error('Invalid source precision');
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(8, '0'));
}

/** @param {SettlementRule} rule @param {string} value @returns {'yes'|'no'|null} */
export function evaluateClose(rule,value) {
  try {
    const close=decimalUnits(value);
    if(rule.type==='threshold')return close>decimalUnits(rule.strike)?'yes':'no';
    const lower=decimalUnits(rule.lower),upper=decimalUnits(rule.upper);
    if(lower>=upper)return null;
    return close>=lower && close<upper?'yes':'no';
  } catch {
    return null;
  }
}
