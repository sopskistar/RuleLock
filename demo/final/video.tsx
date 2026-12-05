import React from 'react';
import {
  AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, Still, registerRoot,
  staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import timeline from './timeline.json';
import captions from './captions.json';
import stems from './stems.json';
import capture from './assets/capture.json';

const navy='#101821', paper='#f6f4e8', acid='#d5fa75';
const font='"DejaVu Sans", sans-serif';
const mono='"DejaVu Sans Mono", monospace';
const total=timeline.at(-1)!.end;
const footage=new Map(capture.shots.map(shot=>[shot.name,shot]));
const playback=(seconds:number,available:number)=>(available-.06)/seconds;

export function TitleCard({closing=false}: {closing?:boolean}){
  return <AbsoluteFill style={{background:paper,color:navy,padding:'75px 86px',fontFamily:font}}>
    <div style={{display:'flex',alignItems:'center',gap:18,fontWeight:750,fontSize:33}}>
      <div style={{width:51,height:51,display:'grid',placeItems:'center',borderRadius:7,background:navy}}>
        <Img src={staticFile('mark.svg')} style={{width:38,height:38}}/>
      </div>RuleLock
    </div>
    {closing ? <div style={{marginTop:190}}>
      <div style={{fontSize:92,lineHeight:1.04,fontWeight:750,letterSpacing:'-.045em'}}>Check the rule.<br/>Then choose your side.</div>
      <div style={{fontSize:42,marginTop:40,fontFamily:mono}}>rulelock-six.vercel.app/#testing-guide</div>
      <div style={{fontSize:30,marginTop:24}}>Live markets, payout scenarios and verifiable settlement evidence.</div>
    </div> : <div style={{display:'grid',gridTemplateColumns:'1fr 820px',gap:55,alignItems:'center',height:790}}>
      <div>
        <div style={{fontSize:86,fontWeight:750,lineHeight:1.03,letterSpacing:'-.04em'}}>One close.<br/>Two payouts.</div>
        <div style={{fontSize:33,lineHeight:1.35,maxWidth:650,marginTop:24}}>RuleLock shows the exact rule before you open a prediction market trade.</div>
      </div>
      <div style={{background:navy,color:paper,borderRadius:18,padding:'47px 56px'}}>
        <div style={{fontFamily:mono,fontSize:23,color:'#bdcbd2'}}>BINANCE SOL/USDT  /  NOV 30 AT NOON ET</div>
        <div style={{fontFamily:mono,fontSize:142,color:acid,letterSpacing:'-.07em',margin:'18px 0'}}>$70.91</div>
        <div style={{height:3,background:acid,marginBottom:29}}/>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:28,fontSize:27}}>
          <div>Above $75?<br/><strong style={{fontSize:51,color:'#ffafa7'}}>NO</strong></div>
          <div>$70 to below $80?<br/><strong style={{fontSize:51,color:acid}}>YES</strong></div>
        </div>
      </div>
    </div>}
  </AbsoluteFill>;
}

function Captions(){
  const f=useCurrentFrame();
  const {fps}=useVideoConfig();
  const t=f*1000/fps;
  const cue=captions.find(c=>c.startMs<=t&&t<c.endMs);
  if(!cue)return null;
  return <div style={{position:'absolute',inset:'auto 210px 17px',display:'flex',justifyContent:'center'}}>
    <div style={{background:navy,color:paper,borderRadius:8,textAlign:'center',fontFamily:font,fontWeight:650,
      fontSize:31,lineHeight:1.16,padding:'5px 20px',textWrap:'balance'}}>
      <span style={{color:acid,fontSize:23,marginRight:12}}>{cue.speaker.toUpperCase()}</span>{cue.text}
    </div>
  </div>;
}

function BrowserShot({name,title,seconds}: {name:string;title:string;seconds:number}){
  const shot=footage.get(name);
  if(!shot)throw new Error('Missing captured browser clip '+name);
  return <AbsoluteFill style={{background:navy,color:paper,fontFamily:font}}>
    <div style={{position:'absolute',left:160,right:160,top:17,display:'flex',justifyContent:'space-between',fontSize:24}}>
      <strong>{title}</strong>
      <span style={{color:acid,fontFamily:mono,fontSize:20}}>{name==='venue'?'JUPITER / PRODUCTION':'RULELOCK / PRODUCTION'}</span>
    </div>
    <OffthreadVideo src={staticFile(name+'.mp4')} muted playbackRate={playback(seconds,shot.duration)}
      style={{position:'absolute',left:160,top:61,width:1600,height:900,objectFit:'fill'}}/>
  </AbsoluteFill>;
}

function FinalFilm(){
  const {fps}=useVideoConfig();
  return <AbsoluteFill style={{background:navy}}>
    {timeline.map(({name,title,start,end})=><Sequence key={name} name={title} from={start*fps} durationInFrames={(end-start)*fps}>
      {name==='opening'||name==='closing'? <TitleCard closing={name==='closing'}/> : <BrowserShot name={name} title={title} seconds={end-start}/>}
    </Sequence>)}
    {stems.map(stem=><Sequence key={stem.asset} name={stem.speaker+' narration'} from={Math.round(stem.start*fps)}
      durationInFrames={Math.ceil(stem.duration*fps)} layout="none"><Audio src={staticFile(stem.asset)}/></Sequence>)}
    <Captions/>
  </AbsoluteFill>;
}
const size={width:1920,height:1080};
registerRoot(()=><>
  <Composition id="RuleLockFinal" component={FinalFilm} fps={30} durationInFrames={total*30} {...size}/>
  <Still id="RuleLockOpening" component={TitleCard} defaultProps={{closing:false}} {...size}/>
  <Still id="RuleLockClosing" component={TitleCard} defaultProps={{closing:true}} {...size}/>
</>);
