import {settlementChart} from './settlement-chart.js';
import {evaluateClose} from './payout-math.js';
import {watchControl} from './watchlist.js';

const find = id => document.getElementById(id);
const assetPicker=find('settlement-asset');
const requestedAsset=new URLSearchParams(location.search).get('asset');
const asset=[...(assetPicker?.options??[])].some(option=>option.value===requestedAsset)?requestedAsset:'SOL';
if(assetPicker){
  assetPicker.value=asset;
  if(asset!=='SOL'){
    for(const link of document.querySelectorAll('a:is([href="/markets"],[href="/radar"],[href="/compare"],[href="/markets?scope=all"])')){
      const destination=new URL(link.href);
      destination.searchParams.set('asset',asset);
      link.href=destination;
    }
  }
  assetPicker.addEventListener('change',()=>{
    const url=new URL(location.href);
    url.searchParams.set('asset',assetPicker.value);
    url.searchParams.delete('cutoff');
    url.searchParams.delete('contract');
    if(url.pathname==='/')url.hash='live-markets';
    location.assign(url);
  });
  assetPicker.disabled=false;
}
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
function link(text,href) {
  const element=node('a',text);
  element.href=href;
  return element;
}
const ref = market => market.eventId+'/'+market.marketId;
const marketPath = market => '/markets/'+ref(market);
const title = market => market.eventTitle.includes('___')
  ? market.eventTitle.replace('___','$'+market.title) : market.eventTitle+' / '+market.title;
const formatter=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZone:'America/New_York'});
function restoreListingFocus(root, render) {
  const focused=document.activeElement;
  const selector=focused?.matches('button.watch-toggle')?'button.watch-toggle':'a';
  const parent=focused?.closest('tr, article');
  const href=parent?.querySelector('a')?.getAttribute('href');
  const restore=href&&root.contains(parent);
  render();
  if(restore){
    for(const row of root.children){
      if(row.querySelector('a')?.getAttribute('href')===href){
        row.querySelector(selector)?.focus({preventScroll:true});
        break;
      }
    }
  }
}
const date = time => time ? formatter.format(time)+' ET' : 'Unavailable';
const money = value => '$'+new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:8}).format(value);
const quote = value => value===null?'—':new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value)+'¢';
const freshSource = boundary => boundary && Date.now()-boundary.at <= 120_000;
const freshMarket = checkedAt => Date.now()-checkedAt < 30_000;
function countdown(time) {
  if(!time)return 'Cutoff unavailable';
  const remaining=Math.ceil((time-Date.now())/60_000);
  return remaining<=0?'Cutoff passed':remaining<60?remaining+' min to cutoff':
    remaining<1440?Math.floor(remaining/60)+'h '+remaining%60+'m to cutoff':(remaining/1440).toFixed(1)+' days to cutoff';
}
function condition(model) {
  return model.type==='threshold'?'Close > $'+model.strike:'$'+model.lower+' ≤ close < $'+model.upper;
}
function movement(boundary) {
  return boundary?.crossings.map(c=>'Crossed $'+c.boundary+' '+c.direction+' · '+c.from+' → '+c.to+' · '+date(c.at)).join(' / ') || 'No crossing in available window';
}
const signalError = error => error.name==='TimeoutError'?'Data request timed out.':error.message;
async function read(view, input={}) {
  const query=new URLSearchParams({view,asset});
  for(const [key,value] of Object.entries(input)) {
    if(Array.isArray(value)) value.forEach(item=>query.append(key,item));
    else query.set(key,value);
  }
  const response=await fetch('/api/terminal?'+query,{cache:'no-store',signal:AbortSignal.timeout(17_000)});
  const body=await response.json();
  if(!response.ok)throw new Error(body.error || 'Data provider unavailable.');
  return body;
}
function metric(label,value,parent,expires) {
  const item=node('div',undefined,'intel-metric');
  item.append(node('span',label),node('strong',value));
  if(expires)item.lastChild.dataset.quoteExpiry=String(expires);
  parent.append(item);
}
function observe(source) {
  const el=find('intel-observation');
  if(!el)return;
  el.replaceChildren();
  const last=source?.latest ?? source?.candles?.at(-1);
  if(last){
    el.append(node('span','Binance '+source.asset+'/USDT · completed 1m close'),
      node('strong',money(last.close),'intel-price'),
      node('span',date(last.closeTime)+(Date.now()-last.closeTime>120_000?' · Stale observation':' · Fresh observation')));
  } else el.append(node('strong','Settlement-source observation unavailable'));
  if(source?.source)el.append(link('Binance observations',source.source));
}
function refreshTask(button,action,interval=25_000){
  let active=false;
  async function update(){
    if(active)return;
    active=true;
    button.disabled=true;
    button.setAttribute('aria-busy','true');
    try { await action(); }
    finally { active=false;button.disabled=false;button.removeAttribute('aria-busy'); }
  }
  button.addEventListener('click',update);
  setInterval(()=>{if(!document.hidden)update();},interval);
  return update;
}
function boundaryStrip(market,boundary){
  if(!freshSource(boundary))return null;
  const close=Number(boundary.close);
  const limits=market.model.type==='threshold'?[Number(market.model.strike)]:[Number(market.model.lower),Number(market.model.upper)];
  const min=Math.min(close,...limits);
  const max=Math.max(close,...limits);
  const margin=Math.max((max-min)*.12,close*.006,.01);
  const position=value=>Math.round((value-min+margin)/(max-min+2*margin)*1000)/10+'%';
  const strip=node('div',undefined,'boundary-strip');
  strip.setAttribute('role','img');
  strip.setAttribute('aria-label','Observed '+money(close)+' USDT, payout boundaries '+limits.map(money).join(' and '));
  for(const edge of limits){
    const tick=node('span',undefined,'boundary-mark');
    tick.style.setProperty('--place',position(edge));strip.append(tick);
  }
  const marker=node('span',undefined,'boundary-close');
  marker.style.setProperty('--place',position(close));
  strip.append(marker);
  return strip;
}
function radar() {
  const controls=find('radar-controls');
  const status=find('intel-status');
  const rows=find('radar-results');
  const more=find('radar-more');
  let snapshot;
  let limit=15;
  function render() {
    if(!snapshot)return;
    const data=new FormData(controls);
    const mode=data.get('mode');
    const sort=data.get('sort');
    const distance=row=>freshSource(row.boundary)?row.boundary.nearest.distance:Infinity;
    const near=({boundary})=>freshSource(boundary) && boundary.nearest.distance<=Number(boundary.close)*.01;
    const filters={
      all:()=>true, soon:({market})=>market.cutoff-Date.now()<=86_400_000, near,
      inside:({boundary})=>freshSource(boundary) && (boundary.position==='inside bracket'||boundary.position==='at boundary'&&boundary.nearest.edge==='lower'),
      outside:({boundary})=>freshSource(boundary) && (boundary.position==='outside bracket'||boundary.position==='at boundary'&&boundary.nearest.edge==='upper'),
      crossing:({boundary})=>Boolean(boundary?.crossings.length),
      fresh:({boundary})=>Boolean(freshSource(boundary)),unavailable:({boundary})=>!freshSource(boundary),
    };
    const matches=snapshot.rows.filter(row=>row.market.cutoff>Date.now()&&filters[mode](row)).sort((a,b)=>{
      if(sort==='distance')return distance(a)-distance(b)||a.market.cutoff-b.market.cutoff;
      if(sort==='crossing')return (b.boundary?.crossings[0]?.at??0)-(a.boundary?.crossings[0]?.at??0)||a.market.cutoff-b.market.cutoff;
      return a.market.cutoff-b.market.cutoff;
    });
    rows.replaceChildren();
    observe(snapshot.source);
    for(const {market,boundary} of matches.slice(0,limit)){
      const row=node('article',undefined,'intel-row');
      const heading=node('div',undefined,'intel-row-title');
      const marketLink=link(title(market),marketPath(market));
      heading.append(node('h2'),node('p',condition(market.model)));
      heading.firstChild.append(marketLink);
      heading.append(link('Compare at this cutoff','/compare?asset='+market.model.asset+'&cutoff='+market.cutoff+'&contract='+encodeURIComponent(ref(market))));
      const numbers=node('div',undefined,'intel-metrics');
      metric('Nearest boundary',boundary&&freshSource(boundary)?money(boundary.nearest.distance)+' USDT · '+boundary.position:'Unavailable or stale',numbers);
      const strip=boundaryStrip(market,boundary);
      if(strip)numbers.lastChild.append(strip);
      metric('Decisive cutoff',date(market.cutoff),numbers);
      metric('Last observed movement',boundary?movement(boundary):'Source unavailable',numbers);
      row.append(heading,numbers);
      rows.append(row);
    }
    if(!matches.length)rows.append(node('p','No contracts match these filters.'));
    more.hidden=limit>=matches.length;
    status.textContent=matches.length+' matching contracts · Jupiter checked '+date(snapshot.checkedAt)+
      (snapshot.hasNext?' · First 60 '+asset+' events':'')+(freshMarket(snapshot.checkedAt)?'':' · Jupiter snapshot stale');
  }
  controls.addEventListener('change',()=>{limit=15;render();});
  controls.addEventListener('submit',event=>event.preventDefault());
  more.addEventListener('click',()=>{limit+=15;render();});
  const update=refreshTask(find('radar-refresh'),async()=>{
    status.textContent='Refreshing Jupiter and Binance…';
    try { snapshot=await read('radar');render(); }
    catch(error){ snapshot=null;rows.replaceChildren();more.hidden=true;observe(null);status.textContent=signalError(error); }
  });
  update();
}
const section=document.querySelector('#intel');
if(section?.dataset.view==='radar') radar();

function comparison(){
  const cutoff=find('compare-cutoff'), selectors=find('compare-contracts'), form=find('compare-scenario');
  const price=find('compare-price'), results=find('compare-results'), chart=find('compare-chart'), status=find('intel-status');
  const query=new URLSearchParams(location.search);
  let groups=new Map(), loaded=false, requestId=0, applyChart, outcomes=[];
  function options(preferred) {
    const marketList=groups.get(+cutoff.value)??[];
    const defaults=preferred?.length?preferred:[marketList[0],marketList.find(m=>m.model.type!==marketList[0]?.model.type)??marketList[1]].filter(Boolean).map(ref);
    selectors.replaceChildren(node('legend','Choose two to eight contracts'));
    for(const market of marketList){
      const label=node('label');
      const check=node('input');
      check.type='checkbox';check.value=ref(market);check.checked=defaults.includes(check.value);
      label.append(check,node('span',title(market)));
      selectors.append(label);
    }
  }
  function updateScenario(){
    const input=price.value.trim();
    let valid=false;
    for(const {model,element} of outcomes){
      const outcome=evaluateClose(model,input);
      valid ||= Boolean(outcome);
      element.textContent=outcome?outcome.toUpperCase():input?'Invalid close':'Enter a close';
      element.dataset.outcome=outcome??'';
    }
    applyChart?.(valid?Number(input):null);
    return valid;
  }
  const selected=()=>Array.from(selectors.querySelectorAll('input:checked'),input=>input.value);
  async function calculate(){
    const request=++requestId;
    const refs=selected();
    outcomes=[];applyChart=undefined;
    find('compare-selection-count').textContent='Choose contracts · '+refs.length+' selected';
    if(refs.length<2||refs.length>8){
      chart.replaceChildren();results.replaceChildren();
      status.textContent='Choose two to eight contracts with this cutoff.';
      return;
    }
    status.textContent='Checking selected contracts…';
    try {
      const data=await read('comparison',{ref:refs});
      if(request!==requestId)return;
      observe(data.source);
      applyChart=settlementChart(chart,{candles:data.source?.candles,markets:data.rows.map(r=>r.market),cutoff:data.rows[0].market.cutoff,checkedAt:data.source?.checkedAt,live:true,interval:25,asset});
      results.replaceChildren();
      for(const {market} of data.rows){
        const row=node('article',undefined,'intel-row');
        const heading=node('div',undefined,'intel-row-title');
        const h=node('h2');h.append(link(title(market),marketPath(market)));
        const explanation=market.model.type==='threshold'
          ? 'NO at or below $'+market.model.strike
          : 'NO below $'+market.model.lower+' or at or above $'+market.model.upper;
        heading.append(h,node('p','YES if '+condition(market.model)),node('p',explanation));
        const numbers=node('div',undefined,'intel-metrics');
        metric('YES / NO',freshMarket(data.checkedAt)?quote(market.yes)+' / '+quote(market.no):'Quote stale',numbers,data.checkedAt+30_000);
        metric('Decisive cutoff',date(market.cutoff),numbers);
        metric('Hypothetical outcome','Enter a close',numbers);
        outcomes.push({model:market.model,element:numbers.lastChild.lastChild});
        row.append(heading,numbers);results.append(row);
      }
      updateScenario();
      status.textContent=data.rows.length+' compatible contracts · Jupiter checked '+date(data.checkedAt);
    } catch(error) {
      if(request!==requestId)return;
      chart.replaceChildren();results.replaceChildren();observe(null);
      status.textContent=signalError(error);
    }
  }
  function updateSelection(){
    feedback.textContent='Enter a close for the decisive minute.';
    calculate();
  }
  cutoff.addEventListener('change',()=>{options();updateSelection();});
  selectors.addEventListener('change',updateSelection);
  const feedback=find('compare-feedback');
  price.addEventListener('input',()=>{
    updateScenario();
    price.removeAttribute('aria-invalid');
    feedback.textContent='Previewing the close. Apply to confirm the scenario.';
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!outcomes.length){
      feedback.textContent='Choose two to eight available contracts with the same settlement window.';
    }else if(updateScenario()){
      feedback.textContent='Scenario applied · '+price.value.trim()+' USDT at the decisive minute across '+outcomes.length+' contracts.';
    }else{
      price.setAttribute('aria-invalid','true');
      feedback.textContent='Enter a non-negative close with up to 12 whole digits and eight decimal places.';
      price.focus();
    }
  });
  const refresh=refreshTask(find('compare-refresh'),async()=>{
    try {
      const snapshot=await read('radar');
      const previous=selected(), current=+cutoff.value || +query.get('cutoff');
      groups=new Map();
      const nearest=new Map(snapshot.rows.map(({market,boundary})=>[ref(market),freshSource(boundary)?boundary.nearest.distance:Infinity]));
      for(const {market} of snapshot.rows){
        if(market.cutoff<=Date.now())continue;
        if(!groups.has(market.cutoff))groups.set(market.cutoff,[]);
        groups.get(market.cutoff).push(market);
      }
      for(const [time,markets] of groups){
        if(markets.length<2)groups.delete(time);
        else markets.sort((a,b)=>nearest.get(ref(a))-nearest.get(ref(b)));
      }
      cutoff.replaceChildren(...[...groups].sort(([a],[b])=>a-b).map(([time])=>{
        const option=node('option',date(time));option.value=String(time);return option;
      }));
      if(groups.has(current))cutoff.value=String(current);
      const group=groups.get(+cutoff.value)??[];
      if(!loaded||current!==+cutoff.value||!previous.every(id=>group.some(m=>ref(m)===id))){
        const linked=group.find(m=>ref(m)===query.get('contract'));
        const other=linked&&(group.find(m=>m.model.type!==linked.model.type)??group.find(m=>ref(m)!==ref(linked)));
        options(linked&&other?[ref(linked),ref(other)]:undefined);
      }
      if(group.length===0){requestId++;options();chart.replaceChildren();results.replaceChildren();observe(snapshot.source);status.textContent='No compatible open contracts are available.';return;}
      loaded=true;
      await calculate();
    } catch(error){requestId++;chart.replaceChildren();results.replaceChildren();observe(null);status.textContent=signalError(error);}
  });
  refresh();
}

if(section?.dataset.view==='compare') comparison();

const monitorLabels={
  tracking:'Tracking', 'awaiting-observation':'Awaiting decisive observation',
  'awaiting-resolution':'Awaiting official resolution', verified:'Independently verified',
  'evidence-unavailable':'Evidence unavailable', mismatch:'Verification mismatch',
  'official-nonbinary':'Non-binary official result',
};
function renderMonitor(target, row) {
  target.replaceChildren();
  if(!row?.market){target.append(node('p',row?.error??'Market update unavailable.'));return;}
  const {market,checkedAt,boundary,verification,source}=row;
  const fresh=freshMarket(checkedAt);
  const passed=market.cutoff && market.cutoff<=Date.now();
  const movementText=boundary?movement(boundary):'Source unavailable';
  const numbers=node('div',undefined,'intel-metrics');
  metric('Jupiter status',market.status+(fresh?'':' · Stale'),numbers);
  metric('YES / NO',fresh&&market.status==='open'&&!passed?quote(market.yes)+' / '+quote(market.no):'—',numbers,Math.min(checkedAt+30_000,market.cutoff??Infinity));
  if(!market.model){
    target.append(numbers,node('p','Independent settlement monitoring is unsupported for this rule.'));
    return;
  }
  const near=freshSource(boundary)&&boundary.nearest.distance<=Number(boundary.close)*.01;
  const soon=!passed&&market.cutoff-Date.now()<=3_600_000;
  const state=verification?.state;
  const label=state==='tracking'
    ? [soon?'Approaching settlement':'',near?'Near boundary':'',!freshSource(boundary)?'Source unavailable or stale':''].filter(Boolean).join(' · ')||'Tracking'
    : monitorLabels[state]??'Evidence unavailable';
  target.append(node('strong',label,'monitor-state'));
  metric((passed?'Pre-cutoff ':'')+market.model.asset+'/USDT close',boundary?money(boundary.close)+' · '+date(boundary.at)+(passed?'':freshSource(boundary)?' · Fresh':' · Stale'):'Unavailable',numbers);
  metric('Nearest boundary',boundary&&(passed||freshSource(boundary))
    ?money(boundary.nearest.distance)+' USDT · '+boundary.position:'Unavailable or stale',numbers);
  if(passed){
    metric('Official outcome',market.result?market.result.toUpperCase():'Pending',numbers);
    metric('RuleLock calculation',verification?.independent?.toUpperCase()??'Unavailable',numbers);
  }
  target.append(numbers,node('p',movementText),node('p','Jupiter checked '+date(checkedAt)));
  const links=node('div',undefined,'link-row');
  links.append(link('Jupiter market record',market.primary));
  if(source)links.append(link('Original Binance observations',source));
  target.append(links);
}

function monitor(){
  const status=find('watch-status');
  const controls=find('watch-refresh');
  let rerun=false;
  const update=refreshTask(controls,async()=>{
    const targets=[...document.querySelectorAll('[data-market-ref]')];
    if(!targets.length){status.textContent='';return;}
    status.textContent='Checking saved contracts…';
    const byEvent=Object.groupBy(targets,target=>target.dataset.marketRef.split('/')[0]);
    const batches=[];
    for(const values of Object.values(byEvent))
      for(let i=0;i<values.length;i+=16)batches.push(values.slice(i,i+16));
    let failures=0;
    for(const batch of batches){
      if(!batch.some(target=>target.isConnected)){rerun=true;continue;}
      try {
        const data=await read('monitor',{ref:batch.map(target=>target.dataset.marketRef)});
        const rows=new Map(data.rows.map(row=>[row.ref,row]));
        for(const target of batch){
          const row=rows.get(target.dataset.marketRef);
          if(!row?.market)failures++;
          renderMonitor(target,row);
        }
      } catch(error){
        failures+=batch.length;
        for(const target of batch)renderMonitor(target,{error:signalError(error)});
      }
    }
    status.textContent=document.querySelector('[data-market-ref]') ?
      (failures?'Some saved contracts could not refresh.':'Monitor refreshed '+date(Date.now())) : '';
    if(rerun){rerun=false;setTimeout(update,0);}
  },35_000);
  window.addEventListener('rulelock:watchlist',()=>{if(controls.disabled)rerun=true;else update();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
  update();
}
if(location.pathname==='/watchlist') monitor();
if(section?.dataset.view==='compare'||location.pathname==='/watchlist'){
  setInterval(()=>{
    for(const quote of document.querySelectorAll('[data-quote-expiry]'))
      if(Date.now()>=Number(quote.dataset.quoteExpiry))quote.textContent='—';
  },1000);
}

function marketDesk(){
  const feed=find('desk-feed'), near=find('desk-near'), home=find('home-live-rows');
  if(!home&&(!feed||location.pathname!=='/markets'))return;
  const filters=find('supported-filters');
  const lens=find('market-lens');
  const marketRows=find('market-rows');
  const explorerStatus=find('explorer-status');
  const useSupported=filters&&find('market-filters').hidden;
  let snapshot, recent, recentBusy=false, busy=false, limit=20;
  if(feed)find('desk-source-title').textContent=asset+' settlement feed';
  const rank=(a,b)=>a.boundary.nearest.distance-b.boundary.nearest.distance;
  const nearRows=()=>snapshot.rows.filter(row=>freshSource(row.boundary)).sort(rank);
  const quoteTime=()=>freshMarket(snapshot.checkedAt);
  const empty=message=>node('p',message);

  function renderHome(){
    const status=find('home-live-status');
    if(!snapshot){home.replaceChildren();status.textContent='Live markets unavailable. They refresh while this page is open.';return;}
    const latest=snapshot.source?.latest;
    status.textContent='Jupiter checked '+date(snapshot.checkedAt)+(quoteTime()?' · Current buy prices':' · Stale buy prices hidden')+' · Refreshes every 20 seconds while visible';
    const active=snapshot.rows.filter(({market})=>market.cutoff>Date.now()&&market.yes!==null&&market.no!==null);
    const nearest=active.filter(row=>freshSource(row.boundary)).sort(rank);
    const shown=[...nearest,...active].filter((row,index,rows)=>rows.indexOf(row)===index).slice(0,4);
    home.replaceChildren(...shown.map(({market,boundary})=>{
      const card=node('article');
      const heading=node('h3');heading.append(link(title(market),marketPath(market)));
      const quotes=node('div',undefined,'home-quotes');
      for(const [side,value] of [['YES',market.yes],['NO',market.no]]){
        const price=node('span',side+' '+(quoteTime()?quote(value):'—'));
        price.dataset.liveQuote=side;price.dataset.expires=String(Math.min(snapshot.checkedAt+30_000,market.cutoff));
        quotes.append(price);
      }
      card.append(heading,quotes,node('p',condition(market.model)),node('p','Cutoff '+date(market.cutoff)),
        node('p',latest?'Binance '+money(latest.close)+' · '+date(latest.closeTime)+(freshSource(boundary)?' · Fresh':' · Stale'):'Binance observation unavailable'),
        node('p',freshSource(boundary)?money(boundary.nearest.distance)+' USDT to nearest boundary':'Boundary distance unavailable'),watchControl(market,title(market)));
      return card;
    }));
    if(!shown.length)home.append(empty('No open supported contracts with both buy prices returned.'));
  }

  function renderSupported(){
    if(!snapshot)return;
    const mode=lens.value;
    const now=Date.now();
    if(mode==='recent'&&!recent){loadRecent();return;}
    const selected=mode==='recent'?recent.settled.map(market=>({market})):
      snapshot.rows.filter(({market,boundary})=>market.cutoff>now && (
        mode==='all'||mode===market.model.type||
        mode==='soon'&&market.cutoff-now<=86_400_000||
        mode==='near'&&freshSource(boundary)&&boundary.nearest.distance<=Number(boundary.close)*.01));
    if(mode==='near')selected.sort(rank);
    else if(mode!=='recent')selected.sort((a,b)=>a.market.cutoff-b.market.cutoff);
    marketRows.replaceChildren(...selected.slice(0,limit).map(({market,boundary})=>{
      const row=node('tr');
      const heading=node('td');
      heading.append(link(title(market),marketPath(market)),node('small',condition(market.model)),
        node('small',freshSource(boundary)?money(boundary.nearest.distance)+' USDT to boundary':'Evaluator supported','supported-tag'),watchControl(market,title(market)));
      row.append(heading);
      const cells=[[mode==='recent'?'Jupiter: '+market.result.toUpperCase():quoteTime()?quote(market.yes)+' / '+quote(market.no):'—','YES / NO'],
        [date(market.cutoff),'Expiry'],[market.volume===null?'—':new Intl.NumberFormat('en-US',{notation:'compact'}).format(market.volume),'Provider volume']];
      for(const [value,label] of cells){const cell=node('td',value);cell.dataset.label=label;row.append(cell);}
      return row;
    }));
    explorerStatus.textContent=selected.length+(mode==='recent'?' resolved '+asset+' contracts':' matching contracts in the first 60 '+asset+' events')+' · Jupiter checked '+date(mode==='recent'?recent.checkedAt:snapshot.checkedAt)+
      (mode==='soon'?' · Within 24 hours':mode==='near'?' · Within 1% of a fresh observed close':'');
    find('next').hidden=selected.length<=limit;
  }
  async function loadRecent(){
    if(recentBusy)return;
    recentBusy=true;
    marketRows.replaceChildren();find('next').hidden=true;
    explorerStatus.textContent='Checking closed '+asset+' markets…';
    try{recent=await read('recent');if(lens.value==='recent')renderSupported();}
    catch(error){if(lens.value==='recent')explorerStatus.textContent=signalError(error);}
    finally{recentBusy=false;}
  }
  if(useSupported){
    filters.hidden=false;
    const desired=new URLSearchParams(location.search).get('filter');
    if([...lens.options].some(o=>o.value===desired))lens.value=desired;
    lens.addEventListener('change',()=>{
      limit=20;
      history.replaceState(null,'','/markets?asset='+asset+'&filter='+lens.value);
      renderSupported();
    });
    find('next').textContent='Show more';
    find('next').addEventListener('click',()=>{limit+=20;renderSupported();});
  }
  async function refresh(){
    if(document.hidden||busy)return;
    busy=true;
    try{
      snapshot=await read('radar');
      if(home){restoreListingFocus(home,renderHome);return;}
      const latest=snapshot.source?.latest;
      feed.replaceChildren();
      if(latest)feed.append(node('strong',money(latest.close),'desk-price'),
        node('span',date(latest.closeTime)+(Date.now()-latest.closeTime>120_000?' · Stale close':' · Completed 1m close')));
      else feed.append(empty('Binance observation unavailable.'));
      settlementChart(find('desk-mini-chart'),{candles:snapshot.source?.candles,compact:true,live:true,asset,checkedAt:snapshot.source?.checkedAt});
      near.replaceChildren(...nearRows().slice(0,3).map(({market,boundary})=>{
        const item=node('div',undefined,'desk-result');
        item.append(link(title(market),marketPath(market)),node('strong',money(boundary.nearest.distance)));
        return item;
      }));
      if(!near.children.length)near.append(empty('No fresh boundary distances.'));
      if(useSupported)restoreListingFocus(marketRows,renderSupported);
    }catch(error){
      snapshot=null;
      if(home)renderHome();
      else {
        feed.textContent=signalError(error);near.replaceChildren();find('desk-mini-chart').replaceChildren();
        if(useSupported){marketRows.replaceChildren();explorerStatus.textContent=signalError(error);}
      }
    }finally{busy=false;}
  }
  refresh();
  setInterval(refresh,20_000);
  if(home)setInterval(()=>{
    for(const price of home.querySelectorAll('[data-live-quote]')){
      if(Date.now()>=Number(price.dataset.expires))price.textContent=price.dataset.liveQuote+' —';
    }
  },1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
}
marketDesk();
