import fs from 'node:fs'
import path from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {local,check,sha,read,stamp} from './lib/delivery.mjs'
import {ledger,digest,atomic,stopReason} from './lib/batch-state.mjs'
import {loadBatch,execute,previewScope} from './lib/batch-run.mjs'
import {openStory,prepare,voice} from './lib/story-input.mjs'
import {verifySamples} from './lib/self-review.mjs'
import {collect} from './lib/series-stock.mjs'
import {build,timed,validateDraft} from './lib/series-story.mjs'
import {generateStoryboard} from './lib/image-openai.mjs'
import {ffmpeg} from './lib/env.mjs'
import {score} from './lib/story-audio.mjs'

const [mode,file,range,...args]=process.argv.slice(2)
async function main(){
  check(file?.endsWith('/batch.json'),'series.mjs stock|draft|prepare|render|notes|pilot work/<批次>/batch.json ...')
  const manifest=local('work',file),base=path.dirname(manifest),at=name=>path.join(base,name)
  const jobs=read(manifest).jobs,dir=at('batch.batch'),store=ledger(dir)
  check(jobs?.length&&jobs.every((j,i)=>j.template==='creative-02'&&j.story===path.posix.dirname(file)+'/02-'+String(i+1).padStart(2,'0')+'/story.json'&&j.id===path.basename(base)+'-'+path.basename(path.dirname(j.story))&&!j.layout),'只接受 init 02=N 的连续清单')
  const unlock=store.lock()
  try{
    if(mode==='stock'){
      check(!fs.existsSync(at('stock.json')),'此批已有素材快照')
      const stock=collect([range,...args])
      atomic(at('stock.json'),stock)
      atomic(at('choices.json'),{words:stock.items.map(t=>[t.keyword,t.name]),avoid:stock.avoid})
      console.log('离线匹配',stock.items.length,'项')
      return
    }
    const stock=read(at('stock.json')),ideas=read(at('ideas.json'))
    validateDraft(ideas,stock,jobs.length)
    const key=digest([ideas,stock]),proof=at('blind.json')
    if(mode==='draft'){
      fs.writeFileSync(at('hooks.txt'),ideas.map((a,i)=>(i+1)+' '+a.hook).join('\n'))
      fs.writeFileSync(at('copy.txt'),ideas.map((a,i)=>[i+1,a.hook,...a.steps.map(t=>t[1]),a.cta].join(' ')).join('\n'))
      console.log('经理盲审指纹',key)
      return
    }
    const blind=read(proof)
    check(blind.key===key&&blind.reviewer?.trim()&&blind.accepted===true,'文案或选材有变化，重新提交盲审')
    const parts=range?.split('-').map(Number)
    check(parts?.length<=2&&parts.every(x=>Number.isInteger(x)&&x>=1&&x<=jobs.length)&&parts[0]<=parts.at(-1),'请指定片号或范围')
    const first=jobs[0],getRec=j=>store.read().items[j.id]
    function review(j){
      const rec=getRec(j)
      check(rec?.hash,'请先出片 '+j.id)
      const m=read(local('work',rec.delivery)),folder=path.join(path.dirname(local('work',j.story)),'self-review',j.id,rec.hash.slice(0,16))
      check(m.id===j.id&&m.sha256===rec.hash&&sha(local('work',m.video))===rec.hash&&sha(local('work',rec.cover))===rec.coverHash,'样片已变')
      const q=read(path.join(folder,'quality.json')),fn=path.join(folder,'observations.json'),ob=read(fn)
      verifySamples(folder,ob,{id:j.id,sha256:rec.hash,frames:rec.frames})
      check(q.sha256===rec.hash&&q.ocr.complete,'质检版本不符')
      return {rec,q,folder,fn,ob}
    }
    const pinFile=at('preview-pin.json')
    if(mode==='pilot'||parts.at(-1)>1&&['prepare','render'].includes(mode)){
      const {rec,q,ob}=review(first)
      check(!q.issues.length&&ob.reviewer&&ob.clips.every(c=>c.observation?.trim()),'首片需完成逐段画面复核并清除告警')
      const pin={key,hash:rec.hash,source:rec.key,cover:rec.coverHash,observations:digest(ob)}
      if(mode==='pilot'){
        check(range==='1'&&args[0]===rec.hash,'经理需提供首片完整哈希')
        atomic(pinFile,pin)
        store.log('preview-pin',{id:first.id,hash:rec.hash})
        console.log('仅继续内部审片，不签听审、不批准交付')
        return
      }
      check(digest(read(pinFile))===digest(pin),'首片有变，请经理重新核对')
    }
    const selected=jobs.slice(parts[0]-1,parts.at(-1))
    if(mode==='notes'){
      for(const job of selected){
        const {rec,q,fn,ob}=review(job),folder=path.dirname(local('work',job.story))
        const {hash,reviewer,notes}=read(path.join(folder,'notes.json'))
        check(hash===rec.hash&&reviewer?.trim()&&notes?.length===ob.clips.length&&notes.every(s=>s?.trim())&&new Set(notes).size===notes.length,'按当前哈希逐段写所见 '+job.id)
        check(ob.verdict!=='通过','保留已签记录')
        ob.clips.forEach((c,i)=>c.observation=notes[i])
        atomic(fn,{...ob,reviewer,verdict:q.issues.length?'待复核':'待听审',audioReviewPending:true})
        const m=read(local('work',rec.delivery))
        fs.writeFileSync(path.join(folder,'review.md'),['# '+m.name,previewScope,'文案复核 '+blind.reviewer,'画面复核 '+reviewer,rec.hash,q.seconds+' 秒，告警 '+JSON.stringify(q.issues),'听感待审',...notes.map((t,i)=>ob.clips[i].fromSeconds+'s '+t)].join('\n\n'))
        store.log('visual-notes',{id:job.id,hash})
      }
      return
    }
    check(!store.reason(),'本批已暂停，查 batch.batch/pause.json')
    if(mode==='prepare'){
      for(const job of selected){
        check(!store.reason(),'已暂停')
        const work=path.dirname(local('work',job.story)),a=ideas[jobs.indexOf(job)]
        const previous=read(local('work',job.story))
        check(!previous.delivery.name||previous.seriesKey===key,'保留其他流程或变更前的分镜，请另开批次')
        if(previous.seriesKey===key&&fs.existsSync(path.join(work,'rights-draft.json'))){
          console.log(job.id,'已准备',read(path.join(work,'clearance.json')).key)
          continue
        }
        const start=Date.now()
        const art=await generateStoryboard({imagePrompt:a.art,workDir:work,ffmpegPath:ffmpeg})
        store.log('image',{id:job.id,cached:art.cached,ms:Date.now()-start})
        atomic(path.join(work,'art.json'),{prompt:a.art,model:art.model,grid:art.gridPath,sha256:sha(art.gridPath),panels:art.panelPaths.map(sha),terms:'https://openai.com/policies/services-agreement/'})
        const j=build(job,a,stock,art,work)
        j.seriesKey=key
        const writeStory=x=>atomic(local('work',job.story),x)
        writeStory(j)
        const before=Date.now()
        try{
          const metrics=await voice(openStory(job.story),store.reason)
          store.log('voiced',{id:job.id,...metrics,ms:Date.now()-before})
        }catch(e){if(!store.reason())store.pause(stopReason(e)||{kind:'tts-failure'});throw Error('配音暂停 '+job.id)}
        writeStory(timed(work))
        const ctx=openStory(job.story)
        prepare(ctx,true)
        const record={key:binding(ctx),scope:previewScope,art:art.gridPath,items:Object.entries(ctx.j.assets).map(([id,x])=>[id,x.title,x.author,x.license,x.evidence])}
        atomic(ctx.at('clearance.json'),record)
        if(!fs.existsSync(ctx.at('review.md')))fs.writeFileSync(ctx.at('review.md'),previewScope+'\n文案复核 '+blind.reviewer+'\n等待切片复核')
        console.log(job.id,'需核验',record.key,record.art)
      }
      return
    }
    check(mode==='render'&&args.length===selected.length,'render 片号范围 每片一个已审用料指纹')
    for(const [i,job] of selected.entries()){
      const ctx=openStory(job.story),draft=read(ctx.at('rights-draft.json'))
      check(ctx.j.seriesKey===key&&ctx.j.delivery.scope===previewScope&&binding(ctx)===args[i]&&args[i]===read(ctx.at('clearance.json')).key,'请重新核实当前用料 '+job.id)
      for(const [word] of ideas[jobs.indexOf(job)].steps){
        const {clip,view}=stock.items.find(t=>t.keyword===word)
        for(const a of [clip,view])check(a.proof===digest([a.evidence,...a.archive].map(sha)),'存档已变化')
      }
      const names=ctx.j.assets
      const rights=draft.map(r=>({...r,archive:names[r.key].archive||[],checkedAt:stamp(Date.now()).slice(0,10),
        freeCommercialAd:true,thirdPartyCleared:true,attribution:'none',notes:'制片者逐件核验本批用途后确认 '+args[i]}))
      atomic(ctx.at('rights.json'),rights)
      const audio=score(prepare(ctx))
      check(!audio.bars.some((v,i,arr)=>v<.003&&i>=59&&arr.slice(i-59,i+1).every(t=>t<.003)),'混音连续静音，渲染前修正 '+job.id)
      store.log('clearance',{id:job.id,key:args[i]})
    }
    const list=loadBatch(file).slice(0,parts.at(-1))
    for(const item of list)check(item.ctx?.j.seriesKey===key&&fs.existsSync(item.ctx.at('rights.json')),'请按片号顺序完成前置检查 '+item.id)
    await execute('preview',list,store,dir,1,list.length===1?[]:[first.id,read(pinFile).hash])
    if(process.exitCode)throw Error('请检查渲染日志')
    for(const job of selected){
      const {rec,q,folder,ob}=review(job),work=path.dirname(local('work',job.story))
      const sheet=createCanvas(675,400*ob.clips.length),ctx=sheet.getContext('2d')
      for(const [i,c] of ob.clips.entries())ctx.drawImage(await loadImage(path.join(folder,c.jpg)),0,400*i,675,400)
      fs.writeFileSync(path.join(work,'sheet.jpg'),sheet.toBuffer('image/jpeg',91))
      atomic(path.join(work,'notes-draft.json'),{hash:rec.hash,reviewer:'',notes:ob.clips.map(()=>''),times:ob.clips.map(c=>c.fromSeconds)})
      console.log(job.id,rec.hash,q.seconds,JSON.stringify(q.issues))
    }
  }catch(e){
    const reason=stopReason(e)
    if(reason&&!store.reason())store.pause(reason)
    throw e
  }finally{unlock()}
}
function binding(ctx){
  return digest([ctx.j,read(ctx.at('rights-draft.json')),Object.values(ctx.j.assets).map(a=>[sha(path.resolve(ctx.dir,a.file)),sha(path.resolve(ctx.dir,a.evidence))])])
}
main().catch(e=>{console.error(e.message);process.exitCode=e.exitCode||1})
