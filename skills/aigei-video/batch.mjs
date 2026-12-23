import fs from 'node:fs'
import path from 'node:path'
import {local,read,check} from './lib/delivery.mjs'
import {ledger,options,stopReason} from './lib/batch-state.mjs'
import {execute,loadBatch,voices} from './lib/batch-run.mjs'
import {pages} from './lib/page-cache.mjs'
import {monitor} from './lib/batch-watch.mjs'
import {init} from './lib/batch-init.mjs'

const help='node skills/aigei-video/batch.mjs init|plan|pages|offline|voice|run|approve|status|watch|signal|resume work/<批次>/batch.json [03=2 | 首条编号 SHA256 | 错误事件文件 | --conc=1..3]'
async function main(){
  const {positional:[mode,file,...extra],conc}=options(process.argv.slice(2))
  if(mode==='init'){
    check(file?.endsWith('.json'),'init work/<批次名>/batch.json 03=2 07=1')
    return init(file,extra)
  }
  check(['plan','pages','offline','voice','run','approve','status','watch','signal','resume'].includes(mode)&&file?.endsWith('.json'),help)
  const manifest=local('work',file)
  check(fs.statSync(manifest).isFile(),'找不到批次清单')
  check(mode==='approve'?extra.length===2:mode==='signal'?extra.length<=1:!extra.length,help)
  const dir=local('work',file.slice(0,-5)+'.batch'),store=ledger(dir)
  if(mode==='watch'){
    await monitor(read(manifest).sessions,store)
    if(store.reason())process.exitCode=30
    return
  }
  if(mode==='signal'){
    const raw=extra.length?fs.readFileSync(local('work',extra[0]),'utf8'):fs.readFileSync(0,'utf8')
    const event=JSON.parse(raw.replace(/^\uFEFF/,''))
    const reason=stopReason(event)
    if(reason){store.pause(reason);process.exitCode=30}
    else if(event.status==='error'||event.error){store.pause({kind:'worker-error'});process.exitCode=1}
    else console.log('未发现额度或终止错误')
    return
  }
  if(mode==='status'){
    console.log(JSON.stringify({pause:store.reason(),metrics:store.metrics(),items:store.read().items,log:path.join(dir,'events.jsonl')},null,2))
    return
  }
  const unlock=store.lock()
  try{
    if(mode==='resume'){
      const pause=store.reason()
      if(pause)store.resume()
      if(!read(manifest).jobs?.length)return
    }
    if(store.reason()&&mode!=='plan'){console.error('批次暂停',store.reason());process.exitCode=30;return}
    if(mode==='pages'||mode==='offline')await pages(read(manifest).pages,store,dir,mode==='offline')
    else{
      const items=loadBatch(file)
      if(mode==='voice')await voices(items,store,dir)
      else await execute(mode==='resume'?'run':mode,items,store,dir,conc,extra)
    }
    if(store.reason())process.exitCode=30
  }finally{unlock()}
}
main().catch(e=>{console.error(e.message);process.exitCode=e.exitCode||1})
