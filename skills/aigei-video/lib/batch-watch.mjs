import path from 'node:path'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {check} from './delivery.mjs'
import {setting} from './env.mjs'
import {stopReason} from './batch-state.mjs'

// 只读本次派工的终止事件。即使 DSH 进程无法继续回答，管理端也能独立写暂停标记。
export async function watch(sessions,store,client,interval=30000){
  check(Array.isArray(sessions)&&sessions.length>0,'请记录本次派工的 sessions')
  let pending=sessions.map(({sessionId,requestId,afterSeq})=>{
    check(sessionId&&requestId&&Number.isSafeInteger(afterSeq)&&afterSeq>=-1,'需要 sessionId、requestId、afterSeq')
    return {sessionId,requestId,afterSeq}
  })
  while(pending.length&&!store.reason()){
    const next=[]
    for(const ref of pending){
      const event=await client.waitForSession({...ref,timeoutMs:1000,pollIntervalMs:1000})
      const reason=stopReason(event)
      if(reason||event.status==='error'||event.status==='cancelled'){
        store.pause({...reason,kind:reason?.kind||'worker-error',sessionId:ref.sessionId})
        return
      }
      if(event.completed)store.log('worker-ended',{sessionId:ref.sessionId})
      else if(event.timedOut||event.status==='timed_out_running')next.push(ref)
      else throw Error('未知派工状态，请核对 DSH '+ref.sessionId)
    }
    pending=next
    if(pending.length)await wait(interval)
  }
}
export async function monitor(sessions,store){
  const mod=setting('AIGEI_DSH_CLIENT')||''
  const connection=setting('DSH_BRIDGE_CONNECTION_FILE')||''
  check(path.isAbsolute(mod)&&path.isAbsolute(connection)&&fs.existsSync(mod)&&fs.existsSync(connection),'需要已安装的本机 DSH 客户端与连接文件，也可用 signal 接收管理端回执')
  const {DshClient}=await import(pathToFileURL(mod).href)
  const client=new DshClient({env:{DSH_BRIDGE_CONNECTION_FILE:connection,USERPROFILE:process.env.USERPROFILE,HOME:process.env.HOME}})
  try{
    await watch(sessions,store,client)
  }catch(e){
    store.log('watch-error',{code:e.code||'unavailable'})
    throw Error('监测中断，请核对本机桥接和派工回执，未标记任务完成')
  }finally{client.close()}
}
