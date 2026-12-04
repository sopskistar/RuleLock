import {evaluateClose} from './payout-math.js';
import {watchItems, watchKey, watchControl} from './watchlist.js';

const $ = id => document.getElementById(id);
const create = (name, text, className) => {
  const node = document.createElement(name);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function contractTitle(m) {
  if (m.eventTitle.includes('___') && m.title) {
    const strike = m.model?.type === 'threshold' ? '$'+m.model.strike :
      m.model?.type === 'bracket' ? '$'+m.model.lower+'–$'+m.model.upper : m.title;
    return m.eventTitle.replace('___',strike);
  }
  return [m.eventTitle,m.title].filter(Boolean).filter((value,index,items)=>items.indexOf(value)===index).join(' / ');
}
const pathFor = m => '/markets/' + m.eventId + '/' + m.marketId;
const when = value => Number.isFinite(value) && value > 0 ? new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York',
}).format(value) + ' ET' : 'Unavailable';
const cents = value => value === null ? '—' : new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(value) + '¢';
const amount = value => value === null ? '—' : new Intl.NumberFormat('en-US', {notation: 'compact', maximumFractionDigits: 1}).format(value);
const utc = value => new Date(value).toISOString().slice(11, 19) + ' UTC';
const marketStatus = m => m.status === 'open' && m.cutoff && m.cutoff <= Date.now() ? 'expired' : m.status || 'unknown';
const isFresh = checkedAt => Date.now() - checkedAt < 30_000;
async function request(view, fields, signal) {
  const p = new URLSearchParams({view, ...fields});
  const result = await fetch('/api/terminal?' + p, {signal: AbortSignal.any([AbortSignal.timeout(11000), ...(signal ? [signal] : [])]), cache: 'no-store'});
  const data = await result.json();
  if (!result.ok) throw Object.assign(new Error(data.error),{status:result.status});
  return data;
}
function showWatchlist() {
  $('watchlist').hidden=false;
  const list=$('watch-items');
  function render() {
    list.replaceChildren();
    const deadlineScore=item=>Number.isFinite(item.cutoff)&&item.cutoff>Date.now()?item.cutoff:Infinity;
    const items=watchItems().sort((a,b)=>deadlineScore(a)-deadlineScore(b));
    $('watch-refresh').hidden=!items.length;
    if (!items.length) {
      $('watch-status').textContent='';
      const empty=section('No saved markets yet');
      empty.append(create('p','Choose Save to watchlist on any listing or contract page. Saved markets show their cutoffs and available settlement updates.'));
      const browse=external('Browse live markets','/markets');
      browse.className='button primary';
      empty.append(browse);
      list.append(empty);
      return;
    }
    for (const m of items) {
      const card=create('article',undefined,'terminal-section watch-row');
      const label=create('div');
      label.append(external(m.displayTitle || contractTitle(m),pathFor(m)),
        create('p',when(m.cutoff)+(Number.isFinite(m.cutoff)&&m.cutoff<=Date.now()?' · Cutoff reached':'')+' · '+m.marketId));
      if(Number.isFinite(m.cutoff)){
        const time=create('p',undefined,'watch-window');
        time.dataset.cutoff=String(m.cutoff);
        label.append(time);
      }
      const monitor=create('div',undefined,'monitor-data');
      monitor.dataset.marketRef=m.eventId+'/'+m.marketId;
      const toggle=watchControl(m,m.displayTitle||contractTitle(m));
      toggle.addEventListener('click',()=>{
        if(!watchItems().some(item=>pathFor(item)===pathFor(m))){
          render();
          list.querySelector('.watch-toggle, .button')?.focus();
        }
      });
      card.append(label,toggle,monitor);
      list.append(card);
    }
    updateDeadlines();
    window.dispatchEvent(new Event('rulelock:watchlist'));
  }
  function updateDeadlines(){
    if(document.hidden)return;
    for(const time of list.querySelectorAll('[data-cutoff]')){
      const minutes=Math.ceil((Number(time.dataset.cutoff)-Date.now())/60000);
      const soon=minutes>0&&minutes<=60;
      time.dataset.soon=String(soon);
      time.textContent=minutes<=0?'Cutoff passed · open market to check resolution':
        minutes<60?'Cutoff in '+minutes+' min':'Cutoff in '+Math.floor(minutes/60)+'h '+minutes%60+'m';
    }
  }
  window.setInterval(updateDeadlines,15000);
  document.addEventListener('visibilitychange',updateDeadlines);
  window.addEventListener('storage',event=>{if(event.key===watchKey)render();});
  render();
}
function showExplorer() {
  $('explorer').hidden = false;
  const form = $('market-filters');
  const query = new URLSearchParams(location.search);
  if(query.get('scope')!=='all' && !['q','category','status','start'].some(name=>query.has(name))){form.hidden=true;return;}
  $('supported-return').hidden=false;
  for (const name of ['q','category','status']) form.elements[name].value = query.get(name) || '';
  form.elements.supported.checked = query.get('supported') === '1' || query.size===0;
  let start = Math.max(0, Math.min(200, Number(query.get('start')) || 0));
  let running;
  let quoteExpiry;
  async function load() {
    running?.abort();
    clearTimeout(quoteExpiry);
    const controller = new AbortController();
    running = controller;
    const filters = Object.fromEntries(new FormData(form));
    const picker=$('settlement-asset');
    const desiredAsset=query.get('asset');
    const asset=[...picker.options].some(option=>option.value===desiredAsset)?desiredAsset:picker.value;
    const route = new URLSearchParams({...filters, asset, start: String(start)});
    if (filters.supported) route.set('supported','1');
    route.set('scope','all');
    history.replaceState(null,'','/markets?' + route);
    $('market-rows').replaceChildren();
    $('previous').hidden = start === 0;
    $('next').hidden = true;
    $('explorer-status').textContent = 'Checking Jupiter…';
    $('market-rows').setAttribute('aria-busy','true');
    try {
      const data = await request('list', {q: filters.q, category: filters.category, asset, start: String(start), supported: filters.supported ? '1' : ''}, controller.signal);
      const matches = data.markets.filter(m => (!filters.status || marketStatus(m) === filters.status) &&
        (!filters.supported || m.model));
      for (const market of matches) {
        const row = create('tr');
        row.setAttribute('role','row');
        const title = create('td');
        title.setAttribute('role','cell');
        const link = create('a', contractTitle(market));
        link.href = pathFor(market);
        title.append(link, create('small', [market.category, marketStatus(market)].join(' / ')),
          create('small',market.model ? 'Evaluator supported' : 'Rules only',market.model ? 'supported-tag' : undefined),
          watchControl(market,contractTitle(market)));
        const current = isFresh(data.checkedAt) && marketStatus(market) === 'open';
        const metrics = [
          [current ? cents(market.yes) + ' / ' + cents(market.no) : '—','YES / NO','numeric market-quote'],
          [when(market.cutoff),'Expiry',''],
          [amount(market.volume),'Provider volume','numeric'],
        ];
        row.append(title,...metrics.map(([value,label,className])=>{
          const cell=create('td',value,className);cell.dataset.label=label;cell.setAttribute('role','cell');return cell;
        }));
        $('market-rows').append(row);
      }
      function updateFreshness() {
        const fresh=isFresh(data.checkedAt);
        const text=matches.length ? matches.length+' contracts on this page' : 'No contracts match on this page';
        $('explorer-status').textContent=text+' · Jupiter checked '+utc(data.checkedAt)+(fresh?'':' · Stale snapshot. Search to refresh.');
        if(!fresh) for(const quote of $('market-rows').querySelectorAll('.market-quote')) quote.textContent='—';
      }
      updateFreshness();
      quoteExpiry=setTimeout(updateFreshness,Math.max(0,data.checkedAt+30_000-Date.now()+25));
      $('next').hidden = !data.hasNext || start >= 200;
    } catch (error) {
      if (running === controller) $('explorer-status').textContent = ['AbortError','TimeoutError'].includes(error.name) ?
        'Request took too long. Search to retry.' : error.message;
    } finally {
      if(running===controller) $('market-rows').removeAttribute('aria-busy');
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); start = 0; load(); });
  $('next').addEventListener('click', () => { start += 10; load(); });
  $('previous').addEventListener('click', () => { start = Math.max(0, start - 10); load(); });
  load();
}
function external(title, url) {
  const link = create('a', title);
  link.href = url;
  return link;
}
function section(title) {
  const box = create('section', undefined, 'terminal-section');
  box.append(create('h2', title));
  return box;
}
function fact(label, value) {
  const line = create('div');
  line.append(create('dt', label), create('dd', value));
  return line;
}
function actionButton(label, callback) {
  const button = create('button', label, 'button');
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}
const vector = (tag, attrs = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
  return node;
};
function showChart(container, points) {
  const svg = vector('svg',{viewBox:'0 0 640 260',role:'img','aria-label':'Jupiter YES forecast, percentage scale'});
  const readout = create('output',undefined,'numeric chart-readout');
  const interval = create('select');
  interval.setAttribute('aria-label','Chart history range');
  for (const [value,label] of [['0','All available'],['24','24 hours'],['6','6 hours']]) {
    const option=create('option',label);option.value=value;interval.append(option);
  }
  const scrub=create('input');
  scrub.type='range';scrub.min='0';scrub.step='1';scrub.setAttribute('aria-label','Inspect forecast point');
  const controls=create('div',undefined,'chart-controls');
  controls.append(interval,scrub);
  const top=create('div',undefined,'chart-top');top.append(readout);
  container.replaceChildren(top,svg,controls);
  const cross=vector('path',{class:'forecast-cross'});
  const dot=vector('circle',{r:4,class:'forecast-dot'});
  const tooltip=vector('g',{'aria-hidden':'true'});
  const tag=vector('rect',{width:83,height:25,rx:4,class:'forecast-tag'});
  const tagValue=vector('text',{x:7,y:17,class:'forecast-tag-value'});
  tooltip.append(tag,tagValue);
  let selected, coords;
  const y=value=>224-value*1.98;
  function inspect(index) {
    const [time,value]=selected[index];
    const x=coords(time);
    cross.setAttribute('d','M'+x+' 26V224M48 '+y(value)+'H628');
    dot.setAttribute('cx',x);dot.setAttribute('cy',y(value));
    tooltip.setAttribute('transform','translate('+(x>535?x-88:x+7)+' '+Math.max(27,y(value)-30)+')');
    tagValue.textContent=value.toFixed(2)+'%';
    readout.textContent=value.toFixed(2)+'% · '+when(time);
    scrub.setAttribute('aria-valuetext',readout.textContent);
  }
  function draw() {
    const limit=Number(interval.value);
    const end=points.at(-1)[0];
    selected=points.filter(([time])=>!limit||time>=end-limit*3_600_000);
    const start=selected[0][0];
    coords=time=>48+(time-start)/Math.max(1,end-start)*580;
    svg.replaceChildren();
    for(const value of [0,25,50,75,100]){
      const label=vector('text',{x:3,y:y(value)+5});label.textContent=value+'%';
      svg.append(vector('path',{d:'M48 '+y(value)+'H628',class:'forecast-grid'}),label);
    }
    const timeFormat=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
    for(const [time,x,anchor] of [[start,48,'start'],[end,628,'end']]){
      if(time===end&&time===start&&anchor==='start')continue;
      const label=vector('text',{x,y:251,'text-anchor':anchor});label.textContent=timeFormat.format(time);
      svg.append(label);
    }
    const series=selected.map(([t,p],i)=>(i?'L':'M')+coords(t)+' '+y(p)).join(' ');
    const area=series+' L'+coords(end)+' 224 L48 224 Z';
    svg.append(vector('path',{d:area,class:'forecast-area'}),vector('path',{d:series,class:'forecast-line'}),cross,dot,tooltip);
    scrub.max=String(selected.length-1);scrub.value=scrub.max;scrub.disabled=selected.length<2;
    inspect(Number(scrub.value));
  }
  function pointer(event) {
    const rect=svg.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width*640;
    let lo=0,hi=selected.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(coords(selected[mid][0])<x)lo=mid+1;else hi=mid;}
    if(lo>0&&Math.abs(coords(selected[lo-1][0])-x)<Math.abs(coords(selected[lo][0])-x))lo--;
    scrub.value=String(lo);inspect(lo);
  }
  interval.addEventListener('change',draw);
  scrub.addEventListener('input',()=>inspect(Number(scrub.value)));
  svg.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')pointer(event);});
  svg.addEventListener('pointerdown',pointer);
  draw();
}
function observedData(container, m, onObservation, onUnavailable) {
  const feedback = create('div', undefined, 'source-feedback');
  let settled=m.cutoff<=Date.now();
  const refresh = actionButton('Check Binance evidence', async () => {
    if(refresh.disabled)return;
    refresh.disabled = true;
    feedback.textContent = 'Checking Binance…';
    try {
      const answer = await request('source', {event:m.eventId,market:m.marketId});
      feedback.replaceChildren();
      settled=answer.settled;
      onObservation(answer);
      if (answer.candle) {
        feedback.append(create('p',(answer.settled ? 'Decisive close: ' : 'Latest completed 1m close: ') +
          answer.candle.close + ' USDT · ' + new Date(answer.candle.closeTime).toISOString()),
          create('p','Binance checked ' + utc(answer.checkedAt) + (!answer.settled && Date.now()-answer.candle.closeTime > 120_000 ? ' · Delayed observation' : '')));
      } else feedback.append(create('p','No qualifying candle returned.'));
      if (answer.independent) {
        feedback.append(create('p',answer.independent.result ? 'RuleLock calculation: ' + answer.independent.result.toUpperCase() +
          (answer.independent.state === 'mismatch' ? ' · Disagrees with Jupiter' : '') : 'RuleLock calculation unavailable.'));
      }
      feedback.append(external('Original Binance observations',answer.source));
    } catch(error) { feedback.textContent = error.message; onUnavailable(); }
    finally { refresh.disabled = false; }
  });
  feedback.setAttribute('role','status');
  container.append(refresh,feedback);
  refresh.click();
  if(!settled) setInterval(()=>{if(!settled&&!document.hidden)refresh.click();},15_000);
}
function simulator(m) {
  const box = section('Settlement scenario');
  box.classList.add('settlement-lab');
  box.id='settlement-scenario';
  const instructions=create('p','Enter a hypothetical '+m.model.asset+'/USDT close to see which side would pay.');
  const sources=create('div',undefined,'settlement-sources');
  const sourceTime=create('p','Decisive minute ends '+when(m.cutoff));
  const observed=create('p','Binance observation not loaded.');
  sources.append(sourceTime,observed);
  if(m.result) sources.append(create('p','Jupiter-reported outcome: '+m.result.toUpperCase()));
  const map=vector('svg',{viewBox:'0 0 600 108',role:'img','aria-label':'Settlement price boundaries'});
  const legend=create('p',undefined,'settlement-legend');
  box.append(sources,map,legend);
  const form = create('form',undefined,'scenario-form');
  const priceLabel=create('label','Hypothetical close (USDT)');
  const price=create('input'); price.name='price'; price.inputMode='decimal'; price.autocomplete='off'; price.maxLength=21;
  price.value=m.model.type==='threshold' ? m.model.strike : m.model.lower;
  priceLabel.append(price);
  const boundaries=m.model.type==='threshold'?[m.model.strike]:[m.model.lower,m.model.upper];
  let observation=null;
  const windowLabel=create('label','Observation minute');
  const window=create('select'); window.name='offset';
  for(const [value,label] of [['0','Contract’s decisive minute'],['-1','One minute earlier'],['1','One minute later']]){
    const option=create('option',label);option.value=value;window.append(option);
  }
  windowLabel.append(window);
  const run=create('button','Apply scenario','button primary');
  const result=create('output','Enter a close and apply the scenario.','scenario-result');
  result.id='scenario-result';
  price.setAttribute('aria-describedby',result.id);
  result.setAttribute('role','status');
  form.append(priceLabel,windowLabel,run);
  const presets=create('div',undefined,'scenario-presets');
  for(const boundary of boundaries) {
    presets.append(actionButton('Test $'+boundary,()=>{
      price.value=boundary;window.value='0';draw();form.requestSubmit();
    }));
  }
  function draw() {
    const bounds=boundaries.map(Number);
    const input=price.value.trim();
    const hypo=/^\d{1,12}(\.\d{1,8})?$/.test(input)?Number(input):null;
    const actual=observation?.candle ? Number(observation.candle.close):null;
    const values=[...bounds,hypo,actual].filter(Number.isFinite);
    const minimum=Math.min(...values), maximum=Math.max(...values);
    const padding=Math.max((maximum-minimum)*.15,Math.max(minimum,1)*.025);
    const left=Math.max(0,minimum-padding), right=maximum+padding;
    const x=value=>32+(value-left)/(right-left)*536;
    const bracket=bounds.length===2;
    const zoneStart=x(bounds[0]),zoneEnd=bracket?x(bounds[1]):568;
    map.replaceChildren(vector('path',{d:'M32 54H568',class:'settle-track'}),
      vector('rect',{x:zoneStart,y:37,width:zoneEnd-zoneStart,height:34,rx:3,class:'settle-yes-zone'}));
    for(const value of bounds)map.append(vector('path',{d:'M'+x(value)+' 28V82',class:'settle-boundary'}));
    if(Number.isFinite(actual))map.append(vector('circle',{cx:x(actual),cy:46,r:6,class:'settle-observed'}));
    if(Number.isFinite(hypo))map.append(vector('path',{d:'M'+x(hypo)+' 61v27',class:'settle-scenario-mark'}));
    const labels=(bracket?'YES from $'+boundaries[0]+' up to $'+boundaries[1]+' (exclusive)':'YES above $'+boundaries[0])+' · '+(hypo===null?'Hypothetical close unavailable':'Hypothetical close $'+input);
    legend.replaceChildren(
      create('span',bracket?'YES from $'+boundaries[0]+' to below $'+boundaries[1]:'YES above $'+boundaries[0],'legend-zone'),
      ...(actual===null?[]:[create('span','Observed '+observation.candle.close+' USDT','legend-observed')]),
      create('span',hypo===null?'Hypothetical close unavailable':'Hypothetical $'+input+(window.value==='0'?'':' · Outside decisive minute'),'legend-hypothetical')
    );
    map.setAttribute('aria-label',labels+(actual===null?'':' · Observed close '+observation.candle.close+' USDT'));
  }
  function changed() {
    price.removeAttribute('aria-invalid');
    if(result.dataset.outcome) result.textContent='Scenario changed. Apply to update the payout.';
    delete result.dataset.outcome;
    box.dispatchEvent(new CustomEvent('rulelock:scenario',{detail:null}));
    draw();
  }
  price.addEventListener('input',changed);
  window.addEventListener('change',changed);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const input=price.value.trim();
    const outcome=evaluateClose(m.model,input);
    delete result.dataset.outcome;
    price.setAttribute('aria-invalid',String(!outcome));
    if(!outcome){
      result.textContent='Enter a non-negative close with up to 12 whole digits and eight decimal places, such as '+boundaries[0]+'.';
      price.focus();
    }else if(window.value!=='0'){
      result.textContent='This observation is outside the decisive minute. No payout can be calculated.';
    }else{
      result.dataset.outcome=outcome;
      result.textContent='Simulated payout: '+outcome.toUpperCase()+' for a '+input+' USDT close in the decisive minute.';
    }
    box.dispatchEvent(new CustomEvent('rulelock:scenario',{detail:outcome&&window.value==='0'?Number(input):null}));
  });
  box.querySelector('h2').after(instructions,form,result,presets);
  draw();
  return {box,disable(reason) {
    for(const control of box.querySelectorAll('input,select,button'))control.disabled=true;
    delete result.dataset.outcome;
    result.textContent=reason;
    box.dispatchEvent(new CustomEvent('rulelock:scenario',{detail:null}));
  },updateObservation(value) {
    observation=value;
    observed.textContent=value.candle ? (value.settled?'Decisive close ':'Latest completed Binance close ')+
      value.candle.close+' USDT · '+when(value.candle.closeTime) : 'No qualifying Binance observation returned.';
    draw();
  }};
}
function liquidityPanel(m) {
  const box=create('details',undefined,'terminal-section liquidity');
  const summary=create('summary','Jupiter order book');
  const status=create('p','Jupiter bid levels in USD. Quantities use provider base units.');
  status.setAttribute('role','status');
  const results=create('div',undefined,'liquidity-columns');
  let expiration;
  let busy=false;
  async function load(){
    if(!box.open||busy)return;
    busy=true;refresh.disabled=true;
    clearTimeout(expiration);
    results.replaceChildren();
    status.textContent='Checking Jupiter bid levels…';
    try{
      const {checkedAt,yes,no}=await request('orderbook',{market:m.marketId});
      const remaining=Math.min(checkedAt+30_000,m.cutoff??Infinity)-Date.now();
      if(remaining<=0){status.textContent='These bid levels are no longer current.';return;}
      status.textContent='Jupiter checked '+utc(checkedAt)+' · USD / provider base units';
      for(const [side,levels] of [['YES',yes],['NO',no]]){
        const column=create('section');
        const table=create('table');
        const header=create('tr');
        for(const label of ['Bid','Quantity']){
          const cell=create('th',label);
          cell.scope='col';header.append(cell);
        }
        const head=create('thead');head.append(header);table.append(head);
        const body=create('tbody');
        for(const level of levels){
          const row=create('tr');
          row.append(create('td','$'+level.price),create('td',String(level.quantity)));
          body.append(row);
        }
        table.append(body);column.append(create('h3',side+' bids'),table);
        if(!levels.length)column.append(create('p','No bids returned.'));
        results.append(column);
      }
      expiration=setTimeout(()=>{
        results.replaceChildren();
        status.textContent='Bid snapshot expired. Refresh to view current levels.';
      },remaining);
    }catch(error){status.textContent=error.message;}
    finally{busy=false;refresh.disabled=false;}
  }
  const refresh=actionButton('Refresh bids',load);
  box.addEventListener('toggle',()=>{if(box.open)load();});
  box.append(summary,status,results,refresh);
  return box;
}
async function showMarket(event, market) {
  $('workspace').hidden = false;
  $('workspace-status').textContent = 'Checking the market…';
  try {
    const data = await request('market', {event, market});
    const m = data.market;
    let quotesSnapshot = data;
    let refreshState = '';
    let refreshBusy = false;
    const root = $('market-detail');
    root.classList.add('market-enter');
    $('workspace-status').textContent = 'Jupiter checked ' + utc(data.checkedAt);
    document.title = contractTitle(m) + ' | RuleLock';
    const heading = create('div',undefined,'terminal-lead');
    heading.append(create('h1',contractTitle(m)),create('p', [m.provider,m.marketId].filter(Boolean).join(' / ')));
    const watchControls=create('div',undefined,'watch-controls');
    watchControls.append(watchControl(m,contractTitle(m)),external('View watchlist','/watchlist'));
    heading.append(watchControls);
    const grid = create('div',undefined,'workspace-grid');
    const chart = section('YES forecast');
    chart.classList.add('contract-forecast');
    const chartData = create('div',undefined,'forecast-chart');
    const chartStatus = create('p','Jupiter’s historical forecast series for this contract.');
    chartStatus.setAttribute('role','status');
    let lastForecast;
    const load = actionButton('Load forecast history',async () => {
      if(load.disabled)return;
      load.disabled=true;
      chartStatus.textContent='Loading Jupiter forecast…';
      try {
        const answer=await request('chart',{event,market});
        if (!answer.points.length) { chartStatus.textContent='Jupiter returned no forecast points for this contract.'; return; }
        const signature=JSON.stringify(answer.points);
        if(signature!==lastForecast){showChart(chartData,answer.points);lastForecast=signature;}
        chartStatus.textContent=answer.points.length+' observed points · Latest '+when(answer.points.at(-1)[0])+' · Jupiter checked '+utc(answer.checkedAt)+(marketStatus(m)==='open'?' · Checks every minute while visible':' · Fixed history');
      } catch(error) { chartStatus.textContent=error.message; }
      finally { load.disabled=false; }
    });
    chart.append(chartStatus,chartData,load);
    const payout = section('Payout and continuation');
    payout.classList.add('contract-payout');
    const meta = create('dl',undefined,'facts terminal-facts');
    const quotes=fact('Buy prices','');
    const yesQuote=create('span',undefined,'quote-yes'),noQuote=create('span',undefined,'quote-no');
    const quoteValue=quotes.lastChild;quoteValue.classList.add('quote-pair');
    quoteValue.append(yesQuote,noQuote);
    const closes = fact('Time to trading cutoff','—');
    const state=fact('Status',marketStatus(m));
    meta.append(quotes, fact('Trading cutoff',when(m.cutoff)),closes,state);
    if(m.result) meta.append(fact('Jupiter-reported outcome',m.result.toUpperCase()));
    if (m.model) {
      const threshold = m.model.type === 'threshold';
      const yes = threshold ? 'Close > $'+m.model.strike : '$'+m.model.lower+' ≤ close < $'+m.model.upper;
      const no = threshold ? 'Close ≤ $'+m.model.strike : 'Close outside the bracket';
      meta.append(fact('YES pays',yes),fact('NO pays',no),fact('Settlement source',m.model.source));
    } else {
      meta.append(fact('YES / NO conditions','Read the published terms below. Independent evaluation is unavailable.'));
    }
    payout.append(meta);
    const contract = m.model?.type === 'threshold' ? '$'+m.model.strike : m.title;
    const continuation = external(contract ? 'Open Jupiter and select '+contract : 'Open Jupiter event',m.eventUrl);
    continuation.className='button primary'; continuation.target='_blank'; continuation.rel='noopener';
    const hint=create('p',m.model ? 'Expand More Markets if needed. No order is created here.' :
      'Compare the exact contract title in Jupiter. No order is created here.');
    async function refreshQuotes() {
      if(refreshBusy)return;
      refreshBusy=true;refresh.disabled=true;
      try {
        const next=await request('market',{event,market});
        const termsChanged=next.market.rules!==m.rules || next.market.secondary!==m.secondary ||
          next.market.cutoff!==m.cutoff || next.market.title!==m.title;
        if(termsChanged)scenario?.disable('The contract terms changed. Reload to run a scenario with the current terms.');
        if(termsChanged || next.market.status!==m.status || next.market.result!==m.result) {
          refreshState='Contract changed. Reload this page for the current terms.';
          quotesSnapshot={...data,checkedAt:0};
        } else {
          quotesSnapshot=next;refreshState='';
        }
      } catch(error) {
        refreshState=error.message;
        if(error.status===404){
          quotesSnapshot={...data,checkedAt:0};
          scenario?.disable('This contract is unavailable from Jupiter. Return to Markets to choose another.');
        }
      }
      finally { refreshBusy=false;refresh.disabled=false;tick(); }
    }
    const refresh=actionButton('Refresh market check',refreshQuotes);
    payout.append(continuation,hint,refresh);
    function tick() {
      const remaining = m.cutoff ? Math.max(0,Math.ceil((m.cutoff-Date.now())/1000)) : null;
      const open = marketStatus(m)==='open';
      const fresh = isFresh(quotesSnapshot.checkedAt);
      const latest=quotesSnapshot.market;
      state.lastChild.textContent=marketStatus(m);
      closes.classList.toggle('cutoff-soon',remaining!==null&&remaining>0&&remaining<=3600);
      closes.lastChild.textContent = remaining === null ? 'Unavailable' : remaining === 0 ? 'Cutoff reached' :
        Math.floor(remaining/86400)+'d '+Math.floor(remaining/3600)%24+'h '+Math.floor(remaining/60)%60+'m '+remaining%60+'s';
      yesQuote.textContent='YES '+(open&&fresh?cents(latest.yes):'—');
      noQuote.textContent='NO '+(open&&fresh?cents(latest.no):'—');
      continuation.hidden = !(open && fresh && m.cutoff && (latest.yes !== null || latest.no !== null) && m.eventId.startsWith('POLY-'));
      hint.hidden=continuation.hidden;
      const statusText=(quotesSnapshot.checkedAt ? 'Jupiter checked '+utc(quotesSnapshot.checkedAt) : 'Quote unavailable')+
        (fresh ? '' : ' · Stale snapshot')+(refreshState ? ' · '+refreshState : '');
      if($('workspace-status').textContent!==statusText) $('workspace-status').textContent=statusText;
    }
    tick();
    window.setInterval(tick,1000);
    if(marketStatus(m)==='open') window.setInterval(()=>{
      if(!document.hidden && marketStatus(m)==='open') refreshQuotes();
    },25_000);
    continuation.addEventListener('click',event=>{tick();if(continuation.hidden)event.preventDefault();});
    const rules=section('Original contract rules');
    rules.append(create('blockquote',m.rules || 'Jupiter did not return published rules.'));
    const match=m.rules.match(/https:\/\/[^\s<>()]+/);
    if(match) rules.append(external('Resolution reference from the rule',match[0].replace(/[.,;]+$/,'')));
    if(m.secondary) rules.append(create('h3','Additional conditions'),create('blockquote',m.secondary));
    else if(m.model) rules.append(create('p','The published rule gives no separate void or missing-data procedure.'));
    const recordLink = create('p');
    recordLink.append(external('Jupiter market record',m.primary));
    rules.append(recordLink);
    if(m.resultAccount) rules.append(external('Jupiter-reported Solana result account','https://explorer.solana.com/address/'+m.resultAccount));
    const scenario=m.model ? simulator(m) : null;
    const evidencePanel=section('Settlement evidence');
    const sourcePanel=create('div',undefined,'source-workspace');
    let applyHypothetical, hypothetical=null;
    scenario?.box.addEventListener('rulelock:scenario',event=>{
      hypothetical=event.detail;
      applyHypothetical?.(hypothetical);
    });
    if(scenario) observedData(evidencePanel,m,answer=>{
      scenario.updateObservation(answer);
      import('/settlement-chart.js').then(({settlementChart})=>{
        applyHypothetical=settlementChart(sourcePanel,{candles:answer.candles,markets:[m],cutoff:m.cutoff,checkedAt:answer.checkedAt,live:!answer.settled,interval:15});
        applyHypothetical(hypothetical);
      });
    },()=>{
      sourcePanel.chartResize?.abort();
      sourcePanel.textContent='Binance candles unavailable. Use Check Binance evidence to retry.';
    });
    else evidencePanel.append(create('p','Scenario simulation and independent source observations are unavailable for this rule. Read the published terms below.'));
    const chartStack=create('div',undefined,'market-chart-stack');
    if(scenario){
      sourcePanel.textContent='Checking Binance settlement candles…';
      chartStack.append(sourcePanel);
    }
    chartStack.append(chart);
    grid.append(payout,chartStack);
    const rail=create('aside',undefined,'contract-rail terminal-section');
    const marketNav=create('nav');marketNav.setAttribute('aria-label','Contracts in this event');
    rail.append(create('h2','Event contracts'),external('Search markets','/markets'));
    for(const item of data.related || []){
      const sibling=external(item.title||item.marketId,pathFor(item));
      if(item.marketId===m.marketId)sibling.setAttribute('aria-current','page');
      marketNav.append(sibling);
    }
    rail.append(marketNav);
    const layout=create('div',undefined,'terminal-layout');
    const content=create('div',undefined,'terminal-analysis');
    content.append(grid);
    if(scenario) {
      content.append(scenario.box);
      watchControls.append(external('Try a scenario','#settlement-scenario'));
      if(m.status==='open' && m.cutoff>Date.now()) watchControls.append(external('Compare this contract','/compare?asset='+m.model.asset+'&cutoff='+m.cutoff+'&contract='+encodeURIComponent(m.eventId+'/'+m.marketId)));
    }
    if(marketStatus(m)==='open') content.append(liquidityPanel(m));
    content.append(evidencePanel,rules);
    layout.append(rail,content);
    root.append(heading,layout);

    load.click();
    if(marketStatus(m)==='open')setInterval(()=>{if(!document.hidden&&marketStatus(m)==='open')load.click();},60_000);
  } catch (error) { $('workspace-status').textContent = error.message; }
}
const segments = location.pathname.split('/').filter(Boolean);
if (segments.length === 3) showMarket(segments[1], segments[2]);
else if (segments[0] === 'watchlist') showWatchlist();
else if (segments[0] === 'markets') showExplorer();

const activeNav=Array.from(document.querySelectorAll('nav a')).find(link=>link.pathname==='/'+segments[0]);
if(activeNav) activeNav.setAttribute('aria-current','page');
