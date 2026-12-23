import fs from 'node:fs'
import path from 'node:path'
import {root,check,read} from '../aigei-video/lib/delivery.mjs'
import {files,makePlan} from './store.mjs'
import {pull} from './report.mjs'
const db=files(),[cmd='review',...args]=process.argv.slice(2)
const print=x=>console.log(JSON.stringify(x,null,2))
const {measure,decision,stages}=globalThis.opsMetrics
async function run(){
  if(cmd==='demo')return (await import('./demo.mjs')).runDemo()
  if(cmd==='serve')return (await import('./server.mjs')).start(db)
  if(cmd==='sync'||cmd==='build'){
    const s=cmd==='sync'?db.saveReport(await pull(...args)):db.snapshot()
    return print({range:s.report?.range,films:s.rows.length,templates:s.templates.length,topics:s.topics.length,jobs:s.jobs.length})
  }
  const s=db.state(),r=s.report
  if(cmd==='topics')return print(s.topics.map(t=>({...t,state:s.jobs.find(j=>j.topicId===t.id)?.progress||(t.paused?'暂停':'候选')})))
  if(cmd==='topic')return print(db.mutate({...read(args[0]),action:'topic',revision:s.revision}).topics.map(x=>x.id))
  if(cmd==='prepare'){
    const p=s.plans.find(x=>x.batch===args[0])
    check(p&&/^ops-[a-f0-9]{12}$/.test(p.batch),'请提供已有排产批次')
    return (await import('./prepare.mjs')).prepare(p,root)
  }
  check(r,'缺少本地报表。演练请用 demo，已接入本机报表服务后用 sync。')
  if(cmd==='brief')return console.log(globalThis.opsMetrics.brief(s))
  const [platform='all',stage='D3',...rest]=args
  check(stages.includes(stage)&&(platform==='all'||r.platforms.some(x=>x.code===platform)),'无效平台或阶段')
  if(cmd==='suggest'){
    const count=Number(rest[0])
    check(Number.isSafeInteger(count)&&count>0,'请填写需要的候选数量')
    const proposed=globalThis.opsMetrics.suggest(s,platform,stage,count)
    return print({range:r.range,platform,stage,requested:count,shortage:count-proposed.length,proposed})
  }
  if(cmd==='preview'||cmd==='plan'){
    const input={platform,stage,note:rest[0],ids:rest.slice(1)}
    return print(cmd==='preview'?makePlan(s,input):db.mutate({...input,action:'plan',revision:s.revision}).plans[0])
  }
  check(cmd==='review','命令为 sync / review / topics / topic / preview / plan / prepare / build / serve')
  const groups=Object.entries(r.groups).map(([key,row])=>{
    const clips=s.rows.filter(e=>e.key===key&&measure(r.items[e.item],platform,stage).samples)
    return {key,...measure(row,platform,stage),sampledFilms:clips.length,assessment:decision(row,platform,stage,r,clips.length),
      sources:clips.map(e=>({id:e.id,item:e.item,name:e.name,...measure(r.items[e.item],platform,stage)}))}
  })
  print({range:r.range,trackEnd:r.trackEnd,hasGap:r.hasGap,platform,stage,threshold:r.threshold,overall:measure(r.total,platform,stage),groups})
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
