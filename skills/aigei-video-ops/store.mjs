import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {root,check,read,stamp} from '../aigei-video/lib/delivery.mjs'
import {atomic,digest} from '../aigei-video/lib/batch-state.mjs'
import {describe,keyOf} from './templates.mjs'
import '../../library/assets/ops-metrics.js'
const {normalize,measure,decision,stages}=globalThis.opsMetrics
const optional=(f,otherwise)=>fs.existsSync(f)?read(f):otherwise
const str=(s,n=180)=>{check(typeof s==='string'&&s.trim()&&s.length<=n,'请填写完整内容，最长 '+n+' 字');return s.trim()}
export const dataDir=path.join(root,'library/data')
export function files(base=root){
  const dir=path.join(base,'library/data'),work=path.join(base,'work')
  const topicsFile=path.join(dir,'topics.json'),reportFile=path.join(dir,'ops-report.json')
  function state(){
    const catalog=fs.readFileSync(path.join(dir,'catalog.js'),'utf8')
    const {movies,updated}=JSON.parse(catalog.slice(catalog.indexOf('=')+1).trim().replace(/;$/,''))
    const topics=optional(topicsFile,[]),supplements=optional(path.join(dir,'topic-history.json'),{})
    const plans=fs.readdirSync(work).filter(x=>/^ops-[a-f0-9]{12}$/.test(x)).map(x=>optional(path.join(work,x,'plan.json'),null)).filter(Boolean).sort((a,b)=>b.created.localeCompare(a.created))
    const report=optional(reportFile,null)
    const versions=new Map(), templates=new Map()
    const entries=movies.map(m=>{
      const extra=supplements[m.id]
      const ad=report?.items[m.item]
      const category=ad?.category||m.category,format=ad?.format||m.format||'试片'
      const t=describe(category,format)
      templates.set(t.key,t)
      const group=m.group||m.id
      versions.set(group,(versions.get(group)||0)+1)
      return {id:m.id,group,name:m.name,title:m.title,poster:m.poster,scene:m.scene||extra?.scene||'',product:m.product||extra?.product||'',
        derived:!!extra,topic:m.topic,item:m.item,format,category,key:t.key,batch:m.batch,status:m.status,date:m.date,latest:m.latestApproved,verdict:m.verdict}
    })
    const history=new Map()
    for(const e of entries){
      const prev=history.get(e.group)
      if(!prev||(!prev.item&&(e.item||(!prev.latest&&e.latest))))history.set(e.group,e)
    }
    const rows=[...history.values()].map(e=>({...e,cuts:versions.get(e.group)}))
    const templateList=[...templates.values()].map(t=>({...t,films:rows.filter(x=>x.key===t.key).length}))
    const byId=new Map(entries.map(e=>[e.id,e]))
    const jobs=plans.flatMap(p=>p.jobs.map(j=>({...j,batch:p.batch})))
    for(const j of jobs){
      const film=byId.get(j.id)||entries.find(e=>e.group===j.id)
      const main=film&&history.get(film.group)
      const dir=path.join(work,j.batch,j.id)
      j.progress=main?.item?'已上线':main?.verdict==='合格'?'已交付':main?.verdict==='需返工'?'需返工':main?'待复核':fs.existsSync(dir)?'制作中':'已排产'
      j.movie=main?.id
    }
    const revision=digest([topics,plans,updated,report?.range,report?.trackEnd])
    return {updated,revision,templates:templateList,rows,topics,jobs,plans,report}
  }
  function snapshot(){
    const s=state(),file=path.join(dir,'ops-data.js'),tmp=file+'.'+randomUUID()+'.tmp'
    fs.writeFileSync(tmp,'window.AIGEI_OPS='+JSON.stringify(s)+';\n')
    fs.renameSync(tmp,file)
    return s
  }
  function saveReport(r){atomic(reportFile,r);return snapshot()}
  function mutate(input){
    const s=state()
    check(input.revision===s.revision,'数据已更新，请刷新后再操作')
    if(input.action==='topic'){
      const id=input.id||'T-'+randomUUID().slice(0,8)
      const old=s.topics.find(x=>x.id===id)
      check(!input.id||old,'选题不存在')
      check(!s.jobs.some(j=>j.topicId===id),'已排产选题请另建新版本')
      const t=s.templates.find(x=>x.key===input.key)
      check(t&&t.mode!=='仅供参考','请选择已收录的制片方法')
      const source=input.source||''
      check(!source||s.rows.some(x=>x.id===source),'找不到对照片')
      const topic={id,key:t.key,name:str(input.name,80),scene:str(input.scene,80),product:str(input.product,80),
        version:str(input.version,32),reason:str(input.reason,350),test:str(input.test,260),source,paused:!!input.paused}
      check(normalize(topic.name),'选题名须含文字或数字')
      const same=x=>normalize(x.name)===normalize(topic.name)
      check(!s.topics.some(x=>x.id!==id&&same(x)&&x.key===topic.key&&normalize(x.version)===normalize(topic.version)),'同一模板下已有同名同版本选题')
      check(source||!s.rows.some(x=>x.key===topic.key&&same(x)),'片库有同名成片，请选对照片并填写改版依据')
      if(old)Object.assign(old,topic)
      else s.topics.unshift(topic)
      atomic(topicsFile,s.topics)
    }else if(input.action==='plan'){
      const plan=makePlan(s,input)
      const folder=path.join(work,plan.batch)
      fs.mkdirSync(folder)
      atomic(path.join(folder,'plan.json'),plan)
    }else throw Error('不支持的操作')
    return snapshot()
  }
  return {state,snapshot,saveReport,mutate}
}
export function makePlan(s,{ids,stage='D3',platform='all',note}){
  check(Array.isArray(ids)&&ids.length&&new Set(ids).size===ids.length,'需要选择不重复的选题')
  const r=s.report
  check(r&&stages.includes(stage)&&(platform==='all'||r.platforms.some(x=>x.code===platform)),'请先同步报表并选择观察范围')
  const batch='ops-'+randomUUID().replaceAll('-','').slice(0,12)
  const jobs=ids.map((topicId,i)=>{
    const a=s.topics.find(x=>x.id===topicId)
    check(a&&!a.paused&&!s.jobs.some(j=>j.topicId===topicId),'选题不可重复排产或已暂停')
    const t=s.templates.find(x=>x.key===a.key)
    check(t?.mode==='常规','试拍和历史参考不进入常规派工')
    const id=batch+'-'+String(i+1).padStart(2,'0')
    const ad=r.groups[t.key],ref=s.rows.find(x=>x.id===a.source)
    const evidence=ad?measure(ad,platform,stage):null
    const n=s.rows.filter(x=>x.key===t.key&&measure(r.items[x.item],platform,stage).samples>0).length
    return {id,topicId,name:a.name,version:a.version,category:t.category,format:t.format,template:t.template,guide:t.guide,
      scene:a.scene,product:a.product,reason:a.reason,test:a.test,source:a.source,sourceItem:ref?.item,
      reference:ref?.item&&r.items[ref.item]?measure(r.items[ref.item],platform,stage):null,
      evidence,sampledItems:n,assessment:decision(ad,platform,stage,r,n),
      directory:'work/'+batch+'/'+id,delivery:{id,batch,name:a.name,category:t.category,format:t.format,scene:a.scene,product:a.product,topic:a.name}}
  })
  return {batch,created:stamp(Date.now()),note:str(note,500),range:r.range,trackEnd:r.trackEnd,platform,stage,
    threshold:r.threshold,hasGap:r.hasGap,scope:'排除内部测试 · 仅排产，未授权制作与发布',jobs}
}
