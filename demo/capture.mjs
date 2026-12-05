import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='https://rulelock-six.vercel.app';
const output=new URL('./assets/',import.meta.url);
const playbackAssets=[];
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM});
const context=await browser.newContext({viewport:{width:1440,height:810},reducedMotion:'reduce'});
await context.route(origin+'/**',async route=>{
  try{
    const response=await fetch(route.request().url(),{signal:AbortSignal.timeout(18_000)});
    const headers=Object.fromEntries(response.headers);
    for(const key of ['content-encoding','content-length','transfer-encoding'])delete headers[key];
    await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
  }catch{await route.abort();}
});
const page=await context.newPage();
const sha=createHash('sha256').update(await readFile(new URL('../public/intelligence.js',import.meta.url))).digest('hex');
const liveAsset=await fetch(origin+'/intelligence.js');
assert.equal(createHash('sha256').update(Buffer.from(await liveAsset.arrayBuffer())).digest('hex'),sha);

async function go(path,ready){
  for(let attempt=0;attempt<3;attempt++){
    try{
      await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:25_000});
      await page.locator(ready).first().waitFor({timeout:20_000});
      return;
    }catch(error){if(attempt===2)throw error;}
  }
}
async function shot(name,action,element,target=page){
  if(element)await target.locator(element).first().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await target.evaluate(()=>document.fonts.ready);
  await target.screenshot({path:new URL(name+'.png',output).pathname});
  playbackAssets.push({file:name+'.png',url:target.url(),capturedAt:new Date().toISOString(),action});
  await writeFile(new URL('capture.json',output),JSON.stringify({intelligenceSha256:sha,shots:playbackAssets},null,2)+'\n');
  console.log(name);
}

try{
  await go('/','#home-live-rows article');
  await shot('live','Load public home with open Jupiter contracts and genuine buy quotes','#live-markets');
  await go('/markets','#market-rows tr');
  const selection=page.waitForURL('**/markets?asset=BTC',{waitUntil:'domcontentloaded'});
  await page.getByLabel('Settlement asset').selectOption('BTC');
  await selection;
  await page.locator('#desk-feed .desk-price').waitFor({timeout:25000});
  assert.match(await page.locator('#desk-source-title').innerText(),/BTC/);
  await shot('assets','Select BTC and show its Binance feed and live contracts');
  const event='POLY-1473865',strike='60';
  const upstream=await fetch('https://api.jup.ag/prediction/v1/events/'+event);
  const records=await upstream.json();
  const chosen=records.markets.find(market=>market.title===strike&&market.status==='open');
  assert.ok(chosen);
  const workspace='/markets/'+event+'/'+chosen.marketId;
  await go(workspace,'.source-workspace [data-range]');
  await shot('payout','Show genuine SOL contract strike, payout conditions and Binance close chart');
  const chart=page.locator('.source-workspace');
  await chart.getByLabel('Settlement chart range').selectOption('15');
  await chart.getByLabel('Settlement chart price scale').selectOption('boundary');
  await chart.getByRole('slider').press('Home');
  await shot('chart','Switch range and boundary focus, then inspect a completed candle with the keyboard','.source-workspace');
  await go('/radar','#radar-results .boundary-strip');
  await page.getByLabel('Sort by').selectOption('distance');
  await shot('radar','Sort genuine live SOL contracts by distance to the nearest payout boundary');
  await go('/compare','#compare-results article');
  await page.locator('#compare-price').fill('60');
  await page.getByRole('button',{name:'Apply scenario'}).click();
  assert.match(await page.locator('#compare-feedback').innerText(),/Scenario applied/);
  await shot('compare','Apply 60 USDT across live contracts sharing the SOL pair and cutoff','.comparison-controls');
  await go(workspace,'#settlement-scenario');
  const price=page.locator('#settlement-scenario input');
  const submit=page.getByRole('button',{name:'Apply scenario'});
  await price.fill('60');
  await submit.click();
  await page.locator('#scenario-result[data-outcome=no]').waitFor();
  await shot('scenario-no','Apply an exact-strike close and read NO','#settlement-scenario');
  await price.fill('60.01');
  await submit.click();
  await page.locator('#scenario-result[data-outcome=yes]').waitFor();
  await shot('scenario-yes','Increase by 0.01, apply again, and read YES','#settlement-scenario');
  await page.getByRole('button',{name:/Save to watchlist/}).click();
  await page.locator('#save-feedback').filter({hasText:/Saved to watchlist/}).waitFor();
  await shot('save','Save the live contract and show the browser confirmation');
  await go('/watchlist','.monitor-state');
  await shot('watchlist','Reopen the saved contract with genuine monitor data');
  await go('/cases','.case-library h1');
  await shot('cases','Show the original threshold and finite bracket outcomes from the same observation');
  await go('/replay#case','#case .reading');
  await shot('replay','Open the original five-minute replay and decisive Binance evidence','#case .reading');
  await go(workspace,'.contract-payout a.primary');
  const handoff=page.getByRole('link',{name:'Open Jupiter and select $'+strike});
  await handoff.waitFor();
  await shot('handoff','Show the exact-strike Jupiter continuation in this open contract','.contract-payout');
  const [venue]=await Promise.all([page.waitForEvent('popup'),handoff.click()]);
  const exact=venue.getByText(new RegExp('^\\$?'+strike+'(\\.00)?$')).filter({visible:true}).first();
  await exact.waitFor({timeout:30000});
  assert.equal(venue.url(),'https://jup.ag/prediction/'+event);
  assert.match(await venue.locator('body').innerText(),/Binance 1 minute candle for SOL\/USDT/);
  await shot('venue','Open the genuine Jupiter contract event, confirm the strike and source, and stop before order entry',undefined,venue);
}finally{await browser.close();}
