import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const origin=process.env.RULELOCK_URL||'http://localhost:3064';
const out=process.env.RULELOCK_QA_DIR||'/tmp/rulelock-terminal-qa';
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM});
await mkdir(out,{recursive:true});
try {
  for(const [device,width,height] of [['desktop',1440,900],['tablet',768,1024],['mobile',390,844]]) {
    if(process.env.RULELOCK_DEVICE && process.env.RULELOCK_DEVICE!==device) continue;
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:device==='mobile'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    async function go(path){
      let error;
      for(let i=0;i<3;i++) try {return await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:16000});} catch(e){error=e;}
      throw error;
    }
    const link=name=>page.getByRole('link',{name,exact:true});
    const button=name=>page.getByRole('button',{name,exact:true});
    const shot=name=>page.screenshot({path:join(out,device+'-'+name+'.png')});
    await go('/markets');
    await page.locator('#market-rows a').first().waitFor();
    assert.ok(await page.locator('#market-rows a').count()>1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('explorer');
    await page.getByRole('searchbox').fill('Solana');
    await button('Search').click();
    await page.locator('#market-rows a').filter({hasText:/solana/i}).first().waitFor();
    await link('Find supported SOL contracts').click();
    await page.locator('#market-rows').getByText('Evaluator supported',{exact:true}).first().waitFor();
    await page.locator('#market-rows a').first().click();
    await page.getByRole('heading',{name:'Settlement scenario'}).waitFor();

    await go('/cases');
    await page.getByText('Jupiter reported YES. RuleLock independently calculates YES.',{exact:true}).waitFor();
    await link('Open the original replay').click();
    await page.getByText('Results agree',{exact:true}).waitFor();
    await page.getByText('Original rules and evidence',{exact:true}).click();
    await link('Binance observations').waitFor();
    await go('/cases');
    await link('Open the bracket workspace').click();
    await button('Calculate scenario').click();
    await page.getByText('Simulated payout: YES',{exact:true}).waitFor();
    await page.getByLabel('Hypothetical close (USDT)').fill('80');
    await button('Calculate scenario').click();
    await page.getByText('Simulated payout: NO',{exact:true}).waitFor();
    await page.getByLabel('Observation minute').selectOption('-1');
    await button('Calculate scenario').click();
    await page.getByText('This observation is outside the decisive minute.',{exact:false}).waitFor();
    await button('Save to watchlist').click();
    await page.getByText('Saved in this browser.',{exact:true}).waitFor();
    await link('View watchlist').click();
    const saved=page.getByText('POLY-7288640',{exact:false});
    await saved.waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await saved.waitFor();
    await button('Remove').click();
    await page.getByText('No saved contracts yet.',{exact:false}).waitFor();

    const live=await (await page.request.get(origin+'/api/live')).json();
    assert.equal(live.state,'live',JSON.stringify(live));
    const workspace='/markets/'+live.venue.split('/').at(-1)+'/'+live.marketId;
    await go(workspace);
    await button('Load forecast history').click();
    const slider=page.getByRole('slider',{name:'Inspect forecast point'});
    await slider.waitFor();
    const point=await slider.getAttribute('aria-valuetext');
    await slider.press('ArrowLeft');
    assert.notEqual(await slider.getAttribute('aria-valuetext'),point);
    assert.equal(await page.locator('.forecast-chart').evaluate(node=>getComputedStyle(node).animationName),'none');
    await button('Check Binance evidence').click();
    await page.getByText(/Latest completed 1m close:/).waitFor();
    await page.evaluate(()=>window.scrollTo(0,0));
    await shot('workspace');

    if(process.env.REQUIRE_VENUE==='1' && device!=='tablet'){
      await go(workspace);
      const handoff=link('Open Jupiter and select $'+live.strike);
      const [tab]=await Promise.all([page.waitForEvent('popup'),handoff.click()]);
      await tab.waitForLoadState('load',{timeout:16000}).catch(()=>{});
      assert.equal(tab.url(),live.venue);
      await tab.getByText(live.title.replace('$'+live.strike,'___'),{exact:true}).first().waitFor();
      const strike=tab.getByText(new RegExp('^\\$?'+live.strike.replace('.','\\.')+'$')).filter({visible:true}).first();
      for(let i=0;i<4 && !(await strike.isVisible());i++){
        await tab.getByText('More Markets',{exact:true}).filter({visible:true}).first().click({timeout:5000}).catch(()=>{});
        await strike.waitFor({timeout:2400}).catch(()=>{});
      }
      await strike.waitFor({timeout:8000}).catch(async error=>{
        await tab.screenshot({path:join(out,device+'-venue-error.png')});
        console.error((await tab.locator('body').innerText()).slice(-4500));
        throw error;
      });
      assert.match(await tab.locator('body').innerText(),/Binance 1 minute candle for SOL\/USDT/);
      await tab.close();
    }
    assert.deepEqual(errors,[]);
    console.log(device+' passed full terminal journey using '+live.marketId);
    await page.context().close();
  }
}finally{await browser.close();}
