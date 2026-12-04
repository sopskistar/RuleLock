import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const [origin='http://127.0.0.1:3000',out='/tmp/rulelock-workspace-qa',...specs]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM,args:['--no-sandbox']});
for(const [size,width,height] of [['desktop',1440,920],['tablet',820,1024],['mobile',390,844]]){
 if(specs.length&&!specs.includes(size))continue;
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',hasTouch:size==='mobile'});
 const page=await context.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 if(origin.startsWith('https'))await page.route(origin+'/**',async route=>{
   try{await route.fulfill({response:await route.fetch({maxRetries:2,timeout:21000})});}catch(error){console.error(error.message);await route.abort();}
 });
 const open=path=>page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:26000});
 const capture=async(name,focus)=>{
   if(focus)await page.locator(focus).scrollIntoViewIfNeeded();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,size+' overflow on '+name);
   assert.equal(await page.locator('main').count(),1);
   assert.equal(await page.locator('main h1:visible').count(),1);
   await page.screenshot({path:out+'/'+size+'-'+name+'.png',timeout:18000});
 };
 try{
  await open('/markets');
  await page.locator('#market-rows a').first().waitFor({timeout:26000});
  await page.locator('#desk-feed .desk-price').waitFor({timeout:26000});
  assert.ok(await page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Markets',exact:true}).getAttribute('aria-current'));
  await capture('terminal');
  await open('/radar');
  await page.locator('#radar-results h2 a').first().waitFor({timeout:26000});
  await page.locator('[name=sort]').selectOption('distance');
  assert.ok(await page.locator('.boundary-strip[aria-label]').count()>0);
  const workspace=await page.locator('#radar-results h2 a').first().getAttribute('href');
  await capture('radar');
  await open('/compare');
  await page.locator('#compare-results .intel-row').nth(1).waitFor({timeout:26000});
  await page.locator('#compare-price').fill('70.91');
  assert.equal(await page.locator('#compare-results :is([data-outcome=yes],[data-outcome=no])').count(),2);
  const slider=page.getByRole('slider',{name:'Explore observed closes'});
  const previous=await slider.getAttribute('aria-valuetext');
  await slider.press('Home');
  assert.notEqual(await slider.getAttribute('aria-valuetext'),previous);
  await page.getByRole('combobox',{name:'Settlement chart price scale'}).selectOption('boundary');
  assert.ok(await page.locator('#compare-chart .candle-scenario').count());
  await capture('comparison-chart');
  await page.evaluate(()=>scrollTo(0,0));
  await capture('comparison');
  await open(workspace);
  const range=page.getByRole('combobox',{name:'Settlement chart range'});
  await range.selectOption('15',{timeout:26000});
  assert.ok(await page.locator('.source-workspace rect:is(.candle-up,.candle-down)').count()>=10);
  await page.locator('.forecast-chart svg').waitFor({timeout:26000});
  assert.match(await page.locator('.contract-payout').innerText(),/YES pays[\s\S]*NO pays/);
  assert.equal(await page.locator('.market-enter').evaluate(el=>getComputedStyle(el).animationName),'none');
  await capture('workspace');
  await page.getByText('Jupiter order book',{exact:true}).click();
  await page.getByRole('heading',{name:'YES bids',exact:true}).waitFor({timeout:25000});
  assert.ok(await page.locator('.liquidity-columns tbody tr').count()>0);
  await page.locator('#settlement-scenario input').first().fill('70.91');
  await page.locator('#settlement-scenario button.primary').click();
  await page.getByText(/Simulated payout:/).waitFor();
  await capture('scenario','#settlement-scenario');
  await page.getByRole('button',{name:'Save to watchlist'}).click();
  await open('/watchlist');
  await page.locator('.monitor-state').waitFor({timeout:26000});
  await capture('watchlist');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.monitor-state').waitFor({timeout:26000});
  await open('/cases');
  await page.getByText('Read the original bracket rule').click();
  assert.match(await page.locator('main').innerText(),/Jupiter reported YES\. RuleLock independently calculates YES/);
  await capture('cases');
  assert.deepEqual(errors,[]);
  console.log(size+' passed all seven captures, data, order book, calculator, monitor persistence, evidence and accessibility interaction checks for '+workspace);
 } catch(error){console.error(size,error.message);process.exitCode=1;await page.screenshot({path:out+'/'+size+'-failed.png'}).catch(()=>{});}
 await context.close();
}
await browser.close();
