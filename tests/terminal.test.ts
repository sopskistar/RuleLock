import assert from 'node:assert/strict';
import {test} from 'node:test';
import original from '../evidence/sol-noon.json' with {type: 'json'};
import bracket from '../evidence/sol-noon-bracket.json' with {type: 'json'};
import assetEvidence from '../evidence/asset-noon-2026-12-04.json' with {type: 'json'};
import {settlementModel, simulate} from '../src/terminal.ts';
import {evaluateRule} from '../src/rule.ts';

const range = {type: 'bracket', lower: '70', upper: '80'} as const;
const threshold = {type: 'threshold', strike: '75'} as const;
const cutoff = bracket.closeTime * 1000;

test('verified noon bracket includes lower and excludes upper, with exact precision', () => {
  for (const [price, expected] of [['69.99999999','no'],['70','yes'],['79.99999999','yes'],['80','no']]) {
    assert.equal(simulate(range, cutoff, price, 0).result, expected);
  }
  assert.equal(evaluateRule(original.observations.candles, cutoff, range, bracket.result).state, 'match');
  assert.equal(bracket.originalOutcomePrices[0], '1');
});

test('simulator preserves strict equality and rejects out-of-window or invalid observations', () => {
  assert.equal(simulate(threshold, cutoff, '75', 0).result, 'no');
  assert.equal(simulate(threshold, cutoff, '75.00000001', 0).result, 'yes');
  for (const offset of [-1,1]) assert.equal(simulate(threshold, cutoff, '80', offset).state, 'missing');
  assert.equal(simulate(threshold, cutoff, 'invalid', 0).state, 'invalid');
  assert.equal(simulate(threshold, cutoff, '1', 2).state, 'invalid');
});

test('only exact inspected text and numeric contract shapes are eligible for the evaluator', () => {
  assert.equal(settlementModel(bracket.slug, bracket.title, bracket.rulesPrimary, '')?.type, 'bracket');
  assert.equal(settlementModel(bracket.slug, '<30', bracket.rulesPrimary, ''), null);
  assert.equal(settlementModel(bracket.slug, '80-70', bracket.rulesPrimary, ''), null);
  assert.equal(settlementModel(bracket.slug, bracket.title, bracket.rulesPrimary+' exception', ''), null);
  assert.equal(settlementModel(bracket.slug, bracket.title, bracket.rulesPrimary, 'alternate feed'), null);
});

test('verified BTC, ETH and XRP rules use their own exact noon candle and reject inconsistent cutoffs', () => {
  for (const {asset,cutoff,candle,cases} of assetEvidence) {
    for (const entry of cases) {
      const slug = entry.original.split('/').at(-1)!;
      const model = settlementModel(slug,entry.title,entry.rules,'',cutoff);
      assert.ok(model);
      assert.equal(model.asset,asset);
      assert.equal(evaluateRule([candle],cutoff,model,entry.result).state,'match');
      assert.equal(settlementModel(slug,entry.title,entry.rules,'',cutoff+60_000),null);
      assert.equal(settlementModel(slug,entry.title,entry.rules,'',cutoff+86_400_000),null);
      assert.equal(settlementModel(slug,entry.title,entry.rules.replace(asset+'/USDT','SOL/USDT'),'',cutoff),null);
    }
  }
});
