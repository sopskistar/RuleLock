import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const folder=fileURLToPath(new URL('.',import.meta.url));
const assets=join(folder,'assets');
const work=await mkdtemp(join(tmpdir(),'rulelock-final-'));
const json=async file=>JSON.parse(await readFile(join(folder,file),'utf8'));
const [timeline,captions,stems,capture]=await Promise.all([
  json('timeline.json'),json('captions.json'),json('stems.json'),json('assets/capture.json'),
]);
const end=timeline.at(-1).end;
assert.ok(capture.complete,'Production capture must complete before rendering');
const output=resolve(process.argv[2]??join(folder,'..','RuleLock-Final-Demo.mp4'));
const run=(command,args)=>new Promise((resolve,reject)=>{
  const child=spawn(command,args,{cwd:folder,stdio:'inherit'});
  child.on('error',reject);
  child.on('exit',status=>status===0?resolve():reject(new Error(command+' exited '+status)));
});
const remotion=join(folder,'../node_modules/.bin/remotion');
const cards={opening:'RuleLockOpening',closing:'RuleLockClosing'};
console.log('Export workspace',work);
for(const [name,id] of Object.entries(cards)){
  await run(remotion,['still','video.tsx',id,join(work,name+'.png'),'--public-dir=assets','--is-production=false','--config='+join(folder,'../remotion.config.ts')]);
}

const styles=`[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,DejaVu Sans,31,&H00E8F4F6,&H00E8F4F6,&H00211810,&H00211810,-1,0,0,0,100,100,0,0,3,7,0,2,205,205,18,1
Style: Head,DejaVu Sans,25,&H00E8F4F6,&H00E8F4F6,&H00211810,&H00211810,-1,0,0,0,100,100,0,0,1,0,0,7,160,160,17,1
Style: Source,DejaVu Sans Mono,20,&H0075FAD5,&H0075FAD5,&H00211810,&H00211810,0,0,0,0,100,100,0,0,1,0,0,9,160,160,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
const timestamp=value=>new Date(Math.round(value*1000)).toISOString().slice(12,22);
const escape=text=>text.replaceAll('{','(').replaceAll('}',')');
const event=(t0,t1,style,text)=>'Dialogue: 0,'+timestamp(t0)+','+timestamp(t1)+','+style+',,0,0,0,,'+text;
const ass=join(work,'titles.ass');
await writeFile(ass,styles+timeline.filter(scene=>!cards[scene.name]).flatMap(scene=>[
  event(scene.start,scene.end,'Head',escape(scene.title)),
  event(scene.start,scene.end,'Source',scene.name==='venue'?'JUPITER / PRODUCTION':'RULELOCK / PRODUCTION'),
]).join('\n')+'\n'+captions.map(cue=>event(cue.startMs/1000,cue.endMs/1000,'Caption',
  '{\\1c&H75FAD5&}'+cue.speaker.toUpperCase()+'{\\r}  '+escape(cue.text))).join('\n')+'\n');

const length=scene=>scene.end-scene.start;
const segments=[];
for(const scene of timeline){
  const {name}=scene;
  const duration=length(scene);
  const path=join(work,name+'.mp4');
  segments.push("file '"+path+"'");
  const record=capture.shots.find(shot=>shot.name===name);
  const animation=cards[name];
  assert.ok(record||animation,'Missing verified capture for '+name);
  const filters=animation ? 'scale=1984:1116,zoompan=z=1.012+0.0001*on:x=iw/2-iw/zoom/2:y=ih/2-ih/zoom/2:d=330:s=1920x1080:fps=30,format=yuv420p' :
    'setpts='+Math.max(1,(duration-.65)/record.duration)+'*PTS,scale=1600:900:flags=bicubic,pad=1920:1080:160:61:color=0x101821,fps=30,tpad=stop_mode=clone:stop_duration='+duration+',setsar=1,format=yuv420p';
  const input=animation?join(work,name+'.png'):join(assets,name+'.mp4');
  await run('ffmpeg',['-hide_banner','-loglevel','error','-y','-filter_threads','2','-i',input,'-an','-vf',filters,
    '-t',String(duration),'-c:v','libx264','-preset','ultrafast','-crf','16','-threads','4','-g','30',path]);
  console.log('Prepared',name);
}

const playlist=join(work,'picture.ffconcat');
await writeFile(playlist,'ffconcat version 1.0\n'+segments.join('\n')+'\n');
const voices=stems.flatMap(stem=>['-i',join(assets,stem.asset)]);
const delays=stems.map((stem,index)=>'['+(index+1)+':a]adelay='+Math.round(stem.start*1000)+':all=1[s'+index+']');
const mix=delays.join(';')+';'+stems.map((_,i)=>'[s'+i+']').join('')+
  'amix=inputs='+stems.length+':normalize=0,volume=1dB,apad[a]';
await run('ffmpeg',['-hide_banner','-loglevel','warning','-y','-filter_threads','2','-filter_complex_threads','2','-safe','0','-f','concat','-i',playlist,...voices,
  '-filter_complex',mix,'-map','0:v','-map','[a]','-vf','ass='+ass,'-r','30','-t',String(end),
  '-c:v','libx264','-preset','ultrafast','-crf','18','-threads','5','-pix_fmt','yuv420p','-g','60',
  '-c:a','aac','-ar','48000','-ac','2','-b:a','160k','-movflags','+faststart',output]);
console.log(output);
