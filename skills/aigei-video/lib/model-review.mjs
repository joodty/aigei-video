import {ffmpeg} from './env.mjs'
import path from 'node:path'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {local,check,read,sha} from './delivery.mjs'
import {qualityPlan} from './quality.mjs'
import {prepareReview} from './self-review.mjs'

const order='before/source/apply/after/cta/cta/cta'
export function inspectApplication(j){
 const s=j.shots
 check(j.template==='model-application'&&s.map(x=>x.role).join('/')===order,'应为提问、实搜、一次应用与留白、三段模型库片尾')
 check(s[1].text?.includes('爱给网')&&s[1].text.includes('搜'),'搜索口播缺少网站或搜索动作')
 check(s[3].voice==null&&!s[3].text&&s.every((x,i)=>i===3||x.voice&&x.text?.trim()),'成品镜头应留白，其余镜头需口播')
 const texts=s.filter(x=>x.voice).map(x=>x.text.replace(/[\s\p{P}]/gu,''))
 check(new Set(texts).size===texts.length,'口播重复')
 const a=s[2].show[0],b=s[3].show[0]
 check(s[2].show.length===1&&s[3].show.length===1&&a.key===b.key&&a.to+1===b.from&&b.to-a.from===239&&b.to<j.assets[a.key].count,'应用和成品应顺接同一段 240 帧动作')
 const empty=new Set(s[0].show.map(x=>j.assets[x.key].pattern||j.assets[x.key].file))
 check(!s.slice(1).some(x=>x.show.some(v=>empty.has(j.assets[v.key].pattern||j.assets[v.key].file))),'重放了开场素材')
 check(s[4].text.includes('模型库')&&s[5].show.length>=3&&s[6].text.includes('探索'),'片尾缺少模型库、品类或探索引导')
}

// Use the immutable render report, not a story.json that may have since changed.
export function reviewApplication(file){
 const m=read(local('work',file)),video=local('work',m.video)
 const qc=read(path.join(path.dirname(video),'qc.json'))
 check(qc.id===m.id&&qc.sha256===m.sha256&&qc.delivery===file&&qc.shots.map(x=>x.role).join('/')===order,'成片版本或结构不符')
 const [,search,apply,after,cta]=qc.shots
 // Older jobs round the speech boundary and the remaining duration independently.
 check(Math.abs(cta.frame-apply.frame-240)<=1&&apply.frame+apply.n===after.frame&&after.frame+after.n===cta.frame,'应用未连续展示约 8 秒')
 const plan=qualityPlan(file)
 prepareReview(file,plan,[])
 const dir=path.join(path.dirname(local('work',file)),'self-review',m.id,m.sha256.slice(0,16))
 const sheet=path.join(dir,'action-6fps.jpg')
 const index=path.join(dir,'action-6fps.json')
 if(!fs.existsSync(sheet)||!fs.existsSync(index)||read(index).hash!==sha(sheet)||read(index).start!==apply.frame){
   execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-ss',String(apply.frame/30),'-i',video,'-an','-vf','trim=end_frame=240,select=not(mod(n\\,5)),scale=162:288,tile=8x6:nb_frames=48','-frames:v','1','-q:v','2',sheet],{windowsHide:true})
   fs.writeFileSync(index,JSON.stringify({hash:sha(sheet),start:apply.frame,sha256:m.sha256}))
 }
 const quality=read(path.join(dir,'quality.json'))
 const alerts=[]
 for(const issue of quality.issues){
   const sec=issue.at??issue.from
   if(!Number.isFinite(sec)||sec<0||sec>=qc.seconds)continue
   const frame=path.join(dir,'inspect-'+Math.floor(sec*30)+'.jpg')
   if(!fs.existsSync(frame)){
     execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-ss',String(sec),'-i',video,'-an','-frames:v','1','-threads','1','-q:v','2',frame],{windowsHide:true})
   }
   alerts.push(frame)
 }
 console.log(JSON.stringify({id:m.id,seconds:qc.seconds,search:search.frame/30,action:apply.frame/30,ending:cta.frame/30,issues:quality.issues,alerts,sheet,status:'待逐段视听'}))
 check(!quality.issues.length,'自动质检有提示，请查看 quality.json')
}
