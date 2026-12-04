import assert from 'node:assert/strict';
import test from 'node:test';
import {boundaryFacts, compatible, completedCandles, verificationState} from '../src/intelligence.ts';

const cutoff=Date.UTC(2026,11,3,17);
const bar=(end:number,close:string)=>[end-60_000,close,close,close,close,'0',end-1];
const bracket={type:'bracket',lower:'70',upper:'80'} as const;
const threshold={type:'threshold',strike:'75'} as const;

test('completed source observations require minute alignment, exact decimals and a past close',()=>{
  const observations=completedCandles([
    bar(cutoff,'70.12345678'),bar(cutoff,'70.12345678'),bar(cutoff+60_000,'90'),
    bar(cutoff+1,'70'),bar(cutoff-60_000,'1e2'),bar(cutoff-120_000,'70.123456789'),
  ],cutoff);
  assert.deepEqual(observations.map(c=>c.close),['70.12345678']);
});

test('adjacent completed observations can cross both bracket boundaries at once',()=>{
  const observations=completedCandles([bar(cutoff-60_000,'69.99'),bar(cutoff,'80')],cutoff);
  const facts=boundaryFacts(bracket,observations,cutoff)!;
  assert.equal(facts.position,'at boundary');
  assert.equal(facts.nearest.edge,'upper');
  assert.deepEqual(facts.crossings.map(c=>[c.boundary,c.direction]),[['70','up'],['80','up']]);
});

test('missing minutes are not reported as crossings and equality does not clear a strict strike',()=>{
  const observations=completedCandles([bar(cutoff-180_000,'75.01'),bar(cutoff-60_000,'74.99'),bar(cutoff,'75')],cutoff);
  const facts=boundaryFacts(threshold,observations,cutoff+120_001)!;
  assert.equal(facts.fresh,false);
  assert.equal(facts.position,'at boundary');
  assert.deepEqual(facts.crossings,[]);
});

test('sharing the exact source and cutoff is required for live comparison',()=>{
  const first={cutoff,model:{...threshold,source:'Binance'}};
  assert.equal(compatible([first,{cutoff,model:{...bracket,source:'Binance'}}]),true);
  assert.equal(compatible([first,{...first,cutoff:cutoff+60_000}]),false);
  assert.equal(compatible([first,{...first,model:{...bracket,source:'Other'}}]),false);
});

test('monitor separates the observation, independent calculation and official resolution',()=>{
  const bars=completedCandles([bar(cutoff,'75')],cutoff);
  assert.equal(verificationState(threshold,cutoff,[], '',cutoff-1).state,'tracking');
  assert.equal(verificationState(threshold,cutoff,[], '',cutoff).state,'awaiting-observation');
  assert.equal(verificationState(threshold,cutoff,[], 'no',cutoff+120_001).state,'evidence-unavailable');
  assert.equal(verificationState(threshold,cutoff,bars,'',cutoff).state,'awaiting-resolution');
  assert.equal(verificationState(threshold,cutoff,bars,'void',cutoff).state,'official-nonbinary');
  assert.equal(verificationState(threshold,cutoff,bars,'yes',cutoff).state,'mismatch');
  assert.equal(verificationState(threshold,cutoff,bars,'no',cutoff).state,'verified');
});
