import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const [origin='http://127.0.0.1:3083', output='/tmp/rulelock-continuation-qa']=process.argv.slice(2);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM});
const historical='/markets/POLY-1448504/POLY-7288640';
try {
  for(const [device,width,height,asset] of [['desktop',1440,960,'BTC'],['tablet',820,1024,'ETH'],['mobile',390,844,'XRP']]){
    if(process.argv[4]&&process.argv[4]!==device)continue;
    const options={viewport:{width,height},hasTouch:device==='mobile',reducedMotion:device==='mobile'?'reduce':'no-preference'};
    let context=await browser.newContext(options);
    const newPage=async()=>{
      const page=await context.newPage();
      if(origin.startsWith('https')&&process.env.RULELOCK_PROXY_BROWSER==='1')await page.route(origin+'/**',async route=>{
        try{
          const response=await fetch(route.request().url(),{signal:AbortSignal.timeout(18_000)});
          const headers=Object.fromEntries(response.headers);
          for(const key of ['content-encoding','content-length','transfer-encoding'])delete headers[key];
          await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
        }catch{await route.abort();}
      });
      return page;
    };
    let page=await newPage();
    const failures=[];
    page.on('pageerror',error=>failures.push(error.message));
    const click=control=>device==='mobile'?control.tap():control.click();
    const open=async path=>{
      try { await page.goto(origin+path,{waitUntil:'domcontentloaded'}); }
      catch(error){
        if(!error.message.includes('ERR_NETWORK_CHANGED'))throw error;
        await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      }
    };
    const capture=async(name,selector)=>{
      if(selector)await page.locator(selector).scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,name+' fits viewport');
      await page.screenshot({path:output+'/'+device+'-'+name+'.png'});
    };
    await open('/#testing-guide');
    await page.getByRole('heading',{name:'Test RuleLock in your browser'}).waitFor();
    await capture('testing-guide','#testing-guide');
    await open('/watchlist');
    await page.getByRole('heading',{name:'No saved markets yet'}).waitFor();
    await capture('empty-watchlist');
    await click(page.getByRole('link',{name:'Browse live markets'}));
    await page.locator('#desk-feed .desk-price').waitFor({timeout:30000});
    const assetNavigation=page.waitForURL('**/markets?asset='+asset,{waitUntil:'domcontentloaded'});
    await page.getByLabel('Settlement asset').selectOption(asset);
    await assetNavigation;
    await page.locator('#desk-feed .desk-price').waitFor({timeout:30000});
    assert.equal(await page.locator('#desk-source-title').innerText(),asset+' settlement feed');
    const row=page.locator('#market-rows tr').first();
    const detail=await row.getByRole('link').getAttribute('href',{timeout:30000});
    const save=row.getByRole('button',{name:/Save to watchlist/});
    await click(save);
    await page.locator('#save-feedback').filter({hasText:/Saved to watchlist/}).waitFor();
    assert.equal(await row.getByRole('button',{name:/Remove from watchlist/}).getAttribute('aria-pressed'),'true');
    await capture('markets','#market-rows tr:first-child');
    await open(detail);
    const scale=page.getByLabel('Settlement chart price scale');
    await scale.selectOption('boundary',{timeout:30000});
    assert.match(await page.locator('.source-workspace h2').innerText(),new RegExp(asset+'/USDT'));
    await capture('workspace','.source-workspace');
    await click(page.getByRole('link',{name:'Try a scenario'}));
    const form=page.locator('.scenario-form');
    const price=form.getByLabel('Hypothetical close (USDT)');
    const apply=form.getByRole('button',{name:'Apply scenario'});
    await price.fill('bad');
    await click(apply);
    await page.locator('#scenario-result').filter({hasText:/Enter a non-negative close/}).waitFor();
    assert.equal(await price.getAttribute('aria-invalid'),'true');
    await price.fill('0');
    await click(apply);
    await page.locator('#scenario-result[data-outcome=no]').filter({hasText:/Simulated payout: NO/}).waitFor();
    await form.getByLabel('Observation minute').selectOption('-1');
    await click(apply);
    await page.locator('#scenario-result').filter({hasText:/outside the decisive minute/}).waitFor();
    await form.getByLabel('Observation minute').selectOption('0');
    await price.fill('9999999');
    await click(apply);
    await page.locator('#scenario-result').filter({hasText:/Simulated payout: (YES|NO)/}).waitFor();
    await capture('scenario','#settlement-scenario');
    await open('/radar?asset='+asset);
    await page.locator('#radar-results .boundary-strip').first().waitFor({timeout:30000});
    assert.match(await page.locator('#intel-observation').innerText(),new RegExp(asset+'/USDT'));
    await capture('radar');
    await open('/compare?asset='+asset);
    await page.locator('#compare-results article').nth(1).waitFor({timeout:30000});
    await page.locator('#compare-price').fill('0');
    await click(page.getByRole('button',{name:'Apply scenario'}));
    await page.locator('#compare-feedback').filter({hasText:/Scenario applied/}).waitFor();
    assert.equal(await page.locator('#compare-results [data-outcome=no]').count(),2);
    await capture('comparison');
    await open('/watchlist');
    await page.locator('.monitor-state').waitFor({timeout:30000});
    assert.match(await page.locator('.monitor-data').innerText(),new RegExp(asset+'/USDT'));
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('.monitor-state').waitFor({timeout:30000});
    await capture('watchlist');
    const storageState=await context.storageState();
    assert.deepEqual(failures,[]);
    await context.close();
    context=await browser.newContext({...options,storageState});
    page=await newPage();
    await open('/watchlist');
    await page.locator('#watch-items a').first().waitFor();
    await click(page.getByRole('button',{name:/Remove from watchlist/}));
    await page.getByRole('heading',{name:'No saved markets yet'}).waitFor();
    await page.locator('#save-feedback').filter({hasText:/Removed from watchlist/}).waitFor();
    await open('/cases');
    await page.getByRole('heading',{name:'Verified Cases'}).waitFor();
    assert.match(await page.locator('main').innerText(),/\$70\.91 fell short of the strict \$75 threshold \(NO\)[\s\S]*\(YES\)/);
    await page.locator('#asset-cases summary').first().click();
    assert.match(await page.locator('#asset-cases').innerText(),/Jupiter reported NO\. RuleLock independently calculates NO/);
    await capture('verified-cases');
    await open(historical);
    await page.locator('.source-feedback').filter({hasText:/RuleLock calculation: YES/}).waitFor({timeout:30000});
    await context.close();
    console.log(device+' passed asset '+asset+', scenario, chart, Radar, comparison, watchlist reopen, and historical verification ('+detail+')');
  }
} finally {await browser.close();}
