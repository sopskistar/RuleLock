import React from 'react';
import {
  AbsoluteFill, Audio, Composition, Easing, Img, Interactive, Sequence, Track,
  interpolate, registerRoot, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import captions from './captions.json';
import stems from './stems.json';
import cuts from './cuts.json';
import {renderPlan} from './render-plan.mjs';

const navy = '#101821';
const paper = '#f6f4e8';
const acid = '#d5fa75';
const muted = '#afc1cc';
const line = '#384854';
const no = '#ffafa7';
const ui = 'Inter, system-ui, sans-serif';
const numbers = '"DejaVu Sans Mono", monospace';

const Heading = ({children}: {children: React.ReactNode})=>(
  <div style={{fontSize:75,fontWeight:730,lineHeight:1.05,letterSpacing:'-.04em'}}>{children}</div>
);

function Brand({light=false}: {light?:boolean}){
  return <div style={{display:'flex',alignItems:'center',gap:15,fontSize:30,fontWeight:760,color:light?navy:paper}}>
    <div style={{width:39,height:39,display:'grid',placeItems:'center',background:navy,borderRadius:5}}>
      <Img src={staticFile('mark.svg')} style={{width:32,height:32}}/>
    </div>
    RuleLock
  </div>;
}

const Evidence = Interactive.create({
  layout:'absolute-fill',
  schema:{headline:{type:'string',default:'One close. Two payouts.',description:'Opening headline'}},
  Component:({headline}: {headline:string})=>{
    const frame=useCurrentFrame();
    const move=interpolate(frame,[0,17],[16,0],{easing:Easing.out(Easing.cubic),extrapolateRight:'clamp'});
    const coverage=interpolate(frame,[4,27],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
    return <AbsoluteFill style={{background:paper,color:navy,padding:'56px 84px',fontFamily:ui}}>
      <Brand light/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 800px',gap:75,alignItems:'center',height:800}}>
        <div style={{transform:'translateY('+move+'px)'}}>
          <Heading>{headline}</Heading>
          <p style={{fontSize:33,lineHeight:1.3,margin:'28px 0 0',maxWidth:660}}>Know what makes a Solana prediction pay before opening the trade.</p>
        </div>
        <div style={{background:navy,color:paper,padding:'50px 58px',borderRadius:20}}>
          <div style={{fontSize:25,color:muted}}>Nov 30 · Binance SOL/USDT · noon ET</div>
          <div style={{fontFamily:numbers,fontSize:140,color:acid,letterSpacing:'-.08em',margin:'16px 0 20px'}}>$70.91</div>
          <div style={{height:3,background:line}}><div style={{height:3,background:acid,transform:'scaleX('+coverage+')',transformOrigin:'left'}}/></div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',paddingTop:32,gap:26,opacity:coverage}}>
            <div style={{fontSize:26,lineHeight:1.4}}>Above $75?<br/><strong style={{fontSize:46,color:no}}>NO</strong></div>
            <div style={{fontSize:26,lineHeight:1.4}}>$70 to below $80?<br/><strong style={{fontSize:46,color:acid}}>YES</strong></div>
          </div>
        </div>
      </div>
    </AbsoluteFill>;
  },
});

function Highlight({region,progress}: {region:{x:number;y:number;width:number;height:number};progress:number}){
  return <div style={{position:'absolute',left:region.x,top:region.y,width:region.width,height:region.height,
    outline:'2px solid '+acid,borderRadius:6,opacity:progress,pointerEvents:'none'}}/>;
}
const regions: Record<string,{x:number;y:number;width:number;height:number}>={
  'scenario-no.png':{x:402,y:291,width:670,height:90},
  'scenario-yes.png':{x:402,y:291,width:730,height:90},
  'compare.png':{x:953,y:267,width:402,height:89},
  'venue.png':{x:205,y:625,width:744,height:52},
};

const Shot = Interactive.create({
  layout:'absolute-fill',
  schema:{
    capture:{type:'string',default:'live.png',description:'Production screenshot filename'},
    title:{type:'string',default:'Live markets',description:'Action heading'},
    detail:{type:'string',default:'',description:'Action context'},
    source:{type:'string',default:'rulelock-six.vercel.app',description:'Capture source'},
  },
  Component:({capture,title,detail,source='rulelock-six.vercel.app'}: {capture:string;title:string;detail:string;source?:string})=>{
    const frame=useCurrentFrame();
    const y=interpolate(frame,[0,13],[13,0],{extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
    const accent=interpolate(frame,[3,18],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
    return <AbsoluteFill style={{background:navy,color:paper,padding:'47px 58px',fontFamily:ui}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:35}}>
        <Brand/>
        <div style={{fontSize:24,color:muted,fontFamily:numbers}}>{source}</div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1440px 1fr',gap:44,alignItems:'center',transform:'translateY('+y+'px)'}}>
        <div style={{position:'relative',height:810,background:'#080d12',borderRadius:10,overflow:'hidden',boxShadow:'0 0 0 1px '+line}}>
          <Img src={staticFile(capture)} style={{display:'block',width:'100%',height:'100%',objectFit:'contain'}}/>
          {regions[capture]&&<Highlight region={regions[capture]} progress={accent}/>}
        </div>
        <div style={{alignSelf:'center',paddingBottom:70,paddingRight:4}}>
          <div style={{height:4,width:88,background:acid,transform:'scaleX('+accent+')',transformOrigin:'left',marginBottom:25}}/>
          <div style={{fontSize:48,fontWeight:720,lineHeight:1.05,letterSpacing:'-.035em',textWrap:'balance'}}>{title}</div>
          <div style={{fontSize:27,color:muted,lineHeight:1.42,marginTop:18}}>{detail}</div>
        </div>
      </div>
    </AbsoluteFill>;
  },
});

const Closing = Interactive.create({
  layout:'absolute-fill',
  schema:{url:{type:'string',default:'rulelock-six.vercel.app',description:'Public demo link'}},
  Component:({url}: {url:string})=><AbsoluteFill style={{background:paper,color:navy,padding:'60px 84px',fontFamily:ui}}>
    <Brand light/>
    <div style={{marginTop:185,maxWidth:1450}}>
      <div style={{fontSize:102,fontWeight:760,letterSpacing:'-.05em',lineHeight:1.02}}>Check the rule.<br/>Then choose your side.</div>
      <div style={{fontSize:49,marginTop:43,letterSpacing:'-.045em',fontFamily:numbers}}>{url}</div>
      <div style={{fontSize:32,marginTop:25}}>Open the browser testing guide for a five-minute walkthrough.</div>
    </div>
  </AbsoluteFill>,
});

function Captions(){
  const frame=useCurrentFrame();
  const {fps}=useVideoConfig();
  const time=frame*1000/fps;
  const caption=captions.find(item=>time>=item.startMs&&time<item.endMs);
  if(!caption)return null;
  return <div style={{position:'absolute',inset:'auto 40px 42px',display:'flex',justifyContent:'center',pointerEvents:'none'}}>
    <div style={{fontFamily:ui,fontSize:34,lineHeight:1.23,fontWeight:580,maxWidth:1460,textAlign:'center',textWrap:'balance',
      padding:'12px 27px',color:paper,background:'#0b1118',boxShadow:'0 0 0 1px #445460',borderRadius:9}}>
      <span style={{color:acid,marginRight:18,fontSize:25,textTransform:'uppercase',letterSpacing:'.06em'}}>{caption.speaker}</span>
      {caption.text}
    </div>
  </div>;
}

function Film({pictureOnly=false}: {pictureOnly?:boolean}){
  const {fps}=useVideoConfig();
  return <AbsoluteFill style={{background:navy}}>
    <Track name="Production walkthrough">
      <Sequence name="The settlement problem" from={0} durationInFrames={Math.round(5.25*fps)}><Evidence headline="One close. Two payouts."/></Sequence>
      <Sequence name="Disputed payout context" from={Math.round(5.25*fps)} durationInFrames={Math.round(9.5*fps)}><Shot capture="replay.png" title="The decisive minute" detail="A rising chart still led to a NO payout."/></Sequence>
      <Sequence name="Genuine Jupiter markets" from={Math.round(14.75*fps)} durationInFrames={Math.round(4.5*fps)}><Shot capture="live.png" title="Live markets" detail="Current YES and NO buy prices from Jupiter."/></Sequence>
      <Sequence name="Asset selection" from={Math.round(19.25*fps)} durationInFrames={Math.round(24.5*fps)-Math.round(19.25*fps)}><Shot capture="assets.png" title="Four verified assets" detail="SOL, BTC, ETH and XRP, each with its own Binance pair."/></Sequence>
      <Sequence name="Exact payout conditions" from={Math.round(24.5*fps)} durationInFrames={Math.round(10.25*fps)}><Shot capture="payout.png" title="Above $60 pays YES" detail="The decisive close is the Binance SOL/USDT minute ending at noon ET."/></Sequence>
      <Sequence name="Interactive Binance chart" from={Math.round(34.75*fps)} durationInFrames={Math.round(5.2*fps)}><Shot capture="chart.png" title="Inspect a candle" detail="15-minute range, boundary focus and keyboard inspection."/></Sequence>
      <Sequence name="Settlement Radar" from={Math.round(39.95*fps)} durationInFrames={Math.round(6.4*fps)}><Shot capture="radar.png" title="Settlement Radar" detail="Sort live contracts by distance to the payout boundary."/></Sequence>
      <Sequence name="Shared scenario across contracts" from={Math.round(46.35*fps)} durationInFrames={Math.round(11.5*fps)}><Shot capture="compare.png" title="Same close. Different rules." detail="One scenario across contracts with the same asset, source and cutoff."/></Sequence>
      <Sequence name="Simulate equality" from={Math.round(57.85*fps)} durationInFrames={Math.round(5.6*fps)}><Shot capture="scenario-no.png" title="$60.00 pays NO" detail="The rule requires a close strictly above $60."/></Sequence>
      <Sequence name="Simulate one cent higher" from={Math.round(63.45*fps)} durationInFrames={Math.round(6.0*fps)}><Shot capture="scenario-yes.png" title="$60.01 pays YES" detail="Apply the new close to recalculate immediately."/></Sequence>
      <Sequence name="Save a live market" from={Math.round(69.45*fps)} durationInFrames={Math.round(5.17*fps)}><Shot capture="save.png" title="Save to Watchlist" detail="The star confirms the contract was saved in this browser."/></Sequence>
      <Sequence name="Watchlist monitor" from={Math.round(74.62*fps)} durationInFrames={Math.round(80.28*fps)-Math.round(74.62*fps)}><Shot capture="watchlist.png" title="Return near cutoff" detail="Monitor Jupiter status and completed Binance closes."/></Sequence>
      <Sequence name="Independently verified historical outcomes" from={Math.round(80.28*fps)} durationInFrames={Math.round(91.18*fps)-Math.round(80.28*fps)}><Shot capture="cases.png" title="Verified Cases" detail="Same $70.91 source observation. Two independently reproduced outcomes."/></Sequence>
      <Sequence name="Original settlement evidence" from={Math.round(91.18*fps)} durationInFrames={Math.round(97.26*fps)-Math.round(91.18*fps)}><Shot capture="replay.png" title="Check the evidence" detail="Open the original rule and the exact Binance observation."/></Sequence>
      <Sequence name="Exact-strike handoff" from={Math.round(97.26*fps)} durationInFrames={Math.round(3.54*fps)}><Shot capture="handoff.png" title="Continue to Jupiter" detail="Open the original event and find the exact strike."/></Sequence>
      <Sequence name="Genuine Jupiter venue" from={Math.round(100.8*fps)} durationInFrames={Math.round(3.15*fps)}><Shot capture="venue.png" title="Match the contract" detail="The same event, strike and published Binance rule." source="jup.ag / prediction"/></Sequence>
      <Sequence name="Browser testing guide" from={Math.round(103.95*fps)} durationInFrames={Math.round(111*fps)-Math.round(103.95*fps)}><Closing url="rulelock-six.vercel.app"/></Sequence>
    </Track>
    {!pictureOnly&&<Track name="Two-voice narration">
      {stems.map(stem=><Sequence key={stem.asset} name={stem.speaker+' · '+stem.asset} from={Math.round(stem.start*fps)}
        durationInFrames={Math.ceil(stem.duration*fps)} layout="none">
        <Audio src={staticFile(stem.asset)}/>
      </Sequence>)}
    </Track>}
    <Captions/>
  </AbsoluteFill>;
}
const fps=30;
const duration=cuts.at(-1)!*fps;
const keyFrames=renderPlan(cuts,captions,fps);
function KeyFrames(){
  const index=useCurrentFrame();
  return <Sequence from={index-keyFrames[index]} durationInFrames={duration} layout="none">
    <Film pictureOnly/>
  </Sequence>;
}

registerRoot(()=> <>
  <Composition id="RuleLock" component={Film} width={1920} height={1080} fps={fps} durationInFrames={duration}/>
  <Composition id="RuleLockKeyFrames" component={KeyFrames} width={1920} height={1080} fps={fps} durationInFrames={keyFrames.length}/>
</>);
