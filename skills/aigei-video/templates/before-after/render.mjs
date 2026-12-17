import {ffmpeg} from '../../lib/env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {root,check,read,local,sha,sources,probe} from '../../lib/delivery.mjs'
import {decodeAudioToFloat32Stereo as decode,analyzeLoudness as loud,writeWav16Stereo as wav} from '../../lib/audio-util.mjs'

// 30 fps 实机回放。前后共用同一段帧序列，所有事件按回放起点定位。
const job=local('work',process.argv[2]),dir=path.dirname(job),j=read(job)
const at=p=>path.resolve(dir,p),credit=sources(job,j.files)
const file=key=>{
 const src=j.files.find(s=>s.key===key)
 check(src,'未登记 '+key)
 return at(src.file)
}
const [before,search,after,close]=j.frames
check(j.frames.length===4&&j.frames.every(n=>Number.isInteger(n)&&n>0)&&before<=after,'前后时间轴错误')
const replay=before+search,end=replay+after,total=end+close
const events=read(file('events')).events, raw=read(file('frames'))
check(raw.length>=after,'帧数不足')
for(const row of raw.slice(0,after))check(sha(at(row.file))===row.sha256,'原画面发生变化')
check(j.steps.length&&j.steps[0].frame===0&&j.steps.every((s,i)=>s.frame<search&&(!i||s.frame>j.steps[i-1].frame)),'搜索步骤无序')
const shots=await Promise.all(j.steps.map(s=>loadImage(file(s.key))))
const audio=new Float32Array(total*3200),cache=new Map()
function mix(key,start,limit,db,offset=0,len=100,rate=1){
 if(!cache.has(key))cache.set(key,decode(ffmpeg,file(key)).samples)
 const src=cache.get(key),skip=Math.round(offset*48000),pos=Math.round(start*48000)
 const n=Math.floor(Math.min(len*48000,(src.length/2-skip)/rate))
 check(n>0&&pos>=0&&pos+n<=limit*1600,'音频超出窗口 '+key)
 const stats=loud(src.subarray(skip*2,(skip+Math.floor(n*rate))*2))
 check(stats.activeRmsDb>-55,'素材无声 '+key)
 const gain=Math.min(10**((db-stats.activeRmsDb)/20),.83/stats.peak)
 for(let i=0;i<n;i++){
  const k=(skip+Math.floor(i*rate))*2,g=gain*Math.min(1,i/130,(n-i)/Math.min(n*.22,1900))
  for(let ch=0;ch<2;ch++)audio[(pos+i)*2+ch]+=g*src[k+ch]
 }
}
mix('question',.12,before,-16)
mix('how',before/30+.12,replay,-16)
mix('cta',end/30+.12,total,-16)
for(const [name,cue] of Object.entries(j.cues)){
 const play=(time,limit,i)=>mix(cue.key,time,limit,cue.db,cue.offset,cue.len,cue.rates[i%cue.rates.length])
 const hits=events.filter(ev=>ev.name===name&&ev.t>=0&&ev.t+cue.len<after/30)
 check(hits.length,'找不到有效事件 '+name)
 hits.forEach((e,i)=>play(replay/30+e.t, end,i))
 if(cue.preview!=null)play(before/30+cue.preview,replay,0)
}
for(let i=0;i<audio.length;i++)audio[i]=Math.tanh(audio[i]*1.14)*.95
wav(at('mix.wav'),audio)
check(GlobalFonts.registerFromPath(file('font'),'Heading'),'缺少字体')
const canvas=createCanvas(720,1280),c=canvas.getContext('2d')
const mint='#98FFD2',gold='#FFE397',ivory='#FCFCED',dim='#ACCDC3'
function text(s,x,y,size,color=ivory,align='center',max=650){
 c.font=size+'px Heading';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
 c.fillText(s,x,y,max)
}
function panel(x,y,w,h,r,color){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
}
function clip(x,y,w,h,r,img,sx=0,sy=0,sw=img.width,sh=img.height){
 c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip()
 c.drawImage(img,sx,sy,sw,sh,x,y,w,h);c.restore()
}
const grad=c.createLinearGradient(0,0,560,1200)
grad.addColorStop(0,'#153C37');grad.addColorStop(.55,'#092824');grad.addColorStop(1,'#051B1B')
function header(label,color){
 c.fillStyle=grad;c.fillRect(0,0,720,1280)
 text('爱给网',42,62,34,mint,'left')
 text(j.name,176,64,25,dim,'left')
 panel(500,34,180,56,28,color)
 text(label,590,62,27,'#0B2922')
}
async function frame(f){
 const a=f>=replay,cta=f>=end
 if(f<before||a){
  const k=cta?after-1:a?f-replay:f
  const pic=await loadImage(at(raw[k].file))
  header(cta?'搜一搜':a?'加上音效':'未加音效',a?mint:gold)
  const title=cta?j.outro:a?j.afterTitle:j.question
  text(title,360,151,45,ivory)
  clip(82,214,556,988,28,pic)
  panel(82,1118,556,84,23,'rgba(5,28,26,.96)')
  const recent=events.some(e=>j.cues[e.name]&&k/30>=e.t&&k/30-e.t<.19)
  for(let i=0;i<11;i++){
   const h=a&&!cta&&recent?12+32*Math.abs(Math.sin(i*5+k*.7)):5
   panel(110+i*9,1160-h/2,5,h,2,a?mint:dim)
  }
  text(cta?j.cta:a?j.listening:j.beforeHint,239,1159,25,a?mint:gold,'left',377)
  if(cta){
   panel(82,214,556,900,24,'rgba(2,22,20,.78)')
   text('爱给网',360,556,74,mint)
   text(j.cta,360,662,39,ivory)
   panel(139,744,442,86,43,mint);text(j.keyword,360,787,35,'#0B2922')
  }
 }else{
  const t=f-before,i=j.steps.findLastIndex(s=>s.frame<=t),s=j.steps[i],img=shots[i]
  header('站内实搜',gold)
  text(s.heading,360,184,49)
  text(s.hint,360,264,30,mint)
  const crop=(xy,y)=>{
   const [x,top,w,h]=xy.map(a=>a*img.width)
   check(x>=0&&top>=0&&x+w<=img.width&&top+h<=img.height,'截图范围错误')
   clip(36,y,648,648*h/w,18,img,x,top,w,h)
  }
  crop(s.top,351);crop(s.body,550)
  panel(38,1030,644,104,26,'#1C463D')
  text(s.caption,360,1080,32,mint,'center',592)
  for(let k=0;k<j.steps.length;k++)panel(40+k*(648/j.steps.length),1200,630/j.steps.length,6,3,k<=i?mint:'#386258')
 }
}
const target=at('final.mp4'),tmp=at('rendering-'+process.pid+'.mp4')
const encoder=spawn(ffmpeg,['-loglevel','error','-nostdin','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30','-i','pipe:0','-i',at('mix.wav'),'-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',tmp],{windowsHide:true,stdio:['pipe','ignore','inherit']})
const done=once(encoder,'close')
try{
 for(let f=0;f<total;f++){
  await frame(f)
  if(!encoder.stdin.write(Buffer.from(canvas.data())))await once(encoder.stdin,'drain')
 }
 encoder.stdin.end();check((await done)[0]===0,'编码失败')
}finally{if(encoder.exitCode===null)encoder.kill()}
const qc=probe(tmp)
check(qc.frames===total,'帧数不一致')
const out=decode(ffmpeg,tmp).samples
const level=(a,b)=>loud(out.subarray(Math.round(a*96000),Math.round(b*96000))).activeRmsDb
const quiet=level(before/30-1.6,before/30-.2),active=level(replay/30,end/30)
check(quiet< -55&&active> -34,'静音/效果试听未通过')
fs.renameSync(tmp,target)
const delivery={...j.delivery,files:j.files,sha256:qc.sha256,video:path.relative(root,target).split(path.sep).join('/'),status:'试片',title:j.delivery.title+credit}
fs.writeFileSync(at('delivery.json'),JSON.stringify(delivery,null,2))
console.log(JSON.stringify({target,...qc,quiet,active}))
