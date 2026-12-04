const find = id => document.getElementById(id);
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
  const query=new URLSearchParams({view});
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
    el.append(node('span','Binance SOL/USDT · completed 1m close'),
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
      heading.append(link('Compare at this cutoff','/compare?cutoff='+market.cutoff+'&contract='+encodeURIComponent(ref(market))));
      const numbers=node('div',undefined,'intel-metrics');
      metric('Nearest boundary',boundary&&freshSource(boundary)?money(boundary.nearest.distance)+' USDT · '+boundary.position:'Unavailable or stale',numbers);
      metric('Decisive cutoff',date(market.cutoff),numbers);
      metric('Last observed movement',boundary?movement(boundary):'Source unavailable',numbers);
      row.append(heading,numbers);
      rows.append(row);
    }
    if(!matches.length)rows.append(node('p','No contracts match these filters.'));
    more.hidden=limit>=matches.length;
    status.textContent=matches.length+' matching contracts · Jupiter checked '+date(snapshot.checkedAt)+
      (snapshot.hasNext?' · First 60 SOL events':'')+(freshMarket(snapshot.checkedAt)?'':' · Jupiter snapshot stale');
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

function sharedChart(target, rows, candles, input) {
  target.replaceChildren();
  if (!candles.length) {
    target.append(node('p','No completed Binance observations available for the chart.'));
    return;
  }
  const colors=['#c9f984','#87ceff','#f8bf80','#e6acff','#f39bb5','#94ede4','#e9ee96','#bfb0ff'];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 720 246');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Observed Binance minute closes with settlement boundaries and hypothetical level');
  const mark=(tag,attributes,content)=>{
    const element=document.createElementNS(svg.namespaceURI,tag);
    for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
    if(content)element.textContent=content;
    svg.append(element);
    return element;
  };
  const ranges=rows.map(({market:{model}})=>model.type==='bracket'?[+model.lower,+model.upper]:[+model.strike]);
  const bounds=[...ranges.flat(),...candles.map(c=>+c.close),...(input?[+input]:[])];
  const low=Math.min(...bounds), high=Math.max(...bounds), padding=Math.max((high-low)*.1,.05);
  const y=value=>218-(value-low+padding)/(high-low+2*padding)*200;
  const start=candles[0].openTime, end=candles.at(-1).openTime;
  const x=index=>24+600*(candles[index].openTime-start)/Math.max(1,end-start);
  const line=(y1,y2,color,dash)=>mark('line',{x1:24,x2:624,y1,y2,stroke:color,...(dash?{'stroke-dasharray':dash}:{})});
  for(let i=0;i<5;i++) {
    const value=low-padding+(high-low+2*padding)*i/4;
    line(y(value),y(value),'#2a3649');
    mark('text',{x:633,y:y(value)+4,fill:'#b9cada','font-size':12},money(value));
  }
  ranges.forEach(([lower,upper],index)=>{
    const color=colors[index];
    if(upper!==undefined)mark('rect',{x:24,y:y(upper),width:600,height:y(lower)-y(upper),fill:color,opacity:.11});
    line(y(lower),y(lower),color,'3 4');
    if(upper!==undefined)line(y(upper),y(upper),color,'3 4');
  });
  if(input)line(y(+input),y(+input),'#f9faff','10 5');
  const observedPath=candles.map((c,i)=>{
    const command=i>0&&c.openTime-candles[i-1].openTime===60_000?'L':'M';
    return command+x(i)+','+y(+c.close);
  }).join(' ');
  mark('path',{d:observedPath,fill:'none',stroke:'#eff6ff','stroke-width':2.5});
  const guide=mark('line',{y1:18,y2:218,stroke:'#b9cada','stroke-dasharray':'4 4'});
  const dot=mark('circle',{r:4,fill:'#eff6ff'});
  const label=node('label','Explore observed closes');
  const slider=node('input');
  slider.type='range';slider.min='0';slider.max=String(candles.length-1);
  slider.value=String(candles.length-1);
  label.append(slider);
  const readout=node('output');
  function inspect(index){
    const candle=candles[index];
    slider.value=String(index);
    const shown=money(candle.close)+' · '+date(candle.closeTime);
    slider.setAttribute('aria-valuetext',shown);
    readout.value=shown;
    for(const attr of ['x1','x2'])guide.setAttribute(attr,x(index));
    dot.setAttribute('cx',x(index));
    dot.setAttribute('cy',y(+candle.close));
  }
  slider.addEventListener('input',()=>inspect(+slider.value));
  svg.addEventListener('pointermove',event=>{
    const rect=svg.getBoundingClientRect();
    const fraction=((event.clientX-rect.left)*720/rect.width-24)/600;
    const targetTime=start+fraction*(end-start);
    const index=candles.reduce((nearest,c,i)=>Math.abs(c.openTime-targetTime)<Math.abs(candles[nearest].openTime-targetTime)?i:nearest,0);
    inspect(index);
  });
  inspect(candles.length-1);
  const key=node('ul',undefined,'compare-key');
  rows.forEach(({market},i)=>{
    const item=node('li',condition(market.model));
    item.style.setProperty('--series',colors[i]);key.append(item);
  });
  key.append(node('li','Observed closes'));
  if(input)key.append(node('li','Hypothetical level'));
  const period=node('p',date(candles[0].closeTime)+' to '+date(candles.at(-1).closeTime),'chart-period');
  target.append(node('h2','Shared settlement-source chart'),period,svg,key,label,readout);
}

function comparison(){
  const cutoff=find('compare-cutoff'), selectors=find('compare-contracts'), form=find('compare-scenario');
  const price=find('compare-price'), results=find('compare-results'), chart=find('compare-chart'), status=find('intel-status');
  const query=new URLSearchParams(location.search);
  let groups=new Map(), loaded=false, requestId=0, applied='';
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
  const selected=()=>Array.from(selectors.querySelectorAll('input:checked'),input=>input.value);
  async function calculate(){
    const request=++requestId;
    const refs=selected();
    find('compare-selection-count').textContent='Choose contracts · '+refs.length+' selected';
    if(refs.length<2||refs.length>8){
      chart.replaceChildren();results.replaceChildren();
      status.textContent='Choose two to eight contracts with this cutoff.';
      return;
    }
    status.textContent='Checking selected contracts…';
    try {
      const data=await read('comparison',{ref:refs,price:applied});
      if(request!==requestId)return;
      observe(data.source);
      sharedChart(chart,data.rows,data.source?.candles??[],applied);
      results.replaceChildren();
      for(const {market,scenario} of data.rows){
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
        metric('Hypothetical outcome',scenario?scenario.toUpperCase():'Enter a scenario',numbers);
        row.append(heading,numbers);results.append(row);
      }
      status.textContent=data.rows.length+' compatible contracts · Jupiter checked '+date(data.checkedAt);
    } catch(error) {
      if(request!==requestId)return;
      chart.replaceChildren();results.replaceChildren();observe(null);
      status.textContent=signalError(error);
    }
  }
  cutoff.addEventListener('change',()=>{options();calculate();});
  selectors.addEventListener('change',calculate);
  form.addEventListener('submit',event=>{event.preventDefault();applied=price.value.trim();calculate();});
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
      if(!price.value&&!applied&&snapshot.source?.latest)price.value=snapshot.source.latest.close;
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
  metric(passed?'Last pre-cutoff close':'Settlement-source close',boundary?money(boundary.close)+' · '+date(boundary.at)+(passed?'':freshSource(boundary)?' · Fresh':' · Stale'):'Unavailable',numbers);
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
    status.textContent=failures?'Some saved contracts could not refresh.':'Monitor refreshed '+date(Date.now());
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
