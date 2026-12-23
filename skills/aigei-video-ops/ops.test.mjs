import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {read} from '../aigei-video/lib/delivery.mjs'
import {seedDemo} from './demo.mjs'
import {files,makePlan} from './store.mjs'
import {prepare} from './prepare.mjs'
const {measure,decision,suggest,similarity}=globalThis.opsMetrics
test('样本不足、尚未到期、零互动、不同平台和对照边界',()=>{
  const sample=(n,v)=>({external:{douyin:{approved:20,approvedUsers:8,D7:{eligible:20,samples:n,interactions:v}}}})
  const report={threshold:15,total:sample(40,30)}
  const result=(a,n=2)=>decision(a,'douyin','D7',report,n)
  assert.equal(measure(sample(0,0),'douyin','D7').mean,null)
  assert.equal(measure(sample(2,0),'douyin','D7').mean,0)
  assert.equal(result(sample(0,0)),'无读数')
  assert.equal(result(sample(2,4)),'样本少')
  assert.equal(result(sample(20,19),1),'补充样本')
  assert.equal(result(sample(20,19)),'复核后扩量')
  assert.equal(result(sample(20,4)),'检查改版')
  assert.equal(result(sample(30,4)),'对照样本少')
  assert.equal(decision(sample(20,19),'xhs','D7',report,2),'无通过记录')
  assert.equal(decision(sample(20,19),'douyin','D3',report,2),'待到期')
  assert.ok(similarity('游戏 · 打击声','游戏打击声')===1)
})
test('隔离目录中验证选题、快照、排产、分镜和交付回填',t=>{
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'aigei-ops-'))
  t.after(()=>fs.rmSync(base,{recursive:true,force:true}))
  const data=path.join(base,'library/data')
  seedDemo(base)
  const db=files(base)
  let s=db.snapshot()
  const change=payload=>{s=db.mutate({...payload,revision:s.revision})}
  const testTopic={action:'topic',name:'对照修改',version:'V2',key:'MCP / MCP 游戏',scene:'游戏',product:'音效',reason:'实测',test:'同场景只改开场'}
  const previous=s.revision
  change(testTopic)
  assert.throws(()=>db.mutate({...testTopic,revision:previous}),/刷新/)
  assert.throws(()=>change(testTopic),/同名/)
  const a=s.topics[0].id
  change({...testTopic,id:a,paused:true})
  assert.equal(suggest(s,'all','D3',1).length,0)
  change({...testTopic,id:a})
  change({...testTopic,key:'配乐 / 三首配乐对比',name:'配乐测试'})
  const b=s.topics[0].id
  change({...testTopic,key:'创意试拍 / 声音接力',name:'未启用'})
  assert.throws(()=>makePlan(s,{ids:[s.topics[0].id],note:'测试'}),/试拍/)
  assert.equal(suggest(s,'all','D3',5).length,2)
  const action={action:'plan',ids:[a,b],stage:'D3',platform:'all',note:'测试'}
  assert.throws(()=>change({...action,ids:[a,a]}),/不重复/)
  change(action)
  assert.throws(()=>change(action),/重复/)
  const p=s.plans[0],j=p.jobs[0],dir=path.join(base,'work',p.batch)
  assert.equal(s.jobs[0].progress,'已排产')
  prepare(p,base)
  assert.equal(db.state().jobs[0].progress,'制作中')
  const batch=read(path.join(dir,'batch.json'))
  assert.equal(batch.jobs.length,1)
  const story=path.join(base,batch.jobs[0].story)
  assert.equal(read(story).delivery.id,j.id)
  assert.equal(read(path.join(dir,p.jobs[1].id,'brief.json')).topicId,b)
  fs.writeFileSync(story,'{"test":1}')
  prepare(p,base)
  assert.equal(read(story).test,1)
  const file=path.join(data,'catalog.js')
  const set=x=>fs.writeFileSync(file,'window.AIGEI_MOVIES='+JSON.stringify({movies:[{...j.delivery,verdict:'合格',...x}]})+';')
  set({status:'试片'})
  assert.equal(db.state().jobs[0].progress,'已交付')
  set({status:'已上线',item:123})
  assert.equal(db.snapshot().jobs[0].progress,'已上线')
  assert.deepEqual(db.state().plans[0],p)
})
