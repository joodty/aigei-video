import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectApplication} from './model-review.mjs'

function fixture(){
 const assets={initial:{pattern:'start/{3}.jpg'},model:{pattern:'motion/{3}.jpg',count:240},page:{file:'page.jpg'}}
 const shot=(role,text,show=[{key:'page'}])=>({role,text,voice:text?'voice':undefined,show})
 return {template:'model-application',assets,shots:[
  shot('before','城镇缺辆车？',[{key:'initial'}]),shot('source','上爱给网搜跑车'),
  shot('apply','看看转弯时的车身。',[{key:'model',from:0,to:129}]),
  shot('after','',[{key:'model',from:130,to:239}]),
  shot('cta','爱给网模型库'),shot('cta','人物、街景、机械',Array.from({length:3},()=>({key:'page'}))),shot('cta','等你来探索')
 ]}
}
test('同一段八秒应用按口播时长顺接',()=>assert.doesNotThrow(()=>inspectApplication(fixture())))
for(const [reason,change] of [
 ['回放动作',j=>j.shots[3].show[0].from=0],
 ['漏帧',j=>j.shots[3].show[0].from++],
 ['重复口播',j=>j.shots[2].text='城镇缺辆车！'],
 ['结尾重放原状',j=>j.shots[6].show=[{key:'initial'}]],
 ['结果重复解说',j=>j.shots[3].voice='voice'],
 ['缺少品类',j=>j.shots[5].show.pop()],
 ['缺少引导',j=>j.shots.pop()]
])test('拦截'+reason,()=>{const j=fixture();change(j);assert.throws(()=>inspectApplication(j))})
