const namespace='http://www.w3.org/2000/svg';
const shortTime=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
const fullTime=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
const format=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});
const colors=['var(--acid)','#93caff','#f5ad73','#dfadff','#fb9fb2','#91dbc9','#e5df78','#a8a6ff'];
function element(name,text,className){
  const result=document.createElement(name);
  if(text)result.textContent=text;
  if(className)result.className=className;
  return result;
}
function vector(tag,attributes,text){
  const result=document.createElementNS(namespace,tag);
  for(const [name,value] of Object.entries(attributes)) result.setAttribute(name,value);
  if(text)result.textContent=text;
  return result;
}
const boundaries=model=>model.type==='threshold'?[Number(model.strike)]:[Number(model.lower),Number(model.upper)];
const money=value=>'$'+format.format(value);

export function settlementChart(target, {candles, markets=[], compact=false, cutoff}) {
  target.chartResize?.abort();
  const previousRange=target.querySelector('select')?.value ?? '30';
  const previouslyFocused=target.contains(document.activeElement)?document.activeElement.tagName:'';
  target.classList.add('settlement-chart');
  target.replaceChildren();
  if(!candles?.length){
    target.append(element('p','No completed Binance candles available for this window.'));
    return ()=>{};
  }

  const header=element('div',null,'candle-heading');
  const name=element(compact?'p':'h2',compact?'SOL/USDT · 1m':'SOL/USDT settlement source');
  const select=element('select');
  select.setAttribute('aria-label','Settlement chart range');
  for(const range of [15,30,60,120]){
    if(range!==15&&range>candles.length+1)continue;
    const option=element('option',range<60?range+'m':range/60+'h');
    option.value=String(range);
    select.append(option);
  }
  select.value=Array.from(select.options).some(option=>option.value===previousRange)?previousRange:select.options[0].value;
  const time=element('time',fullTime.format(candles.at(-1).closeTime)+' ET');
  header.append(name,compact?time:select);
  const values=element('div',null,'ohlc');
  const output=element('output');
  values.append(output);
  const svg=vector('svg',{role:'img','aria-label':'Binance completed one-minute candlesticks and settlement boundaries'});
  const key=element('div',null,'candle-legend');
  markets.forEach(({model},i)=>{
    const legend=element('span',model.type==='threshold'?'Above '+money(model.strike):money(model.lower)+'–'+money(model.upper));
    legend.style.setProperty('--series',colors[i]);key.append(legend);
  });
  const scenarioKey=element('span','Hypothetical close','candle-hypothetical');
  scenarioKey.hidden=true;
  key.append(scenarioKey);
  const scrub=element('input');
  scrub.type='range';scrub.min='0';scrub.setAttribute('aria-label','Explore observed closes');
  target.append(header,values,svg);
  if(!compact)target.append(key,scrub);
  let hypothetical=null;
  let currentTime;
  let shown=[];
  let plotWidth=0, width=0, right=0;
  let cursor;

  function inspect(index){
    const candle=shown[index];
    if(!candle)return;
    currentTime=candle.openTime;
    scrub.value=String(index);
    const text=shortTime.format(candle.closeTime)+' ET · O '+candle.open+'  H '+candle.high+'  L '+candle.low+'  C '+candle.close;
    scrub.setAttribute('aria-valuetext',text);
    output.value=text;
    cursor?.setAttribute('x1',x(candle.openTime));
    cursor?.setAttribute('x2',x(candle.openTime));
  }
  const x=time=>10+(time-shown[0].openTime)/Math.max(60_000,shown.at(-1).openTime-shown[0].openTime+60_000)*plotWidth;
  function draw(){
    shown=candles.slice(-(compact?30:Number(select.value)));
    width=Math.max(245,svg.clientWidth||target.clientWidth||500);
    const height=compact?112:260;
    const top=14, bottom=height-29;
    right=width-61;plotWidth=right-10;
    const levels=markets.flatMap(({model})=>boundaries(model));
    const included=[...levels,...shown.flatMap(c=>[Number(c.low),Number(c.high)])];
    if(hypothetical!==null)included.push(hypothetical);
    const low=Math.min(...included),high=Math.max(...included),pad=Math.max(.02,(high-low)*.075);
    const y=price=>bottom-(price-low+pad)/(high-low+2*pad)*(bottom-top);
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.replaceChildren();
    for(let i=0;i<(compact?3:5);i++){
      const price=low-pad+(high-low+2*pad)*i/(compact?2:4);
      svg.append(vector('line',{x1:10,x2:right,y1:y(price),y2:y(price),class:'candle-grid'}),
        vector('text',{x:right+7,y:y(price)+4,class:'candle-axis'},money(price)));
    }
    markets.forEach(({model},index)=>{
      const [lower,upper]=boundaries(model);
      const color=colors[index];
      if(upper!==undefined)svg.append(vector('rect',{x:10,y:y(upper),width:plotWidth,height:y(lower)-y(upper),fill:color,opacity:.075}));
      for(const price of boundaries(model))svg.append(vector('line',{x1:10,x2:right,y1:y(price),y2:y(price),stroke:color,'stroke-dasharray':'5 4'}));
    });
    if(hypothetical!==null)svg.append(vector('line',{x1:10,x2:right,y1:y(hypothetical),y2:y(hypothetical),class:'candle-scenario'}));
    const body=Math.max(1,Math.min(10,plotWidth/shown.length*.63));
    for(const bar of shown){
      const left=x(bar.openTime);
      const tone=Number(bar.close)>=Number(bar.open)?'candle-up':'candle-down';
      svg.append(vector('line',{x1:left,x2:left,y1:y(Number(bar.high)),y2:y(Number(bar.low)),class:tone}),
        vector('rect',{x:left-body/2,y:Math.min(y(Number(bar.close)),y(Number(bar.open))),height:Math.max(1,Math.abs(y(Number(bar.close))-y(Number(bar.open)))),width:body,class:tone}));
    }
    const decisive=shown.find(c=>c.closeTime===cutoff-1);
    if(decisive)svg.append(vector('line',{x1:x(decisive.openTime),x2:x(decisive.openTime),y1:top,y2:bottom,class:'candle-decisive'}));
    const first=shown[0],last=shown.at(-1);
    svg.append(vector('text',{x:10,y:height-6,class:'candle-axis'},shortTime.format(first.closeTime)+' ET'),
      vector('text',{x:right,y:height-6,'text-anchor':'end',class:'candle-axis'},shortTime.format(last.closeTime)+' ET'));
    if(!compact){
      const label=decisive?'Decisive candle marked':cutoff?'Cutoff '+fullTime.format(cutoff)+' ET · outside shown history':'Binance completed minute candles';
      svg.setAttribute('aria-label','Binance SOL/USDT candlesticks. '+label);
      const mark=header.querySelector('.candle-cutoff')??element('p',null,'candle-cutoff');
      mark.textContent=label;
      if(!mark.isConnected)header.append(mark);
    }
    cursor=vector('line',{y1:top,y2:bottom,class:'candle-cursor'});svg.append(cursor);
    scrub.max=String(shown.length-1);
    const index=shown.findIndex(c=>c.openTime===currentTime);
    inspect(index<0?shown.length-1:index);
  }
  function follow(event){
    const rect=svg.getBoundingClientRect();
    const left=(event.clientX-rect.left)*width/rect.width;
    inspect(shown.reduce((best,c,i)=>Math.abs(x(c.openTime)-left)<Math.abs(x(shown[best].openTime)-left)?i:best,0));
  }
  select.addEventListener('change',draw);
  scrub.addEventListener('input',()=>inspect(Number(scrub.value)));
  if(!compact){
    svg.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')follow(event);});
    svg.addEventListener('pointerdown',follow);
  }
  window.addEventListener('resize',draw,{signal:(target.chartResize=new AbortController()).signal});
  draw();
  if(previouslyFocused==='INPUT')scrub.focus();
  if(previouslyFocused==='SELECT')select.focus();
  return value=>{
    hypothetical=value;
    scenarioKey.hidden=value===null;
    draw();
  };
}
