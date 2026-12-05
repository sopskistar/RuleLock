import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {renderPlan} from './render-plan.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const input=async name=>JSON.parse(await readFile(join(root,name),'utf8'));
const [cuts,captions,stems]=await Promise.all(['cuts.json','captions.json','stems.json'].map(input));
const fps=30;
const frames=renderPlan(cuts,captions,fps);
const duration=cuts.at(-1);
const temp=await mkdtemp(join(tmpdir(),'rulelock-render-'));
const images=join(temp,'frames');
const out=process.argv[2]??join(root,'RuleLock-demo.mp4');

function run(program,args){
  return new Promise((resolve,reject)=>{
    const child=spawn(program,args,{cwd:root,stdio:'inherit'});
    child.on('error',reject);
    child.on('exit',code=>code===0?resolve():reject(new Error(program+' exited with code '+code)));
  });
}
console.log('Rendering',frames.length,'authored picture samples in',temp);
await run(join(root,'node_modules/.bin/remotion'),['render','video.tsx','RuleLockKeyFrames',images,
  '--public-dir=assets','--sequence','--image-format=jpeg','--jpeg-quality=92','--concurrency=3','--is-production=false']);
const files=(await readdir(images)).filter(file=>/\.jpe?g$/.test(file)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
if(files.length!==frames.length)throw new Error('Rendered frame count does not match the film timeline.');
const concat=join(temp,'picture.ffconcat');
const entries=files.map((file,i)=> "file '"+join(images,file)+"'\noption framerate 30\nduration "+
  ((frames[i+1]??duration*fps)-frames[i])/fps);
await writeFile(concat,'ffconcat version 1.0\n'+entries.join('\n')+"\nfile '"+join(images,files.at(-1))+"'\noption framerate 30\n");
const audioFiles=stems.flatMap(stem=>['-i',join(root,'assets',stem.asset)]);
const channels=stems.map((stem,index)=>'['+(index+1)+':a]adelay='+Math.round(stem.start*1000)+':all=1[s'+index+']');
const mix=channels.join(';')+';'+stems.map((_,index)=>'[s'+index+']').join('')+
  'amix=inputs='+stems.length+':normalize=0,apad[a]';
await run('ffmpeg',['-hide_banner','-loglevel','warning','-y','-safe','0','-f','concat','-i',concat,...audioFiles,
  '-filter_complex',mix,'-map','0:v','-map','[a]','-vf','fps=30,format=yuv420p','-t',String(duration),
  '-c:v','libx264','-preset','fast','-crf','18','-threads','4','-c:a','aac','-ar','48000','-ac','2','-b:a','160k','-movflags','+faststart',out]);
console.log(out);
