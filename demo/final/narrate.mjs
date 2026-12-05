import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('./',import.meta.url));
const destination=join(root,'assets');
const temporary=await mkdtemp(join(tmpdir(),'rulelock-voice-'));
const dialogue=JSON.parse(await readFile(join(root,'dialogue.json'),'utf8'));
function ffmpeg(args){
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:['ignore','inherit','inherit']});
}
const length=file=>Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file]).toString());
const captions=[];
const stems=[];
for(const [index,line] of dialogue.entries()){
  const stem='line-'+String(index+1).padStart(2,'0');
  const raw=join(temporary,stem+'.wav');
  const text=join(temporary,stem+'.txt');
  await writeFile(text,line.speech??line.text);
  ffmpeg(['-f','lavfi','-i','flite=textfile='+text+':voice='+(line.speaker==='Guide'?'slt':'rms'),raw]);
  const edited=join(temporary,stem+'-trim.wav');
  const trim='silenceremove=start_periods=1:start_duration=0.015:start_threshold=-43dB';
  ffmpeg(['-i',raw,'-af',trim+',areverse,'+trim+',areverse',edited]);
  const available=line.limit-line.start-.08;
  const speed=Math.max(1,length(edited)/available);
  const name=stem+'.m4a';
  const file=join(destination,name);
  ffmpeg(['-i',edited,'-af','atempo='+speed+',highpass=f=68,loudnorm=I=-17:TP=-2:LRA=8,afade=t=in:d=0.012',
    '-ar','48000','-c:a','aac','-b:a','96k',file]);
  const seconds=length(file);
  stems.push({asset:name,speaker:line.speaker,start:line.start,duration:seconds});
  captions.push({text:line.text,startMs:Math.round(line.start*1000),endMs:Math.round((line.start+seconds)*1000),timestampMs:null,confidence:null,speaker:line.speaker});
  console.log(line.speaker,stem,seconds.toFixed(2),'s');
}
const stamp=(ms,decimal)=>new Date(ms).toISOString().slice(11,23).replace('.',decimal);
const vtt='WEBVTT\n\n'+captions.map(c=>stamp(c.startMs,'.')+' --> '+stamp(c.endMs,'.')+'\n<v '+c.speaker+'>'+c.text).join('\n\n')+'\n';
await writeFile(join(root,'RuleLock.en.vtt'),vtt);
await writeFile(join(root,'captions.json'),JSON.stringify(captions,null,2)+'\n');
await writeFile(join(root,'stems.json'),JSON.stringify(stems,null,2)+'\n');
await writeFile(join(root,'voice-engine.json'),JSON.stringify({engine:'flite',voices:['slt','rms']},null,2)+'\n');
