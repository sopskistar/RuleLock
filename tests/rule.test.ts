import {test} from 'node:test';
import assert from 'node:assert/strict';
import evidence from '../evidence/sol-noon.json' with {type: 'json'};
import {evaluate} from '../src/rule.ts';
import {selectMarket} from '../src/jupiter.ts';

const cutoff = evidence.settled.closeTime * 1000;
const candles = evidence.observations.candles;
const final = candles.at(-1)!;
const run = (close: string) => evaluate([{...final, close}], cutoff, '75', null);
test('recorded Binance candle reproduces Jupiter NO at the UTC cutoff', () => {
  assert.equal(new Date(cutoff).toISOString(), '2026-11-30T17:00:00.000Z');
  assert.deepEqual(evaluate(candles, cutoff, '75', 'no'), {state: 'match', candle: final, result: 'no'});
});
test('strict threshold preserves source precision through eight places', () => {
  assert.equal(run('75.00000000').result, 'no');
  assert.equal(run('75.00000001').result, 'yes');
  assert.equal(run('74.99999999').result, 'no');
  assert.equal(run('75.000000001').state, 'invalid');
  assert.equal(run('7.5e1').state, 'invalid');
});
test('missing, duplicate and adjacent observations cannot settle', () => {
  assert.equal(evaluate(candles.slice(0, -1), cutoff, '75', null).state, 'missing');
  assert.equal(evaluate([final, final], cutoff, '75', null).state, 'missing');
  assert.equal(evaluate([final], cutoff + 60_000, '75', null).state, 'missing');
  assert.equal(evaluate([final], cutoff + 1, '75', null).state, 'missing');
});
test('independent evaluation reports a provider mismatch', () => {
  assert.equal(evaluate([final], cutoff, '75', 'yes').state, 'mismatch');
});
const {open} = evidence;
const payload = (market = open) => ({data: [{
  eventId: open.eventId, subcategory: 'sol',
  metadata: {title: 'Solana above ___ on December 7?', slug: 'solana-above-on-december-7-2026'},
  markets: [market],
}]});
const captured = Date.parse(open.capturedAt);
test('selects only an open, supported threshold with two tradable sides', () => {
  const state = selectMarket(payload(), captured);
  assert.equal(state.state, 'live');
  if (state.state === 'live') {
    assert.equal(state.marketId, open.marketId);
    assert.equal(state.venue, open.venue);
  }
  assert.equal(selectMarket(payload({...open, rulesPrimary: 'changed'}), captured).state, 'unsupported');
  assert.equal(selectMarket(payload({...open, pricing: {...open.pricing, buyNoPriceUsd: 0}}), captured).state, 'unsupported');
  assert.equal(selectMarket(payload(), open.closeTime * 1000 - 30_000).state, 'unsupported');
});
test('malformed upstream envelope fails closed', () => {
  assert.equal(selectMarket(null, captured).state, 'malformed');
  assert.equal(selectMarket({data: [null]}, captured).state, 'malformed');
});
