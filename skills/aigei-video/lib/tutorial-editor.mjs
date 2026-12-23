import {check} from './delivery.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
// 编辑示意取自实际分轨，包含变速、淡化和推子衰减，位于总线限幅之前。
export function timeline(s,layers,stems,hz){
 const {tracks,from=0,cue=from}=s.editor
 check(Array.isArray(tracks)&&tracks.length>=1&&tracks.length<=3,'请指定一到三条演示轨')
 check(from>=0&&from<s.sec&&cue>=from&&cue<s.sec,'试听起点或动作标记越界')
 const origin=Math.round(s.start*hz),end=Math.round((s.start+s.sec)*hz)
 const rows=tracks.map(({key,label,reveal=0})=>{
   const clips=layers.filter(x=>!x.voice&&(x.track??x.key)===key&&x.start>=s.start-1e-6&&x.start<s.start+s.sec-1e-6)
   check(clips.length&&label?.length<=6&&label.length>0&&reveal>=0&&reveal<s.sec,'演示轨名称、入场时间或声音错误 '+key)
   const pcm=new Float32Array((end-origin)*2)
   pcm.origin=origin
   for(const clip of clips){
     check(!stems.has(clip),'分轨重复 '+key)
     stems.set(clip,pcm)
   }
   const trim=clips[0].trimDb??0,rate=clips[0].rate
   check(clips.every(x=>(x.trimDb??0)===trim&&x.rate===rate),'不同推子或倍率请分轨 '+key)
   return {pcm,label,reveal,trim,rate,clips}
 })
 return {rows,from,cue,hz}
}
function peaks(row,hz,from){
 const pcm=row.pcm,bins=[],start=Math.round(from*hz)*2
 for(let i=0;i<126;i++){
   let peak=0
   const edge=t=>start+Math.floor((pcm.length-start)*t/126)
   for(let n=edge(i);n<edge(i+1);n++)peak=Math.max(peak,Math.abs(pcm[n]))
   bins.push(peak)
 }
 check(bins.some(p=>p>0),'演示窗口内没有声音 '+row.label)
 return bins
}
export function drawEditor(s,t,{c,text,box,accent}){
 const {rows,from,cue,hz}=s.timeline
 const left=202,width=441,y=713,step=Math.min(111,225/rows.length)
 const x=sec=>left+width*clamp((sec-from)/(s.sec-from))
 const now=x(t)
 box(32,647,656,309,22,'#0b111b')
 text(s.editor.label||'声音分轨',679,28,'#ecf2ff',52,405,'left')
 text(t<from?'对齐动作':'试听中',679,23,accent,636,170,'right')
 for(const [i,row] of rows.entries()){
   const top=y+i*step,height=step-9,mid=top+height/2
   const col=[accent,'#71e4d9','#b3bfff'][i]
   box(left,top,width,height,8,'#1c293a')
   if(t<row.reveal)continue
   const progress=clamp((t-row.reveal)/.68)
   const db=row.trim*Math.min(1,progress*1.15)
   row.bins??=peaks(row,hz,from)
   text(row.label,mid-14,24,col,51,139,'left')
   const value=(row.rate!==1?row.rate+' ×':'')+(row.rate===1||row.trim?' '+Math.round(db)+' dB':'')
   text(value,mid+14,21,'#eef4ff',51,128,'left')
   for(const clip of row.clips){
     const begin=x(clip.start-s.start),finish=x(clip.start+clip.len-s.start)
     if(finish>begin)box(begin,top,finish-begin,height,7,col+'26')
   }
   for(const [b,v] of row.bins.entries()){
     if(!v)continue
     const px=left+b*3.5,h=Math.min(height-5,3+(height-9)*Math.sqrt(v*10**((db-row.trim)/20)))
     box(px,mid-h/2,2.6,h,1,px<=now?col:col+'ba')
   }
   if(row.trim){
     const yy=top+8+(-db/36)*(height-16)
     box(left,yy,width,2,1,col)
     box(left+width-26,yy-6,13,13,6,col)
   }
 }
 box(x(cue),702,3,step*rows.length+1,1,'#ffcf69')
 if(t>=from){
   box(now,701,3,step*rows.length+4,1,'#ffffff')
   box(now-5,699,13,10,3,'#ffffff')
 }
}
