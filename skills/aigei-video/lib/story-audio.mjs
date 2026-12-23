import {ffmpeg} from './env.mjs'
import {check,read} from './delivery.mjs'
import {timeline} from './tutorial-editor.mjs'
import {decodeAudioToFloat32Stereo as decode,analyzeLoudness as loud,writeWav16Stereo} from './audio-util.mjs'
const hz=48000, fps=30
const assertNumber=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
export function score(ctx){
 const {j,take}=ctx,bank=new Map(),layers=[],shots=[]
 const pcm=k=>{
  if(!bank.has(k))bank.set(k,decode(ffmpeg,take(k).source))
  return bank.get(k)
 }
 let frame=0,exact=0
 for(const s of j.shots){
  const vo=s.voice&&pcm(s.voice)
  const lead=s.lead??.12,tail=s.tail??.38
  check(assertNumber(lead,0,15)&&assertNumber(tail,0,15),'前后留白不合理')
  const min=vo?Math.ceil((lead+vo.durationSec+tail)*fps):0
  // 用累计边界取整，避免每个分段的小数误差累加。
  exact+=s.seconds!=null?s.seconds*fps:min
  const n=Math.round(exact)-frame
  check(n>0&&n>=min,s.role+' 台词或画面超出时间窗，需要至少 '+min+' 帧')
  const start=frame/fps,sec=n/fps
  const show=(s.show||[]).map(c=>({...c,weight:c.weight??1}))
  let weight=show.reduce((v,c)=>v+c.weight,0),cursor=0
  for(const c of show){
    check(assertNumber(c.weight,.001,10000),'镜头权重错误')
    const a=take(c.key)
    c.start=Math.round(cursor/weight*n)
    cursor+=c.weight
    c.end=Math.round(cursor/weight*n)
    check(c.end>c.start,'镜头太短')
    if(a.frames){
      c.from??=0;c.to??=a.frames.length-1
      if(c.realtime)check(c.to-c.from+1===c.end-c.start,'实机帧数和镜头时长不匹配 '+s.role)
    }
  }
  shots.push({...s,show,start,sec,frame,n})
  if(vo)layers.push({key:s.voice,start:start+lead,len:vo.durationSec,db:-16,voice:true})
  function add(c,t,idx=0){
   check(assertNumber(t,0,sec-.001)&&t+1e-5>=(s.dry||0),'音效超出镜头或侵入无声段 '+c.key)
   const rate=c.rates?c.rates[idx%c.rates.length]:c.rate??1
   const len=c.len??sec-t
   check(assertNumber(len,.005,sec-t+.001),'音效超长 '+c.key)
   layers.push({...c,start:start+t,len,rate})
  }
  for(const c of s.sounds||[])add(c,c.at??s.dry??0)
  if(s.events){
    const reel=show[0],ev=read(take(s.events.key).source).events
    check(show.length===1&&reel.realtime&&take(reel.key).frames&&Array.isArray(ev),'事件需单一原速帧序列')
    for(const [name,c] of Object.entries(s.events.map)){
      const origin=s.events.origin??(take(reel.key).first+reel.from)/fps
      const points=ev.filter(e=>e.name===name).map(e=>e.t-origin+(c.delay??0)).filter(t=>t>=(s.dry||0)&&t<sec-.05)
      check(points.length,'没有命中事件 '+name)
      points.forEach((t,i)=>add({...c,len:Math.min(c.len,sec-t)},t,i))
    }
  }
  frame+=n
 }
 check(frame<=18000,'请检查总时长')
 if(j.bed)layers.unshift({...j.bed,start:0,len:frame/fps})
 const mix=new Float32Array(frame*3200)
 const stems=new Map()
 for(const s of shots)if(s.editor){
   check(j.template==='content-tutorial','分轨演示只用于内容教程')
   s.timeline=timeline(s,layers,stems,hz)
 }
 for(const x of layers){
   const {key,start,len,offset=0,rate=1,db=-20}=x
   const src=pcm(key),pos=Math.round(start*hz),skip=Math.round(offset*hz),count=Math.round(len*hz)
   check(assertNumber(offset,0,src.durationSec)&&assertNumber(db,-55,-5)&&assertNumber(rate,.4,2)&&skip+Math.floor((count-1)*rate)<src.frames,'音轨截取或电平错误 '+key)
   const gainStats=loud(src.samples.subarray(skip*2,(skip+Math.ceil(count*rate))*2))
   check(gainStats.activeRmsDb>-55,'无有效声音 '+key)
   const trim=x.trimDb??0,stem=stems.get(x)
   check(assertNumber(trim,-36,0),'衰减范围为 -36 到 0 dB')
   const gain=Math.min(.85/gainStats.peak,10**((db-gainStats.activeRmsDb)/20))*10**(trim/20)
   const up=Math.min(count*.25,hz*(x.fadeIn??(x.voice ? .004:.014)))
   const down=Math.min(count*.25,hz*(x.fadeOut??(x.voice ? .008:.25)))
   check(up>0&&down>0,'淡化时间应大于 0')
   for(let i=0;i<count;i++){
     const k=(skip+Math.floor(i*rate))*2,g=gain*Math.min(1,i/up,(count-1-i)/down)
     for(let ch=0;ch<2;ch++){
       const sample=g*src.samples[k+ch]
       mix[(pos+i)*2+ch]+=sample
       if(stem)stem[(pos+i-stem.origin)*2+ch]+=sample
     }
   }
 }
 const bars=[]
 for(let i=0;i<mix.length;i++)mix[i]=Math.tanh(mix[i]*1.12)*.94
 for(let f=0;f<frame;f++)bars.push(loud(mix.subarray(f*3200,(f+1)*3200)).peak)
 const demo=shots.find(s=>s.role==='demo')
 if(demo){
   const n=demo.frame+Math.round(demo.dry*fps)
   check(!bars.slice(demo.frame,n-1).some(v=>v>.0001),'对照段混入声音')
   check(bars.slice(n,demo.frame+demo.n).some(v=>v>.02),'试听段无声')
 }
 return {...ctx,shots,frame,bars,layers,saveWav:f=>writeWav16Stereo(f,mix)}
}
export function checkDemo(file,shots){
 const s=shots.find(x=>x.role==='demo')
 if(!s)return
 const a=decode(ffmpeg,file).samples
 const level=(t,u)=>loud(a.subarray(Math.round((s.start+t)*96000),Math.round((s.start+u)*96000)))
 if(s.dry>.15)check(level(.06,s.dry-.06).peakDb< -35,'编码后的无声段异常')
 const active=level(s.dry,s.sec)
 check(active.activeRmsDb> -35&&active.peakDb<0,'试听响度异常')
 return {pureSeconds:s.sec-s.dry,db:active.activeRmsDb,peak:active.peakDb}
}
