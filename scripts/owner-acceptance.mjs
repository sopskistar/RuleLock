import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const [origin='http://127.0.0.1:3083', output='/tmp/rulelock-owner-qa']=process.argv.slice(2);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM});
try {
  for(const [device,width,height] of [['desktop',1440,960],['tablet',820,1024],['mobile',390,844]]){
    if(process.argv[4]&&process.argv[4]!==device)continue;
    const context=await browser.newContext({viewport:{width,height},reducedMotion:device==='mobile'?'reduce':'no-preference'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    if(origin.startsWith('https')&&process.env.RULELOCK_PROXY_BROWSER==='1')await page.route(origin+'/**',async route=>{
      try{
        const response=await fetch(route.request().url(),{signal:AbortSignal.timeout(18_000)});
        const headers=Object.fromEntries(response.headers);
        for(const key of ['content-encoding','content-length','transfer-encoding'])delete headers[key];
        await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
      }catch{await route.abort();}
    });
    const go=path=>page.goto(origin+path,{waitUntil:'domcontentloaded'});
    const capture=async name=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:output+'/'+device+'-'+name+'.png'});
    };
    await go('/');
    const cards=page.locator('#home-live-rows article');
    await cards.nth(2).waitFor({timeout:25000});
    assert.match(await cards.first().innerText(),/YES [\d.]+¢\s*NO [\d.]+¢/);
    assert.match(await cards.first().innerText(),/Cutoff.*ET[\s\S]*Binance.*Fresh[\s\S]*nearest boundary/);
    const detail=await cards.first().getByRole('link').getAttribute('href');
    await page.locator('#live-markets').scrollIntoViewIfNeeded();
    await capture('live-markets');
    await page.getByRole('link',{name:'Testing guide',exact:true}).click();
    await page.locator('#testing-guide ol li').nth(3).waitFor();
    await capture('testing-guide');
    await go('/markets');
    const lens=page.getByRole('combobox',{name:'Market filter'});
    const first=page.locator('#market-rows a').first();
    await first.waitFor({timeout:25000});
    for(const mode of ['threshold','bracket','soon','near','recent','all']){
      await lens.selectOption(mode);
      assert.equal(new URL(page.url()).searchParams.get('filter'),mode);
      if(mode==='recent')await page.locator('#market-rows').getByText(/Jupiter: (YES|NO)/).first().waitFor({timeout:25_000});
    }
    await go(detail);
    const candle=page.locator('.source-workspace[data-latest-close-time]');
    await candle.waitFor({timeout:25000});
    const scale=candle.getByRole('combobox',{name:'Settlement chart price scale'});
    assert.equal(await scale.inputValue(),'price');
    await scale.selectOption('boundary');
    await candle.getByRole('combobox',{name:'Settlement chart range'}).selectOption('15');
    const inspect=candle.getByRole('slider',{name:'Explore observed closes'});
    const latest=await inspect.getAttribute('aria-valuetext');
    await candle.getByRole('button',{name:'Earlier',exact:true}).click();
    assert.notEqual(await inspect.getAttribute('aria-valuetext'),latest);
    await candle.getByRole('button',{name:'Later',exact:true}).click();
    await inspect.press('Home');
    assert.match(await inspect.getAttribute('aria-valuetext'),/O .* H .* L .* C /);
    assert.match(await candle.locator('.candle-update').innerText(),/Completed .*Checked .*Next check/);
    await capture('chart');
    if(process.env.RULELOCK_QUICK_CHECK!=='1'){
    const old=Number(await candle.getAttribute('data-latest-close-time'));
    await page.waitForFunction(time=>Number(document.querySelector('.source-workspace')?.dataset.latestCloseTime)>time,old,{timeout:105000});
    const updated=Number(await candle.getAttribute('data-latest-close-time'));
    console.log(device+' automatically advanced genuine Binance candle '+new Date(old).toISOString()+' → '+new Date(updated).toISOString());
    assert.equal(await scale.inputValue(),'boundary');
    if(device==='mobile')assert.equal(await candle.locator('.candle-arrival').first().evaluate(el=>getComputedStyle(el).animationName),'none');
    }
    const sibling=page.getByRole('navigation',{name:'Contracts in this event'}).getByRole('link');
    const allLinks=await sibling.all();
    for(const link of allLinks){
      if(await link.getAttribute('href')!==detail){await link.click();break;}
    }
    await page.waitForURL(url=>url.pathname!==detail);
    await go(detail);
    await page.getByRole('button',{name:'Save to watchlist'}).click();
    await page.locator('#settlement-scenario input').fill('70.91');
    await page.getByRole('button',{name:'Apply scenario'}).click();
    await page.getByText(/Simulated payout: (YES|NO)/).waitFor();
    await go('/compare');
    await page.locator('#compare-results .intel-row').nth(1).waitFor({timeout:25000});
    await page.locator('#compare-price').fill('70.91');
    assert.equal(await page.locator('#compare-results strong:is([data-outcome=yes],[data-outcome=no])').count(),2);
    await go('/watchlist');
    await page.locator('.monitor-state').waitFor({timeout:25000});
    await page.reload();
    await page.locator('.monitor-state').waitFor({timeout:25000});
    await go('/cases');
    assert.match(await page.locator('main').innerText(),/RuleLock independently calculates YES/);
    const bracket=await page.getByRole('link',{name:'Open the bracket workspace'}).getAttribute('href');
    await go(bracket);
    await page.locator('.source-workspace .candle-update').filter({hasText:'Fixed history'}).waitFor({timeout:25000});
    assert.deepEqual(errors,[]);
    console.log(device+' passed complete owner acceptance');
    await context.close();
  }
}finally{await browser.close();}
