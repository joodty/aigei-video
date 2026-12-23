import test from 'node:test'
import assert from 'node:assert/strict'
import {windowFor,validateDraft} from './series-story.mjs'
import {collect} from './series-stock.mjs'
import {previewScope} from './batch-run.mjs'
const a={name:'海边',hook:'在爱给网，怎么给海边配音？',cta:'上爱给网，换个声音。',art:'四格',steps:[['海','海浪'],['鸟','鸟叫'],['船','船开了']]}
const stock={items:a.steps.map(([keyword])=>({keyword}))}
test('离线短稿拒绝不在库的关键词、重复组合、过长台词',()=>{
  validateDraft([a],stock,1)
  assert.throws(()=>validateDraft([a],{items:[]},1),/无匹配/)
  assert.throws(()=>validateDraft([a,{...a,steps:a.steps.slice().reverse()}],stock,2),/重复/)
  assert.throws(()=>validateDraft([{...a,hook:'字'.repeat(33)}],stock,1),/32/)
  assert.throws(()=>collect([]),/字体/)
  assert.match(previewScope,/内部/)
})
test('音效自动选窗保留短片，不截出原件外或接受全静音',()=>{
  const pcm=new Float32Array(96000*5)
  assert.throws(()=>windowFor(pcm),/无可辨/)
  pcm.fill(.5,96000*3)
  assert.deepEqual(windowFor(pcm),{offset:3,len:2})
  assert.equal(windowFor(pcm.subarray(-48000)).len,.5)
})
