import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {root,sha} from './delivery.mjs'
import {audioVideo} from './quality.mjs'
import {find,verifySelection} from './materials.mjs'

const good='mean_volume: -21.7 dB\nmax_volume: -1.0 dB'
test('静音区间和片尾未闭合的静音分别报告，黑屏给定时间点',()=>{
  const log='silence_start: 6.85\nsilence_end: 11.01 | silence_duration: 4.16\nblack_start:16 black_end:17 black_duration:1\nsilence_start:22\n'+good
  assert.deepEqual(audioVideo(log,25).issues,[
    {code:'长静音',from:6.85,to:11.01},{code:'连续黑屏',from:16,to:17},{code:'长静音',from:22,to:25}])
  assert.deepEqual(audioVideo(good,25).issues,[])
})
test('整体电平异常、接近满幅和缺测',()=>{
  assert.deepEqual(audioVideo('mean_volume: -8 dB\nmax_volume: 0.0 dB',3).issues.map(i=>i.code),['整体音量偏高','峰值接近满幅'])
  assert.throws(()=>audioVideo('',30),/音量分析未完成/)
})
test('同一份音效多次引用可检索一次，待核来源不扩大权限',()=>{
  const h='f'.repeat(64), row={title:'手冲咖啡注水',kind:'音效',name:'咖啡店',file:'work/test/a.mp3'}
  const index=new Map([[h,[{...row,pending:true},{...row,status:'原用途有凭证'}]]])
  const hits=find(index,'咖啡 注水','音效')
  assert.equal(hits.length,1)
  assert.equal(hits[0].status,'原用途有凭证')
  assert.equal(hits[0].references,2)
  assert.equal(find(index,'咖啡','配乐').length,0)
  assert.throws(()=>verifySelection(index,'f'),/哈希/)
})
test('证据内容、权限、素材文件变动，旧索引均失效',t=>{
  const dir=fs.mkdtempSync(path.join(root,'work','qa-material-test-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  function write(f,b){fs.writeFileSync(path.join(dir,f),b)}
  const rel=path.relative(root,dir).split(path.sep).join('/')
  const hash=f=>sha(path.join(dir,f))
  write('a.mp3','a');write('record.md','evidence');write('delivery.json','{}')
  const row={sha256:hash('a.mp3'),url:'local:test',license:'test',checkedAt:'2026-12-17',
    freeCommercialAd:true,thirdPartyCleared:true,attribution:'none',evidence:'record.md'}
  const rights=JSON.stringify([row])
  write('rights.json',rights)
  const source={...row,file:rel+'/a.mp3',evidence:rel+'/record.md',manifest:rel+'/delivery.json',
    sourceHash:hash('delivery.json'),rightsHash:hash('rights.json'),evidenceSha256:hash('record.md')}
  const items=new Map([[row.sha256,[source]]])
  const result=()=>verifySelection(items,row.sha256)[0]
  assert.equal(result().integrity,'一致')
  write('record.md','edited');assert.equal(result().integrity,'失效')
  write('record.md','evidence');write('rights.json','[]');assert.equal(result().integrity,'失效')
  write('rights.json',rights);write('a.mp3','replaced');assert.equal(result().integrity,'失效')
})
