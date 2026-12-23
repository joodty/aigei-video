import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {root,local,check,read,sha,inspect} from './delivery.mjs'
import {openStory,prepare,voice,kinds} from './story-input.mjs'
import {verifyReview,verifySamples} from './self-review.mjs'
import {qualityVersion} from './quality.mjs'
import {digest,select,pool,stopReason} from './batch-state.mjs'

const skill=path.join(root,'skills/aigei-video')
export const previewScope='爱给网内部创意测试，仅限本地审片。不得外发、登记或发布，听审及渠道授权另行复核。'
const scripts=['story.mjs','lib/story-input.mjs','lib/story-audio.mjs','lib/story-picture.mjs','lib/tutorial-editor.mjs','lib/audio-util.mjs','package-lock.json'].filter(f=>fs.existsSync(path.join(skill,f)))
const relative=f=>path.relative(root,f).replaceAll('\\','/')

export function loadBatch(manifest){
  const j=read(local('work',manifest))
  check(Array.isArray(j.jobs)&&j.jobs.length,'批次清单 jobs 不能为空')
  const inputs=j.jobs.map(job=>{
    const dir=path.dirname(local('work',job.story))
    let ctx,problem
    try{ctx=openStory(job.story)}
    catch(e){
      check(typeof job.id==='string'&&/^[a-zA-Z0-9_-]{1,50}$/.test(job.id)&&Object.hasOwn(kinds,job.template),
        job.story+' '+e.message+'。缺少合法的 id 和 template，无法安全确定首条')
      problem=e
    }
    const id=ctx?.id??job.id,template=ctx?.j.template??job.template
    check((!job.id||id===job.id)&&(!job.template||template===job.template),'作业与批次编号或模板不符 '+job.story)
    const layout=template+'@'+(job.layout||'default')
    check(/^[\p{L}\d_-]{1,60}$/u.test(job.layout??'default'),'版式名只用文字、数字、短横线或下划线')
    check(!job.at||Array.isArray(job.at)&&job.at.every(t=>Number.isFinite(t)&&t>=0),'补看片段时间无效')
    return {id,ctx,problem,dir,layout,story:job.story,at:job.at||[]}
  })
  for(const k of ['id','dir'])check(new Set(inputs.map(v=>v[k].toLowerCase())).size===inputs.length,'批次重复 '+k)
  return inputs
}

function snapshot(dir){
  const versions=scripts.map(f=>[f,sha(path.join(skill,f))]),key=digest(versions)
  for(const [f,h] of versions){
    const copy=path.join(dir,'versions',key,f)
    fs.mkdirSync(path.dirname(copy),{recursive:true})
    if(!fs.existsSync(copy))fs.copyFileSync(path.join(skill,f),copy,fs.constants.COPYFILE_EXCL)
    check(sha(copy)===h,'制片脚本快照不一致 '+f)
  }
  return key
}
function fingerprint(item,version){
  if(item.problem)throw item.problem
  const {ctx}=item
  const review=path.resolve(ctx.dir,ctx.j.delivery.review)
  const stat=fs.statSync(review,{throwIfNoEntry:false})
  check(stat?.isFile()&&stat.size>0,'出片前请先填写审片依据 '+review)
  const prepared=prepare(ctx)
  const evidence=Object.values(ctx.j.assets).map(a=>sha(path.resolve(ctx.dir,a.evidence)))
  return digest([version,item.layout,ctx.j,prepared.files,evidence,sha(ctx.at('rights.json'))])
}
function paths(rec){
  const m=read(local('work',rec.delivery))
  const folder=path.join(path.dirname(local('work',rec.delivery)),'self-review',m.id,m.sha256.slice(0,16))
  return {m,folder}
}
function intact(rec,item){
  try{
    if(!rec?.delivery||rec.key!==item.key)return false
    const {m}=paths(rec)
    return m.id===item.id&&m.sha256===rec.hash&&sha(local('work',m.video))===rec.hash&&
      sha(local('work',rec.delivery))===rec.manifestHash&&sha(local('work',rec.cover))===rec.coverHash
  }catch{return false}
}
function sampled(rec,item){
  try{
    const {folder}=paths(rec)
    const q=read(path.join(folder,'quality.json')),ob=read(path.join(folder,'observations.json'))
    verifySamples(folder,ob,{id:item.id,sha256:rec.hash,frames:rec.frames})
    return q.id===item.id&&q.frames===rec.frames&&q.sha256===rec.hash&&q.version===qualityVersion&&
      q.ocr?.complete&&item.at.every(t=>ob.extraSeconds.includes(t))
  }catch{return false}
}
// 损坏的片段不能继续使用旧结论。保留整份记录，重新抽样后再做视听复核。
function preserveBrokenSamples(rec,item){
  const {folder}=paths(rec)
  const file=path.join(folder,'observations.json')
  const report=path.join(folder,'quality.json')
  const movie={id:item.id,sha256:rec.hash,frames:rec.frames}
  if(fs.existsSync(report)){
    let q
    try{q=read(report)}catch{}
    if(q?.sha256!==movie.sha256||q.id!==movie.id||q.frames!==movie.frames||!Array.isArray(q.issues))
      fs.renameSync(report,report+'.invalid-'+Date.now())
  }
  if(!fs.existsSync(file))return
  try{verifySamples(folder,read(file),movie)}
  catch{
    const archive=folder+'.invalid-'+Date.now()
    fs.renameSync(folder,archive)
    console.error('旧抽样已留存，重新提取并等待复核',archive)
  }
}
function validated(rec,item){
  const {movie}=inspect(local('work',rec.delivery))
  check(movie.id===item.id&&movie.sha256===rec.hash&&sampled(rec,item),'样片或质检记录发生变化')
  verifyReview(rec.delivery,movie,true)
  return digest([rec.key,rec.hash,rec.manifestHash,rec.coverHash,item.at])
}
function child(name,args){
  return new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[path.join(skill,name),...args],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let out='',err=''
    p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8')
    p.stdout.on('data',s=>{out=(out+s).slice(-12000)})
    p.stderr.on('data',s=>{err=(err+s).slice(-2000)})
    p.on('error',reject)
    p.on('close',code=>code===0?resolve(out.trim()):reject(Object.assign(Error(err.trim()||name+' 退出 '+code),{exitCode:code})))
  })
}

export async function execute(mode,items,store,dir,conc,approval=[]){
  const state=store.read(),valid=new Set(),version=snapshot(dir)
  const errors=[]
  function failure(item,e){
    const reason=stopReason(e)
    if(reason)store.pause(reason)
    const message=reason?reason.kind:e.message.slice(0,500)
    errors.push(item.id);store.log('error',{id:item.id,message})
    console.error(item.id,message)
  }
  // 单条缺料不能让其他版式停产，首条缺料时也不能自动把下一条升成首条。
  const approved={}
  const pilots=new Set()
  for(const item of items){
    const pilot=!pilots.has(item.layout)
    pilots.add(item.layout)
    if(!pilot&&(!approved[item.layout]||mode==='approve'))continue
    if(mode==='approve'&&approval[0]!==item.id)continue
    const rec=state.items[item.id]
    try{
      item.key=fingerprint(item,version)
      if(intact(rec,item)&&sampled(rec,item))valid.add(item.id)
    }catch(e){failure(item,e)}
    if(!pilot)continue
    const old=state.approved[item.layout]
    if(mode==='approve'&&item.id===approval[0]){
      check(valid.has(item.id)&&rec.hash===approval[1],'请核对当前首条完整 SHA-256 与质检记录')
      state.approved[item.layout]=validated(rec,item)
      store.save(state);store.log('approve',{layout:item.layout,id:item.id,hash:rec.hash})
      console.log('已放行版式',item.layout);return
    }
    if(mode==='preview'&&valid.has(item.id)&&approval.length===2&&approval[0]===item.id&&approval[1]===rec.hash){
      const {folder,m}=paths(rec)
      const notes=read(path.join(folder,'observations.json'))
      check(m.status==='试片'&&m.scope===previewScope&&notes.clips.every(c=>c.observation?.trim())&&
        !read(path.join(folder,'quality.json')).issues.length,'首片画面或技术复核未完成')
      approved[item.layout]=item.key
    }
    if(old&&valid.has(item.id)){
      try{if(old===validated(rec,item))approved[item.layout]=item.key}
      catch(e){console.error('首条需再次复核',item.id,e.message)}
    }
  }
  check(mode!=='approve','只接受清单中每个版式的首条编号')
  const plan=select(items,approved,valid)
  for(const item of plan){
    const rec=state.items[item.id]
    console.log(item.id,item.layout,item.pilot?'首条':'后续',!item.key&&item.decision!=='hold'?'缺料':item.decision,
      valid.has(item.id)?rec.delivery+' '+rec.hash:'')
  }
  if(mode==='run'||mode==='preview'){
    const todo=plan.filter(i=>i.key&&i.decision==='run')
    await pool(todo,conc,async item=>{
      const {id,key,story,at}=item
      let rec=state.items[id]
      try{
        if(mode==='preview')check(item.ctx.j.delivery.scope===previewScope,'仅用于本地审片')
        if(!intact(rec,item)){
          const start=Date.now()
          store.log('render-start',{id,key,version})
          const out=await child('story.mjs',['render',story])
          const detail=JSON.parse(out.split('\n').at(-1))
          const delivery=detail.delivery,m=read(local('work',delivery)),cover=detail.dir+'/cover.jpg'
          check(m.id===id&&fingerprint({...item,ctx:openStory(story)},snapshot(dir))===key,'制作期间源文件变动，保留本次输出并暂停该条')
          rec={key,version,delivery,frames:detail.frames,hash:m.sha256,cover,coverHash:sha(local('work',cover)),manifestHash:sha(local('work',delivery))}
          state.items[id]=rec;store.save(state)
          store.log('render-done',{id,...rec,ms:Date.now()-start})
        }
        const start=Date.now()
        preserveBrokenSamples(rec,item)
        await child('deliver.mjs',['--review',...(at.length?['--at='+at.join(',')]:[]),rec.delivery])
        check(sampled(rec,item),'质检或抽样不完整，仅补检，保留成片')
        store.log('sampled',{id,ms:Date.now()-start,hash:rec.hash})
        console.log(id,'待视听复核',rec.delivery,rec.hash)
      }catch(e){failure(item,e)}
    },()=>store.reason())
  }
  if(errors.length)process.exitCode=1
}

// 费用相关操作必须单独调用。每种版式只优先配首条，后续按已放行的清单配。
export async function voices(items,store,dir){
  const state=store.read(),version=snapshot(dir),admitted=new Map()
  for(const item of items){
    if(store.reason())break
    const {layout,ctx,id}=item
    if(admitted.get(layout)===false)continue
    if(item.problem){
      if(!admitted.has(layout))admitted.set(layout,false)
      console.error(id,item.problem.message);process.exitCode=1
      continue
    }
    if(!admitted.has(layout)){
      let approved=false
      if(state.approved[layout]){
        const rec=state.items[id]
        try{
          item.key=fingerprint(item,version)
          approved=intact(rec,item)&&state.approved[layout]===validated(rec,item)
        }catch{console.error(id,'首条有变更，本次仅处理首条配音')}
      }
      admitted.set(layout,approved)
      if(approved)continue
    }
    try{
      const start=Date.now(),metrics=await voice(ctx,store.reason)
      store.log('voiced',{id,...metrics,ms:Date.now()-start})
    }catch(e){
      if(!store.reason())store.pause(stopReason(e)||{kind:'tts-failure'})
      throw Error(id+' 配音停止，请核对额度、网络或输入，未切换音色')
    }
  }
}
