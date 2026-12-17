import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {check,local,read,root,sha} from './delivery.mjs'
import {verifyRights} from './rights.mjs'

// 每张交付单一份索引，多个制片进程不覆盖彼此的批次。查询时按内容合并。
const folder=()=>local('assets','assets/video-materials')
const digest=s=>createHash('sha256').update(s).digest('hex')
const relative=f=>path.relative(root,f).split(path.sep).join('/')
function resolveFile(dir,file){
  const rel=relative(path.resolve(dir,file))
  return local('work',rel)
}

function kindOf(x,row,info){
  const ext=path.extname(x.file).toLowerCase()
  const hint=[x.license,x.url,row.role,row.key].join(' ')
  if(/Tina|tts|合成配音|旁白|录屏|截图|账号|搜索页面|界面|页面自有|图标|水印/i.test(hint))return
  if(['.mp3','.wav','.flac','.m4a','.ogg','.aac'].includes(ext)){
    const detail=[info.kind,info.title,info.candidate?.title,row.role,row.key,x.file].join(' ')
    if(/配乐库|背景音乐|\bmusic\b|music[_-]|bgm|song|^music/i.test(detail))return '配乐'
    if(/音效库|音效|sound|sfx|fx\d|ambience/i.test(detail))return '音效'
    return '音频'
  }
  if(ext==='.gif')return '动图'
  if(['.glb','.gltf','.fbx','.obj','.stl','.blend'].includes(ext))return '模型'
  if(['.png','.jpg','.jpeg','.webp'].includes(ext)&&/分镜|插画|自绘|素材图片/.test(hint))return '图片'
  if(['.mp4','.mov','.webm'].includes(ext)&&/mixkit|pexels|pixabay|实拍|场景动图|原创动画/i.test(hint))return '视频'
}

function evidenceInfo(file){
  if(!file.endsWith('.json')||fs.statSync(file).size>4e6)return {}
  try{return read(file)||{}}catch{return {}}
}

function material(manifest,j,x,rights){
  const row=rights.find(r=>r.sha256===x.sha256&&r.url===x.url)
  if(!kindOf(x,row||{},{}))return
  check(row,'缺少对应权利记录')
  const dir=path.dirname(manifest)
  const file=resolveFile(dir,x.file),evidence=resolveFile(dir,row.evidence)
  check(x.url&&x.license&&/^[a-f0-9]{64}$/.test(x.sha256),'缺少来源、许可或哈希')
  verifyRights(manifest,[{...x,file}])
  const info=evidenceInfo(evidence)
  const title=row.title||info.title||info.candidate?.title||info.name||(file.endsWith('.gif')&&j.name)||row.key||path.basename(file)
  const scope=row.scope||j.scope
  check(typeof scope==='string'&&scope.trim(),'缺少原用途范围')
  return {sha256:x.sha256,file:relative(file),kind:kindOf(x,row,info),title,
    url:x.url,license:x.license,author:row.author||info.author||'',checkedAt:row.checkedAt,
    attribution:row.attribution,credit:row.credit||'',scope,projectScope:j.scope||'',
    evidence:relative(evidence),evidenceSha256:sha(evidence),status:'原用途有凭证，复用前核对'}
}

// 单独生成的动图保留待核状态，绝不代填 rights.json。
function pendingGif(manifest,s){
  const file=resolveFile(path.dirname(manifest),s.source)
  check(file.endsWith('.gif')&&sha(file)===s.sha256,'动图来源或哈希不符')
  return {sha256:s.sha256,file:relative(file),kind:'动图',
    title:path.basename(path.dirname(path.dirname(manifest)))+' '+s.key,
    evidence:relative(manifest),evidenceSha256:sha(manifest),scope:'仅候选，尚未核权',
    status:'待核',pending:true}
}

export function addMaterials(rel){
  const manifest=local('work',rel), j=read(manifest), rows=[], rejected=[]
  const scene=path.basename(manifest)==='scene.json'&&Array.isArray(j.sources)
  const rightsPath=path.join(path.dirname(manifest),'rights.json')
  const rights=scene?null:read(rightsPath)
  check(scene||Array.isArray(j.files)&&Array.isArray(rights),'需交付单、带范围的素材清单或动图 scene.json')
  const fingerprint={manifest:rel,sourceHash:sha(manifest),rightsHash:scene?null:sha(rightsPath)}
  for(const x of scene?j.sources:j.files){
    try{
      const item=scene?pendingGif(manifest,x):material(manifest,j,x,rights)
      if(item)rows.push(item)
    }catch(e){rejected.push([x.file||x.key,e.message])}
  }
  const entry={...fingerprint,id:j.id||rel,name:j.name||j.topic||'',tags:j.tags||'',rows}
  fs.mkdirSync(folder(),{recursive:true})
  const dest=path.join(folder(),digest(rel)+'.json')
  const tmp=dest+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(entry,null,2))
  fs.renameSync(tmp,dest)
  return {count:rows.length,rejected}
}

export function catalog(){
  const grouped=new Map()
  if(!fs.existsSync(folder()))return grouped
  for(const f of fs.readdirSync(folder()).sort()){
    if(!/^[0-9a-f]{64}\.json$/.test(f))continue
    const {rows,...origin}=read(path.join(folder(),f))
    for(const row of rows){
      if(!grouped.has(row.sha256))grouped.set(row.sha256,[])
      grouped.get(row.sha256).push({...row,...origin})
    }
  }
  return grouped
}

export function find(items,term,kind){
  const matches=[]
  const parts=term.trim().toLowerCase().split(/\s+/)
  for(const [hash,rows] of items){
    const hits=rows.filter(r=>!kind||kind===r.kind)
    const scored=hits.map(r=>{
      const exact=[r.title,r.author,path.basename(r.file),hash].join(' ').toLowerCase()
      const extra=[r.name,r.tags,r.id].join(' ').toLowerCase()
      return {r,score:parts.reduce((n,w)=>n+(exact.includes(w)?3:extra.includes(w)?1:-Infinity),0)}
    }).sort((a,b)=>b.score-a.score||Number(!!a.r.pending)-Number(!!b.r.pending))
    if(!scored.length||!Number.isFinite(scored[0].score))continue
    const {r,score}=scored[0]
    matches.push({hash:hash.slice(0,16),kind:r.kind,title:r.title,scene:r.name,status:r.status,
      references:rows.length,score})
  }
  return matches.sort((a,b)=>b.score-a.score||a.references-b.references||a.hash.localeCompare(b.hash))
}

export function verifySelection(items,prefix){
  const hits=[...items.entries()].filter(([h])=>h.startsWith(prefix))
  check(/^[a-f0-9]{8,64}$/.test(prefix)&&hits.length===1,'请提供唯一素材哈希前缀，至少 8 位')
  return hits[0][1].map(row=>{
    try{
      const manifest=local('work',row.manifest),file=local('work',row.file),evidence=local('work',row.evidence)
      check(sha(manifest)===row.sourceHash,'原清单变化')
      check(sha(evidence)===row.evidenceSha256,'凭证变化')
      if(row.pending){
        check(sha(file)===row.sha256,'动图变化')
      }else{
        check(sha(path.join(path.dirname(manifest),'rights.json'))===row.rightsHash,'授权记录变化')
        verifyRights(manifest,[{file,sha256:row.sha256,url:row.url,license:row.license}])
      }
      return {...row,integrity:'一致'}
    }catch(e){return {manifest:row.manifest,integrity:'失效',reason:e.message}}
  })
}
