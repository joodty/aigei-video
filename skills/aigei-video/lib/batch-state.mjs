import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {check,read} from './delivery.mjs'

export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function atomic(file,obj){
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(obj,null,2))
  fs.renameSync(tmp,file)
}

// DSH 的额度错误在管理端产生。只保留错误类别和平台提供的恢复提示。
export function stopReason(event){
  const errors=event?.terminalEvents?.map(e=>e.reason?.error?.message)??[]
  errors.push(...(event?.errorEvents||[]).map(e=>e.error?.message||e.message))
  const message=[...errors,event?.message,event?.error?.message,event?.code,typeof event==='string'?event:''].join(' ')
  const reset=message.match(/resets? in\s+((?:\d+\s*[dhms]\s*)+)/i)?.[1]?.trim()
  if(/GoUsageLimitError|usage limit reached|insufficient.quota|quota.exceeded|余额不足|额度(不足|耗尽)|DOUBAO_QUOTA/i.test(message)||event?.exitCode===30)
    return {kind:'quota',reset}
  if(/\b429\b|rate.limit|too many requests/i.test(message)||event?.status===429)return {kind:'rate-limit'}
  if(event?.stage==='tts'||event?.exitCode===31)return {kind:'tts-failure'}
  return null
}

export function ledger(dir){
  const file=path.join(dir,'state.json'),paused=path.join(dir,'pause.json')
  const log=(type,data={})=>fs.appendFileSync(path.join(dir,'events.jsonl'),JSON.stringify({at:new Date().toISOString(),type,...data})+'\n')
  fs.mkdirSync(dir,{recursive:true})
  return {
    read:()=>fs.existsSync(file)?read(file):{items:{},approved:{}},
    metrics(){
      const events=path.join(dir,'events.jsonl'),totals={}
      if(!fs.existsSync(events))return totals
      for(const line of fs.readFileSync(events,'utf8').split('\n').filter(Boolean)){
        let event
        try{event=JSON.parse(line)}catch{continue}
        const row=totals[event.type]??={count:0,ms:0}
        row.count++;row.ms+=event.ms||0
        if(event.type==='page')row.hits=(row.hits||0)+Number(event.hit)
        if(event.type==='voiced')for(const k of ['generated','cached'])row[k]=(row[k]||0)+event[k]
      }
      return totals
    },
    save:s=>atomic(file,s),log,
    reason:()=>fs.existsSync(paused)?read(paused):null,
    pause(reason){
      const info={...reason,at:new Date().toISOString()}
      atomic(paused,info);log('pause',info)
      console.error('制片批次暂停',JSON.stringify(info))
    },
    resume(){
      if(fs.existsSync(paused))fs.unlinkSync(paused)
      log('resume')
    },
    lock(){
      const lock=path.join(dir,'active'),pid=String(process.pid)
      try{fs.writeFileSync(lock,pid,{flag:'wx'})}
      catch(e){
        if(e.code!=='EEXIST')throw e
        const previous=Number(fs.readFileSync(lock,'utf8'))
        check(Number.isSafeInteger(previous)&&previous>0,'批次锁正在写入，请稍后重试')
        try{process.kill(previous,0);throw Error('批次正在运行，进程 '+previous)}
        catch(err){if(err.code!=='ESRCH')throw err}
        // 仅回收已退出进程留下的锁。多个恢复者中只有一个能抢到专属回收标记。
        const claim=lock+'.'+previous
        fs.writeFileSync(claim,pid,{flag:'wx'})
        try{
          check(fs.readFileSync(lock,'utf8')===String(previous),'批次已恢复')
          fs.unlinkSync(lock)
          fs.writeFileSync(lock,pid,{flag:'wx'})
        }finally{fs.unlinkSync(claim)}
      }
      return ()=>{if(fs.readFileSync(lock,'utf8')===pid)fs.unlinkSync(lock)}
    }
  }
}

export function options(args){
  const positional=[],seen=new Set()
  let conc=1
  for(const arg of args){
    if(!arg.startsWith('-')){positional.push(arg);continue}
    check(/^--conc=[1-3]$/.test(arg)&&!seen.has('conc'),'只接受一次 --conc=1 到 --conc=3')
    seen.add('conc');conc=Number(arg.at(-1))
  }
  return {positional,conc}
}

export function select(items,approved,valid){
  const pilots=new Map()
  for(const item of items)if(!pilots.has(item.layout))pilots.set(item.layout,item)
  return items.map(item=>{
    const first=pilots.get(item.layout)
    const admitted=approved[item.layout]===first.key&&valid.has(first.id)
    const decision=item!==first&&!admitted?'hold':valid.has(item.id)?'reuse':'run'
    return {...item,pilot:first===item,decision}
  })
}

export async function pool(items,conc,work,stop){
  let cursor=0
  await Promise.all(Array.from({length:Math.min(conc,items.length)},async()=>{
    while(cursor<items.length&&!stop())await work(items[cursor++])
  }))
}
