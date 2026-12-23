import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {score} from './story-audio.mjs'
import {writeWav16Stereo} from './audio-util.mjs'
import {drawEditor} from './tutorial-editor.mjs'

function sample(t,sounds,keys){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tutorial-mix-'))
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}))
 const source=path.join(dir,'tone.wav')
 const data=new Float32Array(96000)
 for(let i=0;i<48000;i++)data[2*i]=data[2*i+1]=.2*Math.sin(i*.09)
 writeWav16Stereo(source,data)
 const tracks=keys.map(key=>({key,label:key}))
 const shot={seconds:2,editor:{tracks},sounds:sounds.map(s=>({key:'bell',len:.3,db:-14,...s}))}
 return score({j:{template:'content-tutorial',shots:[shot]},take:()=>({source})}).shots[0]
}
test('同一素材三档变速，播放位置、倍率和波形分别对应各轨',t=>{
 const shot=sample(t,[.9,1,1.13].map((rate,i)=>({rate,track:'k'+i,at:.5*i})),['k0','k1','k2'])
 const labels=[]
 drawEditor(shot,1.5,{text:s=>labels.push(s),box:()=>{},accent:'#ffeebb'})
 assert.deepEqual(shot.timeline.rows.map(r=>r.rate),[.9,1,1.13])
 assert.deepEqual(shot.timeline.rows.map(r=>r.bins.findIndex(v=>v>0)),[0,31,63])
 assert.ok(labels.includes('1.13 ×'))
})
test('推子实际降低分轨电平 6 dB，和屏幕数值相符',t=>{
 const shot=sample(t,[{track:'a'},{track:'b',trimDb:-6}],['a','b'])
 const [a,b]=shot.timeline.rows.map(r=>r.pcm[5000])
 assert.ok(Math.abs(20*Math.log10(b/a)+6)<.001)
})
test('阻止不存在的轨道、同轨混用倍率或越界推子',t=>{
 assert.throws(()=>sample(t,[{}],['x']),/演示轨/)
 assert.throws(()=>sample(t,[{rate:.9},{rate:1.1}],['bell']),/分轨/)
 assert.throws(()=>sample(t,[{trimDb:6}],['bell']),/衰减/)
})
