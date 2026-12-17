import {ffmpeg} from './env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {verifyRights} from './rights.mjs'

export const root=fileURLToPath(new URL('../../../',import.meta.url))
export const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
export const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
export const stamp=t=>new Date(+t+28800000).toISOString().slice(0,19).replace('T',' ')
export function check(ok,msg){if(!ok)throw Error(msg)}
export function local(folder,rel){
  check(typeof rel==='string' && rel.startsWith(folder+'/') && !rel.includes('\\') && !rel.includes(':') &&
    !rel.split('/').some(s=>!s||s==='.'||s==='..'||s.trim()!==s||s.endsWith('.')), '非法项目路径 '+rel)
  const file=path.join(root,rel)
  let f=file
  while(!fs.existsSync(f))f=path.dirname(f)
  const real=fs.realpathSync(f),base=path.join(root,folder)
  check(real===base||real.startsWith(base+path.sep),'目录跳转 '+rel)
  return file
}
export function probe(file,scan){
  const p=spawnSync(ffmpeg,['-nostdin','-hide_banner','-xerror','-i',file,'-map','0:v:0','-map','0:a:0',...(scan?.filters||[]),'-f','null','-',...(scan?.extra||[])],{windowsHide:true,encoding:'utf8',maxBuffer:10e6})
  const log=p.stderr||''
  const d=log.match(/Duration: (\d+):(\d+):([\d.]+)/),n=[...log.matchAll(/frame=\s*(\d+)/g)].at(-1)
  check(p.status===0 && /Video: h264[^\n]*720x1280[^\n]*\b30 fps/.test(log) && /Audio: aac[^\n]*48000 Hz, stereo/.test(log)&&d&&n,'全片解码或规格检查失败 '+file+' '+log.slice(-260))
  const seconds=+d[1]*3600+ +d[2]*60+ +d[3],frames=+n[1]
  check(frames>0&&Math.abs(frames/30-seconds)<.16,'音画时长不一致')
  if(scan)scan.log=log
  return {seconds,frames,sha256:sha(file)}
}
export function sources(manifest,files){
  check(Array.isArray(files)&&files.length>0,'缺少实际使用的素材')
  for(const x of files)check(x.url&&/^[a-f0-9]{64}$/.test(x.sha256)&&x.license&&x.file,'素材关联信息不足')
  return verifyRights(manifest,files.map(x=>({...x,file:path.resolve(path.dirname(manifest),x.file)})))
}
export function inspectVideo(manifest,scan){
  const j=read(manifest)
  check(typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,50}$/.test(j.id),'编号不正确')
  const video=local('work',j.video)
  const qc=probe(video,scan)
  check(j.sha256===qc.sha256,'成片已更换，请重新核验')
  return {movie:{...j,...qc},video}
}
export function inspect(manifest){
  const {movie:j,video}=inspectVideo(manifest)
  check(['试片','待上线'].includes(j.status),'交付状态不正确')
  for(const k of ['name','batch','category','scene','product','format','topic','tags','title','voice','scope','review'])check(typeof j[k]==='string'&&j[k].trim(),'缺少 '+k)
  const credit=sources(manifest,j.files)
  check(!credit||credit.trim().split('\n').every(line=>j.title.includes(line)),'发布文案缺署名')
  const proof=path.resolve(path.dirname(manifest),j.review)
  check(fs.statSync(proof).isFile()&&fs.statSync(proof).size>0,'缺少审片记录')
  if(j.status==='待上线'){
    const r=read(proof)
    check(r.sha256===j.sha256&&r.scope===j.scope&&r.reviewer?.trim()&&r.approved===true&&r.allElementsCleared===true,'缺少与成片和渠道相符的验收记录')
    check(r.rightsSha256===sha(path.join(path.dirname(manifest),'rights.json')),'凭证变更，请重新核对')
  }
  const {id,name,batch,category,scene,product,format,topic,tags,title,voice,status,scope}=j
  const {seconds,frames,sha256}=j
  const movie={id,name,batch,category,scene,product,format,topic,tags,title,voice,status,scope,seconds,frames,sha256,
    date:stamp(fs.statSync(video).mtime),file:'out/'+id+'/video.mp4',rights:status==='试片'?'本地试片，发布前重新核对范围':'已核验 · '+scope}
  return {movie,video}
}
