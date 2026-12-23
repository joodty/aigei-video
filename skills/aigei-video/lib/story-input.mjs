import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {root,local,read,sha,check,sources} from './delivery.mjs'
import {manjuVoice,synthesizeDoubaoLine} from './tts-doubao.mjs'
import {loadEnv} from './env.mjs'

export const kinds={
 'content-tutorial':['hook','step','source','apply','result','cta'],
 ...Object.fromEntries(Array.from({length:9},(_,i)=>['creative-0'+(i+1),['hook','step','result','cta']])),
 'model-find':['hook','library','search','select','preview','turn','detail','cta'],
 'model-tutorial':['hook','source','step','result','cta'],
 'model-application':['before','source','apply','after','cta'],
 'mcp-game':['hook','connect','prompt','selection','demo','cta'],
 'mcp-manju':['hook','connect','prompt','selection','demo','cta']
}
export const write=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj,null,2))
const signature=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function resolveInput(dir,f){
 check(typeof f==='string'&&f.trim()&&!/^(\\\\|\/\/)/.test(f),'请提供本地文件')
 const x=path.resolve(dir,f)
 check(fs.statSync(x).isFile()&&fs.statSync(x).size,'文件为空 '+x)
 return x
}
export function openStory(file){
 const manifest=local('work',file),dir=path.dirname(manifest),j=read(manifest)
 const id=j.delivery?.id
 check(/^[a-zA-Z0-9_-]{1,50}$/.test(id)&&typeof id==='string','缺少合法交付编号')
 check(j.delivery.scope?.trim()&&j.delivery.review&&j.delivery.name,'缺少范围、作品名或审片依据')
 const order=kinds[j.template]
 check(Array.isArray(order)&&Array.isArray(j.shots)&&j.shots.length,'未知模板或镜头为空')
 let last=-1
 for(const s of j.shots){
   const i=order.indexOf(s.role)
   check(i>=0&&(i===last+1||i===last),'镜头缺失或顺序错误 '+s.role+'，预期 '+order.join(' → '))
   last=i
   check(s.title?.trim()&&s.line?.trim(),'缺少镜头标题或解说 '+s.role)
   check(!s.seconds||Number.isFinite(s.seconds)&&s.seconds>0,'时长错误')
   if(s.voice)check(typeof s.voice==='string'&&s.text?.trim(),'配音必须配台词')
 }
 check(last===order.length-1,'缺少收尾')
 const tutorial=j.template==='content-tutorial'
 if(tutorial||j.template.startsWith('creative-')){
   check(j.delivery.product?.trim()&&j.delivery.format?.trim(),'请填写片头产品和创意名称')
   const first=j.shots[0],lastShot=j.shots.at(-1)
   if(tutorial){
     check(j.shots.some(s=>s.role==='source'&&s.voice&&s.text.includes('爱给网')),'教程找素材时需要口播爱给网')
     check(lastShot.voice&&j.shots.filter(s=>s.role==='cta').length===1,'教程末尾保留一次创作邀请')
     const result=j.shots.filter(s=>s.role==='result')
     check(result.every(s=>!s.voice),'完整效果段不放旁白')
     if(j.delivery.product==='音效')check(result.some(s=>s.sounds?.length||s.events),'完整效果段缺少实际音效')
   }else{
     check(first.voice&&first.text.slice(0,10).includes('爱给网')&&lastShot.voice,'检查首句品牌和片尾口播')
     check(j.shots.filter(s=>s.role==='hook').length===1&&j.shots.filter(s=>s.role==='cta').length===1,'避免重复开场或收尾')
   }
   for(const s of j.shots){
     check(!/本地试片|创意试拍|未发布|已试片/.test([s.text,s.line,s.title,s.note].join(' ')),'画面或旁白含内部状态')
     if(!s.voice)check(s.seconds>0,'无口播的展示段要写时长')
   }
 }
 const mcp=j.template.startsWith('mcp-')
 if(mcp){
   for(const role of order)check(j.shots.filter(s=>s.role===role).length===1,'MCP 阶段重复 '+role)
   check(j.shots.every(s=>s.role==='demo'?!s.voice:s.voice),'MCP 示范独立试听，其余阶段各有一句完整口播')
   check(j.shots.find(s=>s.role==='prompt').text.length>=6,'指令不完整')
 }
 check(j.assets&&j.font&&j.shots.some(s=>s.voice),'缺少素材、字体或配音')
 return {dir,j,id,mcp,manifest,at:f=>path.join(dir,f)}
}

// 显式调用时才合成，按段缓存，配音与文字一并写到新的任务草稿。
export async function voice(ctx,paused=()=>false){
 const {dir,j,at}=ctx,env=loadEnv()
 let segment=0,cached=0
 for(const s of j.shots){
  if(!s.voice)continue
  check(!paused(),'批次暂停，未合成下一句')
  segment++
  const old=j.assets[s.voice]
  if(old?.text===s.text&&old.file&&fs.existsSync(path.resolve(dir,old.file))&&
    (!old.sha256||sha(path.resolve(dir,old.file))===old.sha256)){cached++;continue}
  const x=await synthesizeDoubaoLine({text:s.text,...manjuVoice(segment),apiKey:env.doubaoApiKey,
    modelId:env.doubaoModelId,ffmpegPath:env.ffmpegPath,cacheDir:path.join(root,'work/tts_cache')})
  if(x.cached)cached++
  j.assets[s.voice]={file:path.relative(dir,x.path).replaceAll('\\','/'),text:s.text,url:'local:tts/'+sha(x.path),
    license:old?.license||'',evidence:old?.evidence||''}
 }
 write(at('voiced.json'),j)
 console.log(ctx.id,'已生成 voiced.json，核对服务许可后再整理用料')
 return {segments:segment,cached,generated:segment-cached}
}

export function prepare(ctx,draft=false){
 const {dir,j,at,manifest}=ctx
 const media=new Map(),files=[],pending=[]
 for(const [key,a] of Object.entries(j.assets)){
   check(/^[a-z0-9_-]+$/i.test(key),'素材名只用字母数字下划线和短横线')
   const sequence=a.pattern!==undefined
   let file=a.file,frames
   if(sequence){
     check(!file&&/\{[1-9]\}/.test(a.pattern)&&Number.isInteger(a.first)&&a.first>=0&&Number.isInteger(a.count)&&a.count>0&&a.count<=18000,'检查帧序列 '+key)
     frames=Array.from({length:a.count},(_,i)=>a.pattern.replace(/\{([1-9])\}/,(_,w)=>String(a.first+i).padStart(+w,'0')))
     const reel=frames.map(f=>({file:f,sha256:sha(resolveInput(dir,f))}))
     file='frames-'+key+'.json'
     if(draft)write(at(file),reel)
     else check(signature(reel)===signature(read(at(file))),'原始帧变化 '+key)
   }
   const source=resolveInput(dir,file)
   const rec={key,file,sha256:sha(source),url:a.url,license:a.license}
   if(a.sha256)check(a.sha256===rec.sha256,'原文件与来源记录不符 '+key)
   if(a.evidence)resolveInput(dir,a.evidence)
   files.push(rec)
   pending.push({...rec,author:a.author||'',checkedAt:'',evidence:a.evidence||'',scope:j.delivery.scope,freeCommercialAd:false,thirdPartyCleared:false,attribution:'',credit:''})
   media.set(key,{...a,source,frames:frames?.map(f=>path.resolve(dir,f))})
 }
 const take=k=>{check(media.has(k),'未声明素材 '+k);return media.get(k)}
 take(j.font)
 for(const s of j.shots){
   if(s.voice)check(take(s.voice).text===s.text,'口播与文本不一致 '+s.voice)
   if(s.role==='selection'){
     check(s.cards?.length>0&&s.cards.length<=5,'素材卡数量应在 1 到 5 之间')
     for(const k of s.cards){const a=take(k);check(a.title&&a.author,'缺少真实素材名或作者 '+k)}
   }else if(s.role!=='prompt'){
     check(s.show?.length,'缺少实拍或实录 '+s.role)
     for(const shot of s.show){
       const a=take(shot.key)
       if(a.frames){
         const from=shot.from??0,to=shot.to??a.frames.length-1
         check(Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>=from&&to<a.frames.length,'画面越界 '+shot.key)
       }
       if(shot.crop)check(shot.crop.length===4&&shot.crop.every(Number.isFinite)&&shot.crop[0]>=0&&shot.crop[1]>=0&&shot.crop[2]>0&&shot.crop[3]>0,'裁区错误')
     }
   }
   if(s.events){take(s.events.key); for(const cue of Object.values(s.events.map))take(cue.key)}
   for(const x of s.sounds||[])take(x.key)
 }
 if(j.bed)take(j.bed.key)
 if(ctx.mcp){
  const {cards}=j.shots.find(s=>s.role==='selection'),demo=j.shots.find(s=>s.role==='demo')
  const used=new Set([...(demo.sounds||[]),...Object.values(demo.events?.map||{})].map(c=>c.key))
  check(cards.every(k=>used.has(k))&&[...used].every(k=>cards.includes(k)),'素材卡与试听用料不一致')
  check(!j.bed&&demo.dry>=0&&demo.seconds-demo.dry>=8,'MCP 示范要留满 8 秒，不能混入全片底乐')
 }
 if(draft){
   write(at('sources.json'),{files})
   write(at('rights-draft.json'),pending)
   console.log(ctx.id,files.length,'项，生成核对草稿，未批准授权或制作成片')
   return
 }
 const rights=read(at('rights.json'))
 for(const file of files){
   const r=rights.find(x=>x.key===file.key)
   check(r&&r.file===file.file&&r.url===file.url&&r.sha256===file.sha256&&r.license===file.license&&r.scope===j.delivery.scope&&r.evidence===take(r.key).evidence,'核验文件或范围不符 '+file.key)
 }
 const credit=sources(manifest,files)
 return {...ctx,take,files,credit}
}
