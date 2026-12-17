import fs from 'node:fs'
import path from 'node:path'
import {root,probe,sha,check,inspect} from './lib/delivery.mjs'
import {openStory,prepare,voice,write} from './lib/story-input.mjs'
import {score,checkDemo} from './lib/story-audio.mjs'
import {preview,encode} from './lib/story-picture.mjs'

async function run(){
 const [mode,...paths]=process.argv.slice(2)
 check(['voice','prepare','check','preview','render'].includes(mode)&&paths.length,'node skills/aigei-video/story.mjs voice|prepare|check|preview|render work/<作业>/story.json ...')
 const input=paths.map(openStory)
 for(const key of ['id','dir'])check(new Set(input.map(v=>v[key].toLowerCase())).size===paths.length,'本批重复 '+key)
 if(mode==='voice'||mode==='prepare'){
  for(const x of input)mode==='voice'?await voice(x):prepare(x,true)
  return
 }
 // 先核对整批输入，再按单片加载音轨，避免一次持有整批 PCM。
 const batch=input.map(x=>prepare(x))
 for(const current of batch){
  const ctx=score(current)
  const {j,frame,shots,layers,at,id,files,credit}=ctx
  const report={id,template:j.template,frames:frame,seconds:frame/30,shots:shots.map(({role,title,frame,n})=>({role,title,frame,n})),layers}
  if(mode==='check'){console.log(id,'输入、权限凭证与时间轴核对完毕',frame,'帧',report.seconds.toFixed(2),'秒');continue}
  const dir=fs.mkdtempSync(at(mode+'-'))
  const relative=f=>path.relative(root,f).replaceAll('\\','/')
  ctx.saveWav(dir+'/mix.wav')
  const draw=await preview(ctx,dir)
  if(mode==='render'){
   const target=await encode(ctx,draw,dir),qc=probe(target)
   check(qc.frames===frame,'成片帧数不一致')
   report.demo=checkDemo(target,shots)
   report.sha256=qc.sha256
   report.coverSha256=sha(dir+'/cover.jpg')
   // 与 rights.json 同级，沿用已核准素材的相对路径。每次生成独立交付单。
   const deliver=at('delivery-'+path.basename(dir)+'.json')
   const entry={...j.delivery,voice:j.delivery.voice?.trim()||'Tina 老师',status:'试片',title:j.delivery.title+credit,files,video:relative(target),sha256:qc.sha256}
   write(deliver,entry)
   inspect(deliver)
   report.delivery=relative(deliver)
  }
  write(dir+'/qc.json',report)
  console.log(JSON.stringify({id,frames:frame,seconds:report.seconds,dir:relative(dir),delivery:report.delivery,demo:report.demo}))
 }
}
run().catch(e=>{console.error(e.message);process.exitCode=e.exitCode||1})
