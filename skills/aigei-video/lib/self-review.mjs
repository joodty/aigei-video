import {ffmpeg} from './env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {check,local,read,sha} from './delivery.mjs'

// 交付入口已解码并核对帧数及成片哈希。所有抽样都从这份 MP4 读取。
function samples(frames,extra){
  const length=Math.min(72,frames)
  check(length>=3,'审片至少需要三帧')
  const last=frames-length
  const starts=[0,.25,.5,.75,1].map(t=>Math.round(last*t))
  for(const t of extra){
    check(Number.isFinite(t)&&t>=0&&t<frames/30,'补看片段时间超出成片 '+t)
    starts.push(Math.min(last,Math.max(0,Math.round(t*30)-Math.floor(length/2))))
  }
  return [...new Set(starts)].sort((a,b)=>a-b).map(start=>({start,length}))
}

function location(manifest,movie){
  const dir=path.posix.join(path.posix.dirname(manifest),'self-review',movie.id)
  return {base:local('work',dir),dir:local('work',dir+'/'+movie.sha256.slice(0,16))}
}

function exportClip(video,dir,{start,length}){
  const file='f'+start
  const mp4=file+'.mp4',jpg=file+'.jpg'
  const pick=[0,Math.floor(length/2),length-1].map(n=>'eq(n,'+n+')').join('+')
  const run=spawnSync(ffmpeg,[
    '-nostdin','-v','error','-xerror','-y','-ss',String(start/30),'-t',String(length/30),'-i',video,
    '-map','0:v:0','-map','0:a:0','-c:v','libx264','-preset','veryfast','-crf','17','-threads','2',
    '-c:a','aac','-b:a','160k',mp4,
    '-map','0:v:0','-an','-vf',"select='"+pick+"',scale=450:800,tile=3x1",'-frames:v','1','-q:v','2',jpg
  ],{cwd:dir,windowsHide:true,encoding:'utf8'})
  check(run.status===0,'切片失败 '+(run.error?.message||run.stderr.slice(-360)))
  return {startFrame:start,fromSeconds:+(start/30).toFixed(3),mp4,jpg,
    videoHash:sha(path.join(dir,mp4)),imageHash:sha(path.join(dir,jpg)),observation:''}
}

export function verifySamples(dir,record,movie){
  check(record.id===movie.id&&record.sha256===movie.sha256,'成片版本不匹配，请重新抽样')
  const expected=samples(movie.frames,record.extraSeconds)
  check(record.clips?.length===expected.length,'审片片段数量不符')
  expected.forEach(({start},i)=>{
    const c=record.clips[i]
    check(c.startFrame===start&&c.mp4==='f'+start+'.mp4'&&c.jpg==='f'+start+'.jpg'&&
      sha(path.join(dir,c.mp4))===c.videoHash&&sha(path.join(dir,c.jpg))===c.imageHash,
      '审片片段变更，请重新提取并复核 '+movie.id)
  })
}

export function prepareReview(manifest,{movie,video},extraSeconds){
  const {dir}=location(manifest,movie)
  const file=path.join(dir,'observations.json')
  const old=fs.existsSync(file)?read(file):null
  if(old)verifySamples(dir,old,movie)
  const extra=[...new Set([...(old?.extraSeconds||[]),...extraSeconds])]
  const times=samples(movie.frames,extra)
  if(!old||times.length>old.clips.length||extra.length!==old.extraSeconds.length){
    fs.mkdirSync(dir,{recursive:true})
    const clips=times.map(s=>old?.clips.find(c=>c.startFrame===s.start)||exportClip(video,dir,s))
    const record={id:movie.id,sha256:movie.sha256,extraSeconds:extra,reviewer:old?.reviewer||'',verdict:'待复核',clips}
    verifySamples(dir,record,movie)
    const tmp=file+'.'+process.pid+'.tmp'
    fs.writeFileSync(tmp,JSON.stringify(record,null,2))
    fs.renameSync(tmp,file)
  }
  console.log(movie.id,'请逐段打开同名 JPG 和 MP4，按实际所见填写',file)
}

export function verifyReview(manifest,movie,required){
  const {base,dir}=location(manifest,movie)
  if(!required&&!fs.existsSync(base))return
  const file=path.join(dir,'observations.json')
  check(fs.existsSync(file),'当前版本尚未抽样，请先运行 deliver.mjs --review '+manifest)
  const record=read(file)
  verifySamples(dir,record,movie)
  check(record.verdict==='通过','自检状态为“'+(record.verdict||'未填写')+'”，请处理未结项后复核 '+file)
  check(record.reviewer?.trim(),'缺少实际复核人 '+file)
  const notes=record.clips.map(c=>c.observation?.trim())
  check(notes.every(Boolean)&&new Set(notes).size===notes.length,'请按片段记录各自的画面细节和检查结果 '+file)
  console.log('制片自检记录完整',movie.id,record.clips.length,'段',record.reviewer)
}
