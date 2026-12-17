import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {root,local,read,sha,check,stamp} from './lib/delivery.mjs'
import {openStory,prepare,write} from './lib/story-input.mjs'
import {captureScene,captureSearch} from './lib/model-shots.mjs'
import {manjuVoice,synthesizeDoubaoLine} from './lib/tts-doubao.mjs'
import {ffmpeg,loadEnv} from './lib/env.mjs'
import {decodeAudioToFloat32Stereo as decode} from './lib/audio-util.mjs'
import {inspectApplication,reviewApplication} from './lib/model-review.mjs'

const [mode,...args]=process.argv.slice(2)
const day=()=>stamp(Date.now()).slice(0,10)
const relative=(dir,f)=>path.relative(dir,f).replaceAll('\\','/')
const relStory=dir=>relative(root,path.join(dir,'story.json'))
function searchTerms(ctx){
 const shot=ctx.j.shots.find(s=>s.role==='source')
 return shot.show.map(x=>{
   const url=new URL(ctx.j.assets[x.key].url)
   check(url.origin==='https://www.aigei.com'&&url.pathname==='/s'&&url.searchParams.get('type')==='3d','需爱给网 3D 真实结果页')
   return url.searchParams.get('q')
 })
}
function inventory(folder){
 const rows=[]
 for(const p of fs.globSync('*/ads/*/story.json',{cwd:local('work',folder)})){
   const file=folder+'/'+p.replaceAll('\\','/')
   try{
     const ctx=reference(file)
     const [empty,,action]=ctx.j.shots
     const [q]=searchTerms(ctx)
     rows.push({keyword:q,story:file,empty:empty.show[0].key,action:action.show[0].key})
   }catch(e){console.error(file,e.message)}
 }
 console.log(JSON.stringify(rows,null,2))
}
function reference(file){
 const ref=openStory(file)
 check(ref.j.template==='model-application','需要项目应用模板')
 inspectApplication(ref.j)
 return ref
}
function init(sample,folder){
 const ref=reference(sample),dir=local('work',folder),id=path.basename(dir)
 check(/^[\w-]{1,50}$/.test(id),'目录末级用作品编号')
 check(!fs.existsSync(dir),'为保留已有工作，请用新目录')
 const {shots,delivery}=ref.j
 const lines=shots.slice(0,3).map(({title,line,text})=>({title,line,text}))
 fs.mkdirSync(dir,{recursive:true})
 write(path.join(dir,'job.json'),{sample,sampleHash:sha(ref.manifest),catalogChecked:'',keyword:'',delivery:{...delivery,id,batch:'',name:'',title:'',scene:'',topic:'',tags:'',review:'review.md'},lines,scene:null})
 console.log('请填写',folder+'/job.json','并核实片尾，设置 catalogChecked')
}

async function build(dir,job){
 const ref=reference(job.sample)
 check(job.sampleHash===sha(ref.manifest),'样片脚本变化，请重新核对片尾')
 const {delivery,lines,keyword}=job
 check(job.catalogChecked===day(),'请核实模型库当前数量及片尾，更新 catalogChecked 为 '+day())
 check(delivery.id===path.basename(dir)&&delivery.review==='review.md'&&Object.values(delivery).every(x=>typeof x==='string'&&x.trim()),'请填全交付信息，编号与目录一致')
 check(lines.length===3&&lines.every(l=>[l.title,l.line,l.text].every(x=>x?.trim())),'需要三组标题、字幕和口播')
 check(keyword?.trim()&&lines[1].text.includes('爱给网')&&lines[1].text.includes(keyword),'第二句应讲清爱给网和搜索词')
 check(new Set(lines.map(l=>l.text.replace(/[\s\p{P}]/gu,''))).size===3,'三句口播有重复')
 const cache=relative(root,path.join(dir,'..','model-cache'))
 const j=structuredClone(ref.j)
 j.delivery=delivery
 j.assets={}
 const used=new Map()
 function put(key,asset,source=dir){
   const a=structuredClone(asset)
   check(a,'找不到素材 '+key)
   for(const field of ['file','pattern','evidence'])if(a[field])a[field]=relative(dir,path.resolve(source,a[field]))
   check(!j.assets[key]||JSON.stringify(j.assets[key])===JSON.stringify(a),'命名冲突 '+key)
   j.assets[key]=a
 }
 function inherit(k,from=ref){
   put(k,from.j.assets[k],from.dir)
   used.set(k,{story:relative(root,from.manifest),key:k})
 }
 inherit(j.font)
 if(j.bed)inherit(j.bed.key)
 for(const s of j.shots.slice(-3)){
   inherit(s.voice)
   for(const x of s.show)inherit(x.key)
 }
 const src=job.footage?openStory(job.footage.story):ref
 const [before,search,apply,after]=j.shots
 for(const [i,s] of [before,search,apply].entries()){
   const {text,title,line}=lines[i]
   Object.assign(s,{text,title,line,note:''})
   delete s.seconds
   const k=s.voice
   const existing=[src,ref].find(t=>t.j.assets[k]?.text===text)
   if(existing){inherit(k,existing);continue}
   const rec=path.join(dir,'speech-'+i+'.json')
   if(mode==='voice'){
     const env=loadEnv()
     const v=await synthesizeDoubaoLine({text,...manjuVoice(i+1),apiKey:env.doubaoApiKey,modelId:env.doubaoModelId,ffmpegPath:env.ffmpegPath,cacheDir:path.join(root,'work/tts_cache')})
     write(rec,{text,file:relative(dir,v.path),sha256:sha(v.path),profile:manjuVoice(i+1),checked:false})
   }
   check(fs.existsSync(rec),'第 '+(i+1)+' 句需先运行 voice')
   const r=read(rec)
   check(text===r.text&&sha(path.resolve(dir,r.file))===r.sha256,'配音已变化，重新运行 voice')
   put(k,{text,file:r.file,sha256:r.sha256,url:'local:tts/'+r.sha256,license:'豆包 Tina 语音合成',evidence:path.basename(rec)})
 }
 if(mode==='voice')return
 const duration=s=>Math.ceil(((s.lead??.12)+decode(ffmpeg,path.resolve(dir,j.assets[s.voice].file)).durationSec+(s.tail??.38))*30)
 const n=duration(apply),first=duration(before)
 let a,b
 if(job.scene){
   const [background,action]=await captureScene(cache,job.scene)
   a='sceneEmpty';b='sceneAction'
   put(a,{...background,license:'母版渲染，须核验源工程'})
   put(b,{...action,license:'母版与主体渲染，须核验源工程及模型'})
 }else{
   check(job.footage?.empty&&job.footage.action,'请给 scene 或 footage 的空场和加模序列')
   a=job.footage.empty;b=job.footage.action
   inherit(a,src);inherit(b,src)
 }
 const length=j.assets[b].count
 check(j.assets[a].count>=first&&length===240&&n<length,'需要足够的空场帧和 240 帧应用序列，检查口播时长')
 before.show=[{key:a,from:0,to:first-1,realtime:true}]
 apply.show=[{key:b,from:0,to:n-1,realtime:true}]
 Object.assign(after,{title:apply.title,line:apply.line,note:'',seconds:(length-n)/30,show:[{key:b,from:n,to:length-1,realtime:true}]})
 if(job.searchStory||job.footage?.search){
   const recorded=job.searchStory?openStory(job.searchStory):src
   const terms=searchTerms(recorded)
   check(terms.length&&terms.every(q=>q===keyword),'原始网址检索词与本片不符')
   search.show=structuredClone(recorded.j.shots.find(s=>s.role==='source').show)
   for(const x of search.show)inherit(x.key,recorded)
 }else{
   const clip=await captureSearch(cache,keyword)
   put('realSearch',{...clip,license:'爱给网站内实搜画面，须核验结果素材'})
   const last=clip.count-1
   search.show=[{key:'realSearch',from:0,to:last-1,weight:1},{key:'realSearch',from:last,to:last,weight:2}]
 }
 inspectApplication(j)
 const manifest=path.join(dir,'story.json')
 const existing=fs.existsSync(manifest)
 if(existing){
   check(JSON.stringify(read(manifest))===JSON.stringify(j),'请在新版本目录运行，保留旧稿和旧凭证')
 }else{
   check(!fs.existsSync(path.join(dir,'rights.json')),'已有授权文件，请用新目录')
   write(manifest,j)
 }
 const ctx=openStory(relStory(dir))
 try{
   prepare(ctx,true)
 }catch(err){
   // A failed draft must not prevent a retry once the missing source has been fixed.
   if(!existing&&fs.readFileSync(manifest,'utf8')===JSON.stringify(j,null,2))fs.unlinkSync(manifest)
   throw err
 }
 write(ctx.at('origins.json'),{jobHash:sha(ctx.at('job.json')),storyHash:sha(manifest),sources:Object.fromEntries(used)})
 console.log('核实本片用料后填写 rights.json 和 review.md。待审草稿不自动签字。')
}

function run(dir){
 const ctx=openStory(relStory(dir))
 const origins=read(ctx.at('origins.json'))
 check(origins.jobHash===sha(ctx.at('job.json'))&&origins.storyHash===sha(ctx.manifest),'配置或脚本有变动，请重新 prepare')
 inspectApplication(ctx.j)
 const invoke=action=>execFileSync(process.execPath,['skills/aigei-video/story.mjs',action,relStory(dir)],{cwd:root,encoding:'utf8',maxBuffer:2e6,windowsHide:true})
 if(mode==='check'){console.log(invoke('check').trim());return}
 check(fs.statSync(ctx.at('review.md')).size>0,'缺少审稿记录')
 const receipt=ctx.at('render-result.json')
 if(!fs.existsSync(receipt)){
   const output=invoke('render')
   const row=JSON.parse(output.trim().split(/\r?\n/).at(-1))
   write(receipt,{...row,storyHash:sha(ctx.manifest),rightsHash:sha(ctx.at('rights.json'))})
 }
 const result=read(receipt)
 check(result.storyHash===sha(ctx.manifest)&&result.rightsHash===sha(ctx.at('rights.json')),'已出片后输入发生变化，需新版本')
 reviewApplication(result.delivery)
}

async function main(){
 if(mode==='init'&&args.length===2)return init(...args)
 if(mode==='inventory'&&args.length===1)return inventory(args[0])
 check(['voice','prepare','check','render','review','audit'].includes(mode)&&args.length,'用法 model3d.mjs inventory 批次目录 | init 样片story.json 新目录 | voice/prepare/check/render 作业目录... | audit story.json... | review delivery.json...')
 const ids=new Set()
 for(const arg of args){
   try{
     const file=local('work',arg)
     if(mode==='review'){reviewApplication(arg);continue}
     if(mode==='audit'){reference(arg);console.log('结构符合',arg);continue}
     const job=read(path.join(file,'job.json'))
     const id=job.delivery.id.toLowerCase()
     check(!ids.has(id),'本批编号重复 '+id)
     ids.add(id)
     if(mode==='voice'||mode==='prepare')await build(file,job)
     else run(file)
   }catch(e){
     console.error(arg,e.message)
     process.exitCode=1
     if(mode==='voice')break
   }
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
