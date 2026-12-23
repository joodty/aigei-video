import path from 'node:path'
import {check,sha,read} from './delivery.mjs'
import {atomic} from './batch-state.mjs'
import {previewScope} from './batch-run.mjs'
import {asset} from './series-stock.mjs'
import {decodeAudioToFloat32Stereo as decode} from './audio-util.mjs'
import {ffmpeg} from './env.mjs'

export function validateDraft(ideas,stock,size){
  check(Array.isArray(ideas)&&ideas.length===size,'文案数量与清单不符')
  const used=new Set()
  for(const [n,a] of ideas.entries()){
    for(const [key,max] of Object.entries({name:16,hook:32,cta:32,art:900})){
      check(typeof a[key]==='string'&&a[key].trim()&&a[key].length<=max&&!/[\r\n]/.test(a[key]),(n+1)+' 请核对 '+key+'，最多 '+max+' 字')
    }
    check(a.hook.slice(0,10).includes('爱给网')&&a.cta.includes('爱给网'),'品牌放在首句开头并在结尾邀请创作')
    check(a.steps?.length===3,'每条三个搜索词')
    const keys=a.steps.map(([word,text])=>{
      check(stock.items.some(t=>t.keyword===word),'无匹配的本地素材 '+word)
      check(typeof text==='string'&&text.includes(word)&&text.length<=24&&!/[\r\n]/.test(text),'每句说清关键词，最多24字 '+word)
      return word
    })
    check(new Set(keys).size===3&&!used.has(keys.slice().sort().join('|')),'重复用料组合')
    check(!/试片|试拍|内部|未发布|制片编号/.test(JSON.stringify(a)),'禁止将内部状态写入画面')
    used.add(keys.sort().join('|'))
  }
}

// 优先选含实际声音的连续窗口，保留瞬态开头。不得把短音频强行延长。
export function windowFor(samples,max=2){
  const hz=96000,frames=Math.floor(samples.length/hz*20)
  check(frames>=6,'素材短于 0.3 秒，请更换')
  const span=Math.min(frames,Math.round(max*20))
  let best=-1,offset=0,total=0
  const energy=[]
  for(let i=0;i<frames;i++){
    let sum=0
    for(let j=i*4800;j<(i+1)*4800;j+=8)sum+=samples[j]**2+samples[j+1]**2
    energy.push(Math.min(1,Math.sqrt(sum/1200)*25))
    total+=energy[i]-(energy[i-span]||0)
    if(i>=span-1&&total>best){best=total;offset=i+1-span}
  }
  check(best>.08,'原件无可辨声音，请更换')
  return {offset:offset/20,len:span/20}
}

export function build(job,a,stock,art,dir){
  const assets={font:asset(stock.font,dir)}
  for(const [i,file] of art.panelPaths.entries()){
    assets['art'+i]={file:path.relative(dir,file).replaceAll('\\','/'),url:'local:ai/'+job.id+'/'+i,
      license:'项目原创 AI 分镜 · OpenAI API 服务协议第 4 条',author:'爱给网',evidence:'art.json',sha256:sha(file)}
  }
  const show=i=>({key:'art'+i})
  const shots=[{role:'hook',title:a.name,line:'三个搜索词，讲一个故事',text:a.hook,voice:'v0',show:[show(0)]}]
  const sounds=[]
  for(const [i,[word,text]] of a.steps.entries()){
    const hit=stock.items.find(t=>t.keyword===word)
    const key='s'+i,page='p'+i
    assets[key]={...asset(hit.clip,dir),title:hit.name}
    assets[page]=asset(hit.view,dir)
    const pcm=decode(ffmpeg,hit.clip.file)
    const cut=windowFor(pcm.samples)
    const cue={key,...cut,db:-16,fadeOut:.1}
    shots.push({role:'step',title:['第一搜','第二搜','第三搜'][i]+' · '+word,line:text,text,voice:'v'+(i+1),
      show:[{key:page,...hit.show}],sounds:[{...cue,len:Math.min(1.55,cut.len)}],note:'爱给网实搜 · '+hit.clip.author.slice(0,18)})
    sounds.push(cue)
  }
  const keys=a.steps.map(s=>s[0])
  check(sounds.reduce((v,z)=>v+z.len,0)>=3.5,'三段试听合计不足 3.5 秒，请替换过短素材')
  shots.push({role:'result',title:'连起来听',line:keys.join(' · '),show:[show(1),show(2),show(3)],sounds,seconds:6},
    {role:'cta',title:'换你来创作',line:'上爱给网，配出你的故事',text:a.cta,voice:'v4',show:[show(3)]})
  for(const s of shots.filter(s=>s.voice))assets[s.voice]={license:'项目自制配音 · 豆包 Tina 老师极简版',author:'爱给网',evidence:'voice.json'}
  return {template:job.template,font:'font',credit:'AI 绘制 · AI 配音',accent:['#ffcf81','#8ee4d4','#aaceff','#f7baaa','#e6c0ff'][(Number(job.id.slice(-2))-1)%5],
    delivery:{id:job.id,batch:path.basename(path.dirname(dir)),name:a.name,category:'创意短片',scene:a.name,product:'音效',format:'搜索词讲故事',topic:a.name,
      title:a.name+'｜用爱给网三个搜索词讲故事 #爱给网音效 #AI绘制 #AI配音',tags:['爱给网','音效',...keys].join('、'),scope:previewScope,review:'review.md',voice:'Tina 老师极简版'},assets,shots}
}

export function timed(dir){
  const j=read(path.join(dir,'voiced.json')),lines=[]
  for(const s of j.shots){
    if(s.voice){
      const a=j.assets[s.voice],file=path.resolve(dir,a.file)
      const sec=decode(ffmpeg,file).durationSec
      a.sha256=sha(file)
      lines.push({text:s.text,file:a.file,sha256:a.sha256,durationSec:sec})
      if(s.role==='step'){
        const cue=s.sounds[0]
        cue.at=sec+.24
        s.seconds=Math.ceil((cue.at+cue.len+.22)*30)/30
      }
    }else if(s.role==='result'){
      let cursor=.1
      for(const [i,cue] of s.sounds.entries()){
        cue.at=cursor
        s.show[i].weight=cue.len+.1
        cursor+=cue.len+.1
      }
      s.seconds=Math.ceil((cursor+.1)*30)/30
    }
  }
  atomic(path.join(dir,'voice.json'),{id:j.delivery.id,source:j.delivery.voice,lines})
  return j
}
