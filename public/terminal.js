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
const when = value => value ? new Intl.DateTimeFormat('en-US', {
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
  if (!result.ok) throw new Error(data.error);
  return data;
}
const watchKey = 'rulelock.watchlist.v1';
function watchItems() {
  try {
    const saved=JSON.parse(localStorage.getItem(watchKey) || '[]');
    return Array.isArray(saved) ? saved.filter(item => item &&
      /^(?:POLY|KALSHI|BISON)-[A-Za-z0-9-]{1,110}$/.test(item.eventId) &&
      /^(?:POLY|KALSHI|BISON)-[A-Za-z0-9-]{1,110}$/.test(item.marketId) &&
      typeof item.eventTitle==='string' && typeof item.title==='string').slice(0,50) : [];
  } catch { return []; }
}
function saveWatch(items) {
  try { localStorage.setItem(watchKey,JSON.stringify(items)); return true; }
  catch { return false; }
}
function showWatchlist() {
  $('watchlist').hidden=false;
  const list=$('watch-items');
  function render() {
    list.replaceChildren();
    const items=watchItems().sort((a,b)=>(a.cutoff ?? Infinity)-(b.cutoff ?? Infinity));
    if (!items.length) {
      const empty=create('p','No saved contracts yet. ');
      empty.append(external('Browse Jupiter markets','/markets'));
      list.append(empty);
      return;
    }
    for (const m of items) {
      const card=create('article',undefined,'terminal-section watch-row');
      const label=create('div');
      label.append(external(m.displayTitle || contractTitle(m),pathFor(m)),
        create('p',when(m.cutoff)+(Number.isFinite(m.cutoff)&&m.cutoff<=Date.now()?' · Cutoff reached':'')+' · '+m.marketId));
      const feedback=create('p');
      feedback.setAttribute('role','status');
      card.append(label,actionButton('Remove',()=>{
        if(saveWatch(watchItems().filter(item=>item.marketId!==m.marketId))) render();
        else feedback.textContent='Unable to update browser storage.';
      }),feedback);
      list.append(card);
    }
  }
  window.addEventListener('storage',event=>{if(event.key===watchKey)render();});
  render();
}
function showExplorer() {
  $('explorer').hidden = false;
  const form = $('market-filters');
  const query = new URLSearchParams(location.search);
  for (const name of ['q','category','status']) form.elements[name].value = query.get(name) || '';
  form.elements.supported.checked = query.get('supported') === '1';
  let start = Math.max(0, Math.min(200, Number(query.get('start')) || 0));
  let running;
  let quoteExpiry;
  async function load() {
    running?.abort();
    clearTimeout(quoteExpiry);
    const controller = new AbortController();
    running = controller;
    const filters = Object.fromEntries(new FormData(form));
    const route = new URLSearchParams({...filters, start: String(start)});
    if (filters.supported) route.set('supported','1');
    history.replaceState(null,'','/markets?' + route);
    $('market-rows').replaceChildren();
    $('previous').hidden = start === 0;
    $('next').hidden = true;
    $('explorer-status').textContent = 'Checking Jupiter…';
    try {
      const data = await request('list', {q: filters.q, category: filters.category, start: String(start), supported: filters.supported ? '1' : ''}, controller.signal);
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
          create('small',market.model ? 'Evaluator supported' : 'Rules only',market.model ? 'supported-tag' : undefined));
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
      if (running === controller) $('explorer-status').textContent = error.name === 'AbortError' ? 'Request took too long. Search to retry.' : error.message;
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
function showChart(container, points) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 600 210');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Jupiter YES forecast history, percentage scale');
  const shape = name => document.createElementNS(svg.namespaceURI,name);
  const readout = create('output', undefined, 'numeric chart-readout');
  const interval = create('select');
  interval.setAttribute('aria-label','Chart history range');
  for (const [value,label] of [['0','Available history'],['24','Last 24 hours'],['6','Last 6 hours']]) {
    const option = create('option',label); option.value = value; interval.append(option);
  }
  const scrub = create('input');
  scrub.type = 'range'; scrub.min = '0'; scrub.step = '1'; scrub.setAttribute('aria-label','Inspect forecast point');
  const controls = create('div',undefined,'chart-controls');
  controls.append(interval,scrub,readout);
  container.replaceChildren(svg,controls);
  function draw(reset) {
    const limit = Number(interval.value);
    const last = points.at(-1)[0];
    const selected = points.filter(p => !limit || p[0] >= last - limit * 3_600_000);
    if (reset) scrub.value = String(selected.length-1);
    scrub.max = String(selected.length-1);
    if (reset) scrub.value = scrub.max;
    const index = Number(scrub.value);
    const point = selected[index];
    const x = t => 40 + (t - selected[0][0]) / Math.max(1,last - selected[0][0]) * 548;
    const y = price => 187 - price * 1.66;
    const path = shape('path');
    path.setAttribute('class','forecast-line');
    path.setAttribute('d',selected.map(([t,p],i)=>(i?'L':'M') + x(t) + ' ' + y(p)).join(' '));
    svg.replaceChildren();
    for (const value of [0,25,50,75,100]) {
      const line = shape('path');
      line.setAttribute('d','M40 '+y(value)+'H588');
      line.setAttribute('class','forecast-grid');
      const label = shape('text');
      label.setAttribute('x','0'); label.setAttribute('y',String(y(value)+4)); label.textContent = String(value)+'%';
      svg.append(line,label);
    }
    const marker = shape('circle');
    marker.setAttribute('cx',String(x(point[0]))); marker.setAttribute('cy',String(y(point[1]))); marker.setAttribute('r','5');
    marker.setAttribute('class','forecast-dot');
    svg.append(path,marker);
    readout.textContent = point[1].toFixed(2) + '% · ' + when(point[0]);
    scrub.setAttribute('aria-valuetext',readout.textContent);
    scrub.disabled = selected.length < 2;
  }
  interval.addEventListener('change',() => draw(true));
  scrub.addEventListener('input',() => draw(false));
  draw(true);
}
function observedData(container, m) {
  const feedback = create('div', undefined, 'source-feedback');
  const refresh = actionButton('Check Binance evidence', async () => {
    refresh.disabled = true;
    feedback.textContent = 'Checking Binance…';
    try {
      const answer = await request('source', {event:m.eventId,market:m.marketId});
      feedback.replaceChildren();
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
    } catch(error) { feedback.textContent = error.message; }
    finally { refresh.disabled = false; }
  });
  feedback.setAttribute('role','status');
  container.append(refresh,feedback);
}
function simulator(m) {
  const box = section('Settlement scenario');
  box.append(create('p','Hypothetical calculation. Enter a closing price and choose which minute it belongs to.'));
  const form = create('form',undefined,'scenario-form');
  const priceLabel=create('label','Hypothetical close (USDT)');
  const price=create('input'); price.name='price'; price.inputMode='decimal'; price.required=true; price.maxLength=21;
  price.value=m.model.type==='threshold' ? m.model.strike : m.model.lower;
  priceLabel.append(price);
  const windowLabel=create('label','Observation minute');
  const window=create('select'); window.name='offset';
  for(const [value,label] of [['0','Contract’s decisive minute'],['-1','One minute earlier'],['1','One minute later']]){
    const option=create('option',label);option.value=value;window.append(option);
  }
  windowLabel.append(window);
  const run=create('button','Calculate scenario','button primary');
  const result=create('output',undefined,'scenario-result');
  result.setAttribute('role','status');
  form.append(priceLabel,windowLabel,run);
  form.addEventListener('submit',async event=>{
    event.preventDefault();run.disabled=true;result.textContent='Evaluating…';
    try {
      const answer=await request('simulate',{event:m.eventId,market:m.marketId,price:price.value.trim(),offset:window.value});
      result.textContent=answer.result ? 'Simulated payout: '+answer.result.toUpperCase() :
        answer.state==='missing' ? 'This observation is outside the decisive minute. No outcome can be calculated from it.' :
        'Enter a non-negative decimal with up to eight decimal places.';
    } catch(error) { result.textContent=error.message; }
    finally { run.disabled=false; }
  });
  box.append(form,result);
  return box;
}
async function showMarket(event, market) {
  $('workspace').hidden = false;
  $('workspace-status').textContent = 'Checking the market…';
  try {
    const data = await request('market', {event, market});
    const m = data.market;
    const root = $('market-detail');
    $('workspace-status').textContent = 'Jupiter checked ' + utc(data.checkedAt);
    document.title = contractTitle(m) + ' | RuleLock';
    const heading = create('div',undefined,'terminal-lead');
    heading.append(create('h1',contractTitle(m)),create('p', [m.provider,m.marketId].filter(Boolean).join(' / ')));
    const saveStatus=create('p',undefined,'watch-status');
    saveStatus.setAttribute('role','status');
    const saved=()=>watchItems().some(item=>item.marketId===m.marketId);
    const save=actionButton(saved()?'Remove from watchlist':'Save to watchlist',()=>{
      const items=watchItems();
      const wasSaved=saved();
      if(!wasSaved && items.length>=50) { saveStatus.textContent='Watchlist holds up to 50 markets.';return; }
      const next=wasSaved?items.filter(item=>item.marketId!==m.marketId):
        [...items,{eventId:m.eventId,marketId:m.marketId,eventTitle:m.eventTitle,title:m.title,displayTitle:contractTitle(m),cutoff:m.cutoff}];
      if(!saveWatch(next)) { saveStatus.textContent='Browser storage is unavailable.';return; }
      save.textContent=wasSaved?'Save to watchlist':'Remove from watchlist';
      saveStatus.textContent=wasSaved?'Removed from this browser’s watchlist.':'Saved in this browser.';
    });
    const watchControls=create('div',undefined,'watch-controls');
    watchControls.append(save,external('View watchlist','/watchlist'),saveStatus);
    heading.append(watchControls);
    const grid = create('div',undefined,'workspace-grid');
    const chart = section('YES forecast');
    chart.classList.add('contract-forecast');
    const chartData = create('div',undefined,'forecast-chart');
    const chartStatus = create('p','Jupiter’s historical forecast series for this contract.');
    chartStatus.setAttribute('role','status');
    const load = actionButton('Load forecast history',async () => {
      load.disabled=true;
      chartStatus.textContent='Loading Jupiter forecast…';
      try {
        const answer=await request('chart',{event,market});
        if (!answer.points.length) { chartStatus.textContent='Jupiter returned no forecast points for this contract.'; return; }
        showChart(chartData,answer.points);
        chartStatus.textContent=answer.points.length+' observed points · Latest '+when(answer.points.at(-1)[0])+' · Jupiter checked '+utc(answer.checkedAt);
      } catch(error) { chartStatus.textContent=error.message; }
      finally { load.disabled=false; }
    });
    chart.append(chartStatus,chartData,load);
    const payout = section('Payout and continuation');
    payout.classList.add('contract-payout');
    const meta = create('dl',undefined,'facts terminal-facts');
    const quotes = fact('Buy YES / NO','—');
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
    const refresh=actionButton('Refresh market check',()=>location.reload());
    payout.append(continuation,hint,refresh);
    function tick() {
      const remaining = m.cutoff ? Math.max(0,Math.ceil((m.cutoff-Date.now())/1000)) : null;
      const open = marketStatus(m)==='open';
      const fresh = isFresh(data.checkedAt);
      state.lastChild.textContent=marketStatus(m);
      closes.lastChild.textContent = remaining === null ? 'Unavailable' : remaining === 0 ? 'Cutoff reached' :
        Math.floor(remaining/86400)+'d '+Math.floor(remaining/3600)%24+'h '+Math.floor(remaining/60)%60+'m '+remaining%60+'s';
      quotes.lastChild.textContent = open && fresh ? cents(m.yes)+' / '+cents(m.no) : 'Unavailable or stale';
      continuation.hidden = !(open && fresh && m.cutoff && (m.yes !== null || m.no !== null) && m.eventId.startsWith('POLY-'));
      hint.hidden=continuation.hidden;
      const statusText='Jupiter checked '+utc(data.checkedAt)+(fresh ? '' : ' · Stale snapshot');
      if($('workspace-status').textContent!==statusText) $('workspace-status').textContent=statusText;
    }
    tick();
    window.setInterval(tick,1000);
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
    if(m.resultAccount) rules.append(external('Solana result account','https://explorer.solana.com/address/'+m.resultAccount));
    const evidencePanel=section('Settlement evidence');
    if(m.model) observedData(evidencePanel,m);
    else evidencePanel.append(create('p','Independent source observations are unavailable for this rule.'));
    grid.append(payout,chart);
    root.append(heading,grid,rules,evidencePanel);
    if (m.model) root.append(simulator(m));
  } catch (error) { $('workspace-status').textContent = error.message; }
}
const segments = location.pathname.split('/').filter(Boolean);
if (segments.length === 3) showMarket(segments[1], segments[2]);
else if (segments[0] === 'watchlist') showWatchlist();
else if (segments[0] === 'markets') showExplorer();

const activeNav=Array.from(document.querySelectorAll('nav a')).find(link=>link.pathname==='/'+segments[0]);
if(activeNav) activeNav.setAttribute('aria-current','page');
