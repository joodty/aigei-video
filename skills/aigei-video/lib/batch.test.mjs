import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {createCanvas} from '@napi-rs/canvas'
import {root,read,sha} from './delivery.mjs'
import {select,options,pool,ledger,stopReason} from './batch-state.mjs'
import {request,cachedPage,selectCard,pageView} from './page-cache.mjs'
import {watch} from './batch-watch.mjs'
import {prepareReview} from './self-review.mjs'
import {kinds} from './story-input.mjs'
import {init} from './batch-init.mjs'
import {loadBatch} from './batch-run.mjs'

function temp(t){
  const parent=path.join(root,'work')
  fs.mkdirSync(parent,{recursive:true})
  const dir=fs.mkdtempSync(path.join(parent,'batch-test-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  return dir
}
test('批次按版式独立首审，变更首片或丢失产物须再次核验',()=>{
  const jobs=[{layout:'x',id:'a',key:'v1'},{layout:'y',id:'b',key:'v2'},{layout:'x',id:'c',key:'v3'}]
  const decisions=(ok,done)=>select(jobs,ok,new Set(done)).map(x=>x.decision)
  assert.deepEqual(decisions({},[]),['run','run','hold'])
  assert.deepEqual(decisions({x:'v1'},['a']),['reuse','run','run'])
  assert.deepEqual(decisions({x:'v1'},['a','b','c']),['reuse','reuse','reuse'])
  assert.deepEqual(decisions({x:'v1'},[]),['run','run','hold'])
  jobs[0].key='v4'
  assert.equal(decisions({x:'v1'},['a'])[2],'hold')
  assert.equal(Object.keys(kinds).filter(x=>x.startsWith('creative-')).length,9)
})
test('并发参数不作为片号，拒绝多余和错误选项',()=>{
  assert.deepEqual(options(['run','--conc=3','work/test.json']),{positional:['run','work/test.json'],conc:3})
  for(const bad of ['--conc=0','--conc=20','--conc=2x','-h'])assert.throws(()=>options([bad]))
  assert.throws(()=>options(['--conc=2','--conc=2']))
})
test('九种清单不覆盖旧作业，缺少首条不能提升同组后续，也不影响另一版式',t=>{
  const dir=temp(t)
  const file=path.relative(root,dir).replaceAll('\\','/')+'/batch.json'
  init(file,['01=2','03=1'])
  assert.throws(()=>init(file,['01=1']))
  const removed=path.join(dir,'01-01/story.json')
  fs.renameSync(removed,removed+'.moved')
  const rows=loadBatch(file)
  assert.ok(rows[0].problem)
  assert.deepEqual(select(rows,{},new Set()).map(r=>r.pilot),[true,false,true])
})
test('桥接运行中继续观察，读取 429 后停取任务，不保存原回执或凭据',async t=>{
  const dir=temp(t),s=ledger(dir)
  let calls=0
  const client={waitForSession:async()=>++calls===1?{status:'timed_out_running'}:{
    status:'error',terminalEvents:[{reason:{error:{message:'429 GoUsageLimitError resets in 2d 20h. private-link'}}}]}}
  await watch([{sessionId:'sid',requestId:'req',afterSeq:20}],s,client,1)
  assert.equal(calls,2)
  assert.equal(s.reason().kind,'quota')
  assert.equal(s.reason().reset,'2d 20h')
  assert.ok(!fs.readFileSync(path.join(dir,'events.jsonl'),'utf8').includes('private-link'))
  const seen=[]
  await pool([1],1,id=>seen.push(id),s.reason)
  assert.deepEqual(seen,[])
  s.resume()
  await pool([1,2,3],1,id=>{seen.push(id);s.pause(stopReason({exitCode:30}))},s.reason)
  assert.deepEqual(seen,[1])
  assert.equal(stopReason({status:429}).kind,'rate-limit')
  assert.equal(stopReason({exitCode:31}).kind,'tts-failure')
  assert.equal(stopReason({status:'timed_out_running'}),null)
})
test('同一批次禁止双跑，正常退出可恢复，JSON 可含 BOM',t=>{
  const dir=temp(t),s=ledger(dir),release=s.lock()
  assert.throws(()=>ledger(dir).lock())
  release()
  ledger(dir).lock()()
  const file=path.join(dir,'demo.json')
  fs.writeFileSync(file,'\ufeff{"version":1}')
  assert.equal(read(file).version,1)
})
test('同词同页命中，错目标和错分类拒绝，图片变更仅补一页',async t=>{
  const dir=temp(t),q=request({keyword:'雨声',target:'https://www.aigei.com/item/a.html'})
  let loads=0
  const url='https://www.aigei.com/s?type=cc_sound&q=雨声'
  const sheet={url,keyword:q.keyword,finalUrl:url,cleanWidth:1440,cleanHeight:2100,
    cards:[{url:q.target,rect:[68,1580,1290,212]}]}
  const load=async()=>{loads++;return {record:sheet,bytes:createCanvas(1440,2100).toBuffer('image/jpeg')}}
  const first=await cachedPage(dir,q,load)
  const second=await cachedPage(dir,q,load)
  assert.equal(second.hit,true)
  assert.equal(loads,1)
  assert.throws(()=>selectCard(sheet,{...q,target:q.target+'x'}))
  assert.throws(()=>selectCard(sheet,{...q,kind:'music'}))
  assert.equal(pageView(sheet,selectCard(sheet,q)).scrollTo,1050)
  fs.writeFileSync(path.join(root,first.sheet.image),'bad')
  await cachedPage(dir,q,load)
  assert.equal(loads,2)
})
test('重叠抽样点也写入记录，保留已有逐段意见',t=>{
  const d=temp(t),movie={id:'unit',frames:72,sha256:'1'.repeat(64)}
  const rel=path.relative(root,d).replaceAll('\\','/')+'/delivery.json'
  const sub=path.join(d,'self-review',movie.id,movie.sha256.slice(0,16))
  fs.mkdirSync(sub,{recursive:true})
  const jpg=path.join(sub,'f0.jpg'),mp4=path.join(sub,'f0.mp4')
  fs.writeFileSync(jpg,'test-still');fs.writeFileSync(mp4,'test-clip')
  const file=path.join(sub,'observations.json')
  fs.writeFileSync(file,JSON.stringify({...movie,extraSeconds:[],clips:[{startFrame:0,mp4:'f0.mp4',jpg:'f0.jpg',
    videoHash:sha(mp4),imageHash:sha(jpg),observation:'留存意见'}]}))
  prepareReview(rel,{movie},[.5])
  assert.deepEqual(read(file).extraSeconds,[.5])
  assert.equal(read(file).clips[0].observation,'留存意见')
})
