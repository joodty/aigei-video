import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {root,local,check,read,sha,inspect} from './lib/delivery.mjs'
import {qualityPlan} from './lib/quality.mjs'
import {addMaterials} from './lib/materials.mjs'
import {prepareReview,verifyReview} from './lib/self-review.mjs'

function deliver(args){
  const take=flag=>{
    if(args[0]!==flag)return false
    args.shift()
    return true
  }
  const dry=take('--check')
  const prepare=!dry&&take('--review')
  const reviewed=!prepare&&take('--reviewed')
  const extra=prepare&&args[0]?.startsWith('--at=')?args.shift().slice(5).split(',').map(t=>t.trim()?Number(t):NaN):[]
  check(args.length>0,'node skills/aigei-video/deliver.mjs [--review [--at=秒,秒] | [--check] [--reviewed]] work/<任务>/delivery.json ...')
  const dir=path.join(root,'library/data/batches')
  const plans=args.map(rel=>prepare?qualityPlan(rel):inspect(local('work',rel)))
  for(const k of ['id','sha256'])check(new Set(plans.map(x=>x.movie[k].toLowerCase())).size===plans.length,'本批重复 '+k)
  console.log('本批时长（秒）',plans.map(({movie:m})=>m.id+' '+(m.frames/30).toFixed(2)).join('，'))
  if(prepare){
    plans.forEach((plan,i)=>prepareReview(args[i],plan,extra))
    return
  }
  // 保留旧批次的技术检查。已开始自检的作业即使沿用旧登记命令也须复核当前版本。
  if(reviewed||!dry)plans.forEach(({movie},i)=>verifyReview(args[i],movie,reviewed))
  if(dry){
    for(const {movie:m} of plans)console.log('校验通过',m.id,m.status,m.frames,m.sha256)
    return
  }
  const known=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).flatMap(f=>read(path.join(dir,f)))
  const catalog=fs.readFileSync(path.join(root,'library/data/catalog.js'),'utf8')
  const movies=JSON.parse(catalog.slice(catalog.indexOf('=')+1).trim().replace(/;$/,'')).movies
  const writes=plans.map(({movie:m,video})=>{
    const dest=local('out',m.file),record=path.join(dir,'video-'+m.id+'.json')
    const old=known.find(x=>x.id.toLowerCase()===m.id.toLowerCase()||x.file.toLowerCase()===m.file.toLowerCase())
    const same=movies.find(x=>x.version===m.sha256.slice(0,12)&&x.id!==m.id&&x.file!==m.file)
    check(!same,'已收录相同成片 '+same?.name)
    if(old){
      check(fs.existsSync(record)&&old.sha256===m.sha256&&old.id===m.id&&old.file===m.file&&fs.existsSync(dest),'编号或文件重复 '+m.id)
      check(old.status===m.status||old.status==='试片'&&m.status==='待上线','不能覆盖已发布记录或倒退状态')
    }
    if(fs.existsSync(dest))check(sha(dest)===m.sha256,'已有不同成片 '+dest)
    return {m,record,video,dest}
  })
  for(const {m,video,dest,record} of writes){
      fs.mkdirSync(path.dirname(dest),{recursive:true})
      if(!fs.existsSync(dest))fs.copyFileSync(video,dest,fs.constants.COPYFILE_EXCL)
      check(sha(dest)===m.sha256,'复制校验失败')
      const tmp=record+'.'+process.pid+'.tmp'
      fs.writeFileSync(tmp,JSON.stringify([m],null,2))
      fs.renameSync(tmp,record)
  }
  execFileSync(process.execPath,['library/scripts/build.mjs'],{cwd:root,stdio:'inherit'})
  for(const [i,{m}] of writes.entries()){
    console.log('已登记',m.id,m.status,m.frames,m.file)
    // 登记已完成，独立的本地素材索引失败时可单独补建。
    if(reviewed){
      try{
        const result=addMaterials(args[i])
        console.log('素材索引',m.id,result.count,'条，排除异常',result.rejected.length,'条')
        if(result.rejected.length)console.warn(result.rejected)
      }catch(e){console.warn('素材索引未更新，请用 materials.mjs add 补建',args[i],e.message)}
    }
  }
}
try{deliver(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}
