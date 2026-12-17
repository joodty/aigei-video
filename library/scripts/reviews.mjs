import fs from 'node:fs'
import path from 'node:path'

// 只为已入库文件读审片结论。同编号重导后，旧结论不能沿用。
export function indexReviews(folder){
 const records=new Map()
 function walk(dir){
  if(!fs.existsSync(dir))return
  for(const child of fs.readdirSync(dir,{withFileTypes:true})){
   if(!child.isDirectory()||child.name.startsWith('.')||child.name==='node_modules')continue
   // 流程测试复制过正式片号和影片，测试目录中的结论不参与验收。
   if(dir===folder&&child.name==='qa-skill-self-review')continue
   const sub=path.join(dir,child.name)
   if(child.name!=='self-review'){walk(sub);continue}
   for(const entry of fs.readdirSync(sub,{withFileTypes:true})){
    if(!entry.isDirectory())continue
    const id=entry.name,base=path.join(sub,id)
    for(const version of fs.readdirSync(base,{withFileTypes:true})){
     if(!version.isDirectory()||!/^[a-f0-9]{16}$/.test(version.name))continue
     const file=path.join(base,version.name,'observations.json')
     if(!fs.existsSync(file))continue
     try{
      const r=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
      if(r.id!==id||!/^[a-f0-9]{64}$/.test(r.sha256)||!r.sha256.startsWith(version.name))continue
      const complete=r.reviewer?.trim()&&r.clips?.length>=5&&r.clips.every(c=>c.observation?.trim())
      const result=r.verdict==='需返工'?'需返工':r.verdict==='通过'&&complete?'合格':'待复核'
      if(!records.has(id))records.set(id,new Map())
      const group=records.get(id),prev=group.get(r.sha256)
      const note=String(r.followup||'').replace(/^Codex [^。]*。/,'').slice(0,260)
      if(prev&&prev.result!==result)group.set(r.sha256,{result:'待复核',note:'同一成片的审片记录不一致'})
      else if(!prev)group.set(r.sha256,{result,note,dir})
     }catch{console.warn('无法读取审片记录',file)}
    }
   }
  }
 }
 walk(folder)
 return records
}

// 未登记的退回试片只用于本机对照。只读取审片目录相邻、文件指纹一致的交付清单。
export function rejectedCuts(root,reviews){
 const files=new Map()
 for(const [id,records] of reviews)for(const [hash,review] of records){
  if(review.result!=='需返工'||!review.dir)continue
  for(const f of fs.readdirSync(review.dir).filter(x=>/^delivery-render-[a-zA-Z0-9_-]+\.json$/.test(x))){
   try{
    const m=JSON.parse(fs.readFileSync(path.join(review.dir,f),'utf8').replace(/^\uFEFF/,''))
    if(m.id!==id||m.sha256!==hash||!m.name||!m.category)continue
    const abs=path.resolve(root,m.video)
    if(abs!==path.join(review.dir,f.slice(9,-5),'final.mp4')||!fs.existsSync(abs))continue
    const file=path.relative(root,abs).split(path.sep).join('/')
    files.set(file,{file,id:id+'-cut-'+hash.slice(0,12),sourceId:id,name:m.name,category:m.category,
      batch:m.batch,format:m.format,title:m.title,status:'试片',sha256:hash,reviewOnly:true})
   }catch{console.warn('无法读取退回试片',f)}
  }
 }
 return files
}

// 同一作品有多个片号时，以明确的版本链为准，不根据相似片名合并。
export function labelVersions(movies,chains){
 const explicit=new Map(),groups=new Map()
 for(const ids of chains)ids.forEach((id,i)=>{
  if(explicit.has(id))throw Error('重复版本关系 '+id)
  explicit.set(id,{group:ids[0],number:i+1})
 })
 for(const m of movies){
  const id=m.sourceId||m.id,base=id.replace(/-r[1-9]\d*$/,'')
  const ref=explicit.get(id)||{group:base,number:base===id?1:Number(id.slice(base.length+2))}
  m.group=ref.group
  m.edition=ref.number
  m.revised=ref.number>1||m.revised
  if(!groups.has(m.group))groups.set(m.group,[])
  groups.get(m.group).push(m)
 }
 for(const versions of groups.values()){
  versions.sort((a,b)=>b.edition-a.edition||Number(!!a.reviewOnly)-Number(!!b.reviewOnly)||b.date.localeCompare(a.date))
  if(versions.some(x=>x.reviewOnly)){
   let last=0
   for(const x of versions.slice().reverse()){
    last=Math.max(last+1,x.edition)
    x.edition=last
    x.revised=last>1
   }
  }
  const best=versions.find(x=>x.verdict==='合格')
  for(const m of versions){
   m.latestApproved=m===best
   m.archived=m!==versions[0]&&m!==best
   m.hasHistory=versions.length>1
   m.resolved=!!best&&best.edition>m.edition&&m.verdict==='需返工'
  }
 }
}
