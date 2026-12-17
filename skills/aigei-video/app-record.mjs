import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {preflight,serial,startReader,LoginRequired} from './lib/app-device.mjs'
import {shoot,validate} from './lib/app-scenes.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../work')
const hash=s=>createHash('sha256').update(s).digest('hex')
const write=(f,v)=>fs.writeFileSync(f,JSON.stringify(v,null,2)+'\n')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
export function claim(dir){
  const lock=path.join(dir,'.'+serial+'.lock')
  const fd=fs.openSync(lock,'wx')
  try{fs.writeFileSync(fd,JSON.stringify({pid:process.pid,start:new Date()}))}finally{fs.closeSync(fd)}
  return ()=>fs.unlinkSync(lock)
}
export function planned(input,only){
  if(!Array.isArray(input)||!input.length)throw Error('请提供非空作业数组')
  const seen=new Set()
  for(const job of input){
    validate(job)
    const key=job.id.toLowerCase()
    if(seen.has(key))throw Error('重复的作业编号 '+job.id)
    seen.add(key)
  }
  const tasks=input.filter(j=>!only||only.includes(j.id))
  if(only&&tasks.length!==only.length)throw Error('--only 编号不存在或重复')
  return tasks.sort((a,b)=>a.kind.localeCompare(b.kind))
}
export function reusable(job,folder){
  const record=path.join(folder,'record.json'),media=path.join(folder,'raw.mp4')
  if(!fs.existsSync(record)||!fs.existsSync(media))return false
  const m=read(record)
  if(m.state!=='待看画面'||m.input!==hash(JSON.stringify(job))||hash(fs.readFileSync(media))!==m.sha256)return false
  if(job.kind!=='design')return true
  const preview=path.join(folder,'preview.mp4')
  return fs.existsSync(preview)&&hash(fs.readFileSync(preview))===m.previewSha256
}
async function main(){
  const [file,...flags]=process.argv.slice(2)
  if(!file||flags.some(x=>!['--run','--redo'].includes(x)&&!/^--only=.+/.test(x)))throw Error('node skills/aigei-video/app-record.mjs work/批次/record.json [--only=id,id] [--run] [--redo]')
  const source=fs.realpathSync(file),dir=path.dirname(source)
  if(!dir.startsWith(fs.realpathSync(root)+path.sep))throw Error('作业请放在本项目 work/批次 下')
  const only=flags.find(x=>x.startsWith('--only='))?.slice(7).split(',')
  const list=planned(read(source),only)
  if(flags.includes('--redo')&&!only)throw Error('重录请用 --only 指定编号')
  const out=path.join(dir,'app-captures')
  const tasks=list.filter(j=>{
    if(flags.includes('--redo'))return true
    const dest=path.join(out,j.id)
    return !fs.existsSync(dest)||!fs.readdirSync(dest).some(a=>reusable(j,path.join(dest,a)))
  })
  console.log('计划',list.length,'可复用',list.length-tasks.length,'需录',tasks.map(x=>x.id))
  if(!flags.includes('--run')||!tasks.length)return
  const release=claim(root)
  let stop
  try{
    preflight()
    stop=await startReader()
    for(const job of tasks){
      const start=Date.now()
      const dir=path.join(out,job.id,String(start))
      fs.mkdirSync(dir,{recursive:true})
      const log={id:job.id,kind:job.kind,input:hash(JSON.stringify(job)),started:new Date(start),state:'录制中'}
      const meta=path.join(dir,'record.json')
      write(meta,log)
      console.log(job.id,'开始',dir)
      try{
        const res=await shoot(job,dir)
        const mp4=path.join(dir,'raw.mp4')
        if(job.kind==='design')log.previewSha256=hash(fs.readFileSync(path.join(dir,'preview.mp4')))
        Object.assign(log,res,{state:'待看画面',sha256:hash(fs.readFileSync(mp4))})
      }catch(e){
        log.state='需复核'
        log.error=e.message.split('\n')[0].slice(0,180)
        process.exitCode=1
        if(e instanceof LoginRequired)break
      }finally{
        log.elapsedSec=+((Date.now()-start)/1000).toFixed(1)
        write(meta,log)
        fs.appendFileSync(path.join(out,'progress.jsonl'),JSON.stringify({...log,dir})+'\n')
        console.log(job.id,log.state,log.elapsedSec+'s',log.error||'')
      }
      if(log.error)preflight()
    }
  }finally{try{await stop?.()}finally{release()}}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1]))main().catch(e=>{console.error(e.code==='EEXIST'?'模拟器已被占用，检查 work 下的设备锁':e.message);process.exitCode=1})
