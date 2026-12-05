import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const origin='https://rulelock-six.vercel.app';
const output=fileURLToPath(new URL('./assets/',import.meta.url));
const temp=await mkdtemp(join(tmpdir(),'rulelock-record-'));
const browser=await chromium.launch({executablePath:process.env.RULELOCK_CHROMIUM});
const context=await browser.newContext({viewport:{width:1440,height:810},reducedMotion:'reduce'});
await context.route(origin+'/**',async route=>{
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(route.request().url(),{signal:AbortSignal.timeout(10000)});
      const headers=Object.fromEntries(response.headers);
      for(const key of ['content-encoding','content-length','transfer-encoding'])delete headers[key];
      await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
      return;
    }catch{}
  }
  await route.abort();
});
const page=await context.newPage();
await context.route('https://jup.ag/_next/static/**',async route=>{
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(route.request().url(),{signal:AbortSignal.timeout(12000)});
      if(!response.ok)break;
      const headers=Object.fromEntries(response.headers);
      for(const key of ['content-encoding','content-length','transfer-encoding'])delete headers[key];
      await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
      return;
    }catch{}
  }
  await route.continue();
});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const ready=async (p,selector)=>p.locator(selector).first().waitFor({timeout:24000});
const venueOnly=process.argv.includes('--venue');
const manifestPath=join(output,'capture.json');
const manifests=venueOnly ? JSON.parse(await readFile(manifestPath,'utf8')).shots.filter(shot=>shot.name!=='venue') : [];
let done=false;

async function go(path,selector){
  for(let i=0;i<3;i++){
    try{
      await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:24000});
      await ready(page,selector);
      return;
    }catch(error){if(i===2)throw error;}
  }
}

async function focus(locator){
  await locator.first().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
}

async function click(p,locator){
  const rect=await locator.boundingBox();
  assert.ok(rect);
  await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5,{steps:10});
  await locator.evaluate(el=>el.animate([{outline:'2px solid #d5fa75',outlineOffset:'0px'},{outline:'2px solid transparent',outlineOffset:'6px'}],{duration:650}));
  await locator.click();
}

async function record(name,summary,action,p=page){
  await p.evaluate(()=>document.fonts.ready);
  const folder=join(temp,name);
  await mkdir(folder);
  const start=Date.now();
  const samples=[];
  const session=await context.newCDPSession(p);
  session.on('Page.screencastFrame',({data,sessionId})=>{
    void session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    samples.push({time:(Date.now()-start)/1000,data});
  });
  await session.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:1440,maxHeight:810,everyNthFrame:1});
  let end;
  try{
    await pause(500);
    await action();
    await pause(1400);
    end=(Date.now()-start)/1000;
  }finally{
    await session.send('Page.stopScreencast');
    await session.detach();
  }
  assert.ok(samples.length>0,'No browser frames captured for '+name);
  const first=samples[0].time;
  const files=await Promise.all(samples.map(async (sample,i)=>{
    const file=join(folder,'frame-'+i+'.jpg');
    await writeFile(file,Buffer.from(sample.data,'base64'));
    return file;
  }));
  const list=files.map((file,i)=>"file '"+file+"'\noption framerate 30\nduration "+
   Math.max(1/30,((samples[i+1]?.time??end)-samples[i].time)));
  const sequence=join(folder,'frames.ffconcat');
  await writeFile(sequence,'ffconcat version 1.0\n'+list.join('\n')+"\nfile '"+files.at(-1)+"'\noption framerate 30\n");
  const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',sequence,
    '-vf','fps=30,format=yuv420p','-c:v','libx264','-threads','3','-preset','ultrafast','-crf','19','-movflags','+faststart',
    join(output,name+'.mp4')],{stdio:'inherit'});
  assert.equal(result.status,0,'Encode failed for '+name);
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',join(output,name+'.mp4')],{encoding:'utf8'});
  manifests.push({name,summary,url:p.url(),capturedAt:new Date(start).toISOString(),samples:samples.length,
    duration:Number(probe.stdout.trim()),elapsed:+(end-first).toFixed(2)});
  await writeFile(join(output,'capture.json'),JSON.stringify({origin,viewport:'1440x810',recording:'Continuous Chromium compositor capture around verified actions',complete:done,shots:manifests},null,2)+'\n');
  console.log(name,samples.length,probe.stdout.trim());
}

async function captureVenue(venue,strike,eventUrl){
  const title=venue.getByText(new RegExp('^\\$?'+strike.replace('.','\\.')+'(?:\\.00)?$')).filter({visible:true});
  await title.first().waitFor({timeout:22000});
  assert.equal(venue.url(),eventUrl);
  const rule=venue.getByText(/This market will resolve to.*Binance 1 minute candle for SOL/).filter({visible:true}).first();
  await rule.waitFor({timeout:24000});
  await venue.waitForFunction(()=>{
    const {backgroundColor}=getComputedStyle(document.body);
    const styled=backgroundColor!=='rgba(0, 0, 0, 0)' && backgroundColor!=='rgb(255, 255, 255)';
    const quotes=document.body.innerText.split('\n').filter(text=>/^\d{1,2}\.\d+%$/.test(text)).length;
    return styled && quotes>=2;
  },undefined,{timeout:24000});
  await record('venue','Show the populated Jupiter event, scroll to its strikes and inspect the genuine Binance rule',async()=>{
    await venue.mouse.move(680,630);
    const bounds=await rule.boundingBox();
    assert.ok(bounds);
    await venue.mouse.wheel(0,Math.max(300,Math.min(720,bounds.y-530)));
    await pause(1100);
    await focus(rule);
  },venue);
}
async function complete(){
  done=true;
  await writeFile(manifestPath,JSON.stringify({origin,viewport:'1440x810',recording:'Continuous Chromium compositor capture around verified actions',complete:true,shots:manifests},null,2)+'\n');
}

try{
  if(venueOnly){
    const {eventId,strike}=JSON.parse(await readFile(join(output,'contract.json'),'utf8'));
    const destination='https://jup.ag/prediction/'+eventId;
    for(let attempt=0;attempt<3;attempt++){
      try{
        await page.goto(destination,{waitUntil:'domcontentloaded',timeout:24000});
        await captureVenue(page,strike,destination);
        break;
      }catch(error){
        console.log('Jupiter capture attempt',attempt+1,error.message);
        if(attempt===2)throw error;
      }
    }
    await complete();
  }else{
  await go('/replay#case','.reading');
  await focus(page.locator('.reading'));
  await record('replay','Original $70.91 replay and real candle highlight',async()=>{
    const highlight=page.getByRole('button',{name:'Highlight the final minute'});
    if(await highlight.isVisible())await click(page,highlight);
  });

  for(const asset of ['SOL','BTC','ETH','XRP']){
    await go('/markets?asset='+asset,'#market-rows tr:nth-child(3)');
    await ready(page,'#desk-feed .desk-price');
    await ready(page,'#desk-mini-chart rect:is(.candle-up,.candle-down)');
    assert.match(await page.locator('#desk-source-title').innerText(),new RegExp(asset));
    await record(asset.toLowerCase(),'Populated '+asset+' market rows and Binance settlement chart',async()=>{
      await page.mouse.move(1095,550);
      await page.mouse.wheel(0,215);
      await pause(650);
    });
  }

  const radarResponse=await fetch(origin+'/api/terminal?view=radar&asset=SOL');
  assert.ok(radarResponse.ok);
  const radar=await radarResponse.json();
  const candidates=radar.rows.filter(({market})=>market.model.type==='threshold'&&market.yes!==null&&market.no!==null);
  const target=candidates.find(({market})=>market.model.strike==='60'&&market.eventId==='POLY-1473865')
    ??candidates.find(({market})=>market.model.strike==='60')??candidates[0];
  assert.ok(target);
  const {market}=target;
  const strike=market.model.strike;
  const next=(Number(strike)+.01).toFixed(2);
  const workspace='/markets/'+market.eventId+'/'+market.marketId;
  await writeFile(join(output,'contract.json'),JSON.stringify({strike,next,eventId:market.eventId,marketId:market.marketId},null,2)+'\n');
  await go(workspace,'.source-workspace rect:is(.candle-up,.candle-down)');
  await record('chart','Show contract rules, change chart range and scale, inspect a candle',async()=>{
    await page.getByLabel('Settlement chart range').selectOption('15');
    await pause(600);
    await page.getByLabel('Settlement chart price scale').selectOption('boundary');
    await pause(550);
    const plot=page.locator('.source-workspace svg').first();
    const rect=await plot.boundingBox();
    assert.ok(rect);
    await page.mouse.move(rect.x+rect.width*.25,rect.y+rect.height*.54);
    await page.mouse.move(rect.x+rect.width*.69,rect.y+rect.height*.54,{steps:22});
    await page.locator('.source-workspace').getByRole('slider').press('Home');
  });

  await go('/radar?asset=SOL','#radar-results .boundary-strip');
  await record('radar','Sort live Radar contracts by distance and inspect genuine boundary graphics',async()=>{
    await page.getByLabel('Sort by').selectOption('distance');
    await pause(600);
    await page.mouse.move(1120,630);
    await page.mouse.wheel(0,155);
  });

  await go('/compare?asset=SOL','#compare-results article:nth-child(2)');
  await ready(page,'#compare-chart rect:is(.candle-up,.candle-down)');
  const comparisonInput=page.locator('#compare-price');
  const apply=page.getByRole('button',{name:'Apply scenario'});
  const compareCases=await page.locator('#compare-results article h2').allTextContents();
  assert.equal(compareCases.length,2);
  let comparisonPrice;
  for(const value of [strike,'55','56','61','65','70','50','59.99','62','72','80','100','0']){
    await comparisonInput.fill(value);
    if(await page.locator('#compare-results [data-outcome=yes]').count()&&await page.locator('#compare-results [data-outcome=no]').count()){
      comparisonPrice=value;
      break;
    }
  }
  assert.ok(comparisonPrice,'Comparison did not provide distinct outcomes');
  await comparisonInput.clear();
  await record('compare','Apply one close and show the two opposite outcomes',async()=>{
    await comparisonInput.pressSequentially(comparisonPrice,{delay:120});
    await pause(600);
    await click(page,apply);
    await page.locator('#compare-feedback').filter({hasText:'Scenario applied'}).waitFor();
  });

  await go(workspace,'.source-workspace rect:is(.candle-up,.candle-down)');
  const form=page.locator('#settlement-scenario');
  const price=form.getByLabel('Hypothetical close (USDT)');
  await focus(form);
  await price.clear();
  await record('scenario','Enter exact strike to get NO, raise the close by 0.01 to get YES',async()=>{
    await price.pressSequentially(strike,{delay:120});
    await click(page,form.getByRole('button',{name:'Apply scenario'}));
    await ready(page,'#scenario-result[data-outcome=no]');
    await pause(2250);
    await price.clear();
    await price.pressSequentially(next,{delay:115});
    await click(page,form.getByRole('button',{name:'Apply scenario'}));
    await ready(page,'#scenario-result[data-outcome=yes]');
  });

  await go(workspace,'.source-workspace rect:is(.candle-up,.candle-down)');
  await record('save','Click the labeled star and confirm the saved state',async()=>{
    await click(page,page.getByRole('button',{name:/Save to watchlist/}));
    await ready(page,'.watch-toggle[aria-pressed=true]');
    await page.locator('#save-feedback').filter({hasText:'Saved to watchlist'}).waitFor();
  });
  await go('/watchlist','.monitor-state');
  await record('watchlist','Open the saved contract with its live status, cutoff and confirmed price',async()=>{
    await page.mouse.move(1050,530,{steps:15});
  });

  await go('/cases','.case-library .case-equation');
  await record('cases','Show both settlement outcomes then reveal the original bracket rule',async()=>{
    await pause(850);
    await click(page,page.getByText('Read the original bracket rule',{exact:true}));
    await page.mouse.move(1000,590);
    await page.mouse.wheel(0,180);
    await pause(700);
    await page.mouse.wheel(0,-180);
  });

  await go(workspace,'.source-workspace rect:is(.candle-up,.candle-down)');
  const venueLocator=page.getByRole('link',{name:'Open Jupiter and select $'+strike});
  let venue;
  await record('handoff','Click the exact strike’s event link after the Binance chart and Jupiter price are available',async()=>{
    const popup=page.waitForEvent('popup');
    await click(page,venueLocator);
    venue=await popup;
  });
  await captureVenue(venue,strike,market.eventUrl);
  await complete();
  }
}finally{await browser.close();}
