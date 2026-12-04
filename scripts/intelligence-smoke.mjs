import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const origin=process.argv[2]??'http://127.0.0.1:3068';
const size=process.argv[3]??'desktop';
const viewport={desktop:{width:1440,height:950},tablet:{width:820,height:1050},mobile:{width:390,height:844}}[size];
const out=process.env.RULELOCK_QA??'/tmp/rulelock-intelligence-qa';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM,args:['--no-sandbox']});
try {
  const context=await browser.newContext({viewport,reducedMotion:'reduce'});
  const page=await context.newPage();
  const failures=[];
  page.on('pageerror',error=>failures.push(error.message));
  const open=async path=>{
    for(let attempt=1;;attempt++){
      try {await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:25_000});break;}
      catch(error){if(attempt===3 || !/net::ERR_/.test(error.message))throw error;}
    }
  };
  const capture=async name=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'viewport overflow on '+name);
    await page.screenshot({path:out+'/'+size+'-'+name+'.png',fullPage:true});
  };
  await open('/');
  await page.getByRole('link',{name:'Settlement Radar',exact:true}).first().click();
  await page.locator('.intel-row h2 a').first().waitFor({timeout:26_000});
  assert.match(await page.locator('#intel-observation').innerText(),/completed 1m close/);
  await page.locator('[name=sort]').selectOption('distance');
  await capture('radar');
  await page.getByRole('link',{name:'Compare contracts',exact:true}).click();
  await page.locator('#compare-results .intel-row').nth(1).waitFor({timeout:26_000});
  const picker=page.getByText(/Choose contracts · 2 selected/);
  await picker.press('Enter');
  assert.ok(await page.locator('#compare-contracts input').first().isVisible());
  await picker.press('Enter');
  await page.locator('#compare-price').fill('70.91');
  await page.getByRole('button',{name:'Apply scenario'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#compare-results .intel-metric')].some(node=>/Hypothetical outcome\s*(YES|NO)/.test(node.textContent)),{},{timeout:26_000});
  const slider=page.getByRole('slider',{name:'Explore observed closes'});
  const old=await slider.getAttribute('aria-valuetext');
  await slider.press('Home');
  assert.notEqual(await slider.getAttribute('aria-valuetext'),old);
  await capture('comparison');
  const contract=page.locator('#compare-results .intel-row h2 a').first();
  const target=await contract.getAttribute('href');
  assert.match(target,/^\/markets\/POLY-/);
  await contract.click();
  await page.getByRole('button',{name:'Save to watchlist'}).click({timeout:25_000});
  await open('/watchlist');
  await page.locator('.monitor-state').first().waitFor({timeout:26_000});
  await capture('monitor');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.monitor-state').first().waitFor({timeout:26_000});
  await open('/cases');
  assert.match(await page.locator('main').innerText(),/Jupiter reported YES\. RuleLock independently calculates YES/);
  await page.getByText('Read the original bracket rule').click();
  await page.getByRole('link',{name:'Binance observations',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
  await page.route('**/api/terminal?view=radar',route=>route.fulfill({status:503,json:{error:'Provider unavailable for this check.'}}));
  await open('/radar');
  await page.getByRole('status').getByText('Provider unavailable for this check.').waitFor();
  assert.equal(await page.locator('.intel-row').count(),0);
  assert.deepEqual(failures,[]);
  console.log(size+' passed Radar, comparison scenario and keyboard chart, market '+target+', saved monitor across reload, cases, and reduced motion.');
} finally {
  await browser.close();
}
