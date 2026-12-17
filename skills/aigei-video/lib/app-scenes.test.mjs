import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {claim,planned,reusable} from '../app-record.mjs'
import {card,editButton,fileNode} from './app-scenes.mjs'
import {parse,LoginRequired} from './app-device.mjs'
import {createHash} from 'node:crypto'
const jobs=JSON.parse(fs.readFileSync(new URL('../references/app-record.example.json',import.meta.url)))
test('登录界面立即停止，不记录输入字段',()=>{
  assert.throws(()=>parse('<node text="获取验证码"/>'),LoginRequired)
})
test('四种作业，按类型分组，支持只补录指定编号',()=>{
  assert.deepEqual(planned(jobs).map(j=>j.kind),['design','pack','sfx','similar'])
  assert.deepEqual(planned(jobs,['try-pack']),[jobs[2]])
  assert.throws(()=>planned([...jobs,jobs[0]]))
  assert.throws(()=>planned([{...jobs[0],id:'../unsafe'}]))
  assert.throws(()=>planned([{...jobs[0],pinyin:['bad;input']}]))
  assert.throws(()=>planned([{...jobs[2],video:'test'}]))
})
test('排除同名底部播放条、其他应用和同屏歧义',()=>{
  const fixture=(p,y,label)=>'<node package="'+p+'" content-desc="'+label+'" bounds="[16,'+y+'][704,'+(y+160)+']"/>'
  const n=parse(fixture('com.gei.app',428,'大海海浪声&#10;HQ&#10;01:38')+fixture('com.gei.app',1035,'查看音频详情&#10;大海海浪声')+fixture('other',430,'大海海浪声'))
  assert.equal(n.length,2)
  assert.equal(card(n,jobs[0]).t,428)
  assert.throws(()=>card([...n,n[0]],jobs[0]))
})
test('按包内文件名和改字行定位',()=>{
  const f={y:520,t:410,text:'输出_1 (mp4)'}
  assert.equal(fileNode([f],'输出_1.mp4'),f)
  assert.equal(fileNode([{...f,text:'输出一1（mp4）'}],'输出_1.mp4').y,520)
  assert.throws(()=>fileNode([f],'输出_10.mp4'))
  const edit={text:'修改',x:636,y:720}
  assert.equal(editButton([{text:'流量黑马 谁与争锋',y:734},edit],jobs[3].from),edit)
  assert.throws(()=>editButton([{text:'错误原文',y:731},edit],jobs[3].from))
})
test('同设备排他，复用时检查输入参数和录屏哈希',()=>{
  const base=fs.mkdtempSync(path.join(path.dirname(fileURLToPath(import.meta.url)),'record-test-'))
  const release=claim(base)
  try{
    assert.throws(()=>claim(base))
    const hash=s=>createHash('sha256').update(s).digest('hex')
    const meta=path.join(base,'record.json'),movie=path.join(base,'raw.mp4')
    fs.writeFileSync(movie,'abc')
    fs.writeFileSync(meta,JSON.stringify({state:'待看画面',input:hash(JSON.stringify(jobs[0])),sha256:hash('abc')}))
    assert.ok(reusable(jobs[0],base))
    assert.equal(reusable({...jobs[0],keyword:'改词'},base),false)
    fs.writeFileSync(movie,'def')
    assert.equal(reusable(jobs[0],base),false)
  }finally{
    release()
    for(const f of ['record.json','raw.mp4'])fs.rmSync(path.join(base,f),{force:true})
    fs.rmdirSync(base)
  }
})
import {fileURLToPath} from 'node:url'
