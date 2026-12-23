import fs from 'node:fs'
import path from 'node:path'
import {root} from '../aigei-video/lib/delivery.mjs'
import {files} from './store.mjs'
import {keyOf} from './templates.mjs'
import {prepare} from './prepare.mjs'

// 仅在新建的演练目录或测试目录写入虚构数据，不读取用户的片库和报表。
export function seedDemo(base){
  const data=path.join(base,'library/data')
  fs.mkdirSync(data,{recursive:true})
  fs.mkdirSync(path.join(base,'work'))
  const movies=[
    {id:'demo-bell',name:'钟楼响了',category:'MCP',format:'MCP 游戏',item:1},
    {id:'demo-road',name:'远方的路',category:'配乐',format:'三首配乐对比',item:2},
    {id:'demo-trial',name:'谁接住了声音',category:'创意试拍',format:'声音接力'}
  ].map(m=>({...m,date:'2025-01-02 12:00',status:m.item?'已上线':'试片'}))
  const metric=(units,n,v)=>{
    const stage=interactions=>({samples:n,eligible:n,interactions,confirmed:n,public:n})
    const stats={submitted:n,approved:n,approvedUsers:n,current:stage(v),D1:stage(0),D3:stage(v),D7:{pending:n}}
    return {units,preview:4*n,download:2*n,external:{all:stats,sample:stats}}
  }
  const items={1:metric(1,2,6),2:metric(1,1,0)}
  const groups=Object.fromEntries(movies.filter(x=>x.item).map(x=>[keyOf(x.category,x.format),items[x.item]]))
  const range={from:'2025-01-01 00:00',to:'2025-01-07 00:00'}
  const report={range,trackEnd:range.to,hasGap:false,threshold:5,platforms:[{code:'sample',label:'示例平台'}],items,groups,total:metric(2,3,6)}
  fs.writeFileSync(path.join(data,'catalog.js'),'window.AIGEI_MOVIES='+JSON.stringify({movies,updated:range.to})+';',{flag:'wx'})
  fs.writeFileSync(path.join(data,'ops-report.json'),JSON.stringify(report),{flag:'wx'})
}
export function runDemo(){
  fs.mkdirSync(path.join(root,'work'),{recursive:true})
  const base=fs.mkdtempSync(path.join(root,'work','demo-ops-'))
  seedDemo(base)
  const db=files(base)
  const s=db.mutate({action:'topic',revision:db.state().revision,key:keyOf('MCP','MCP 游戏'),
    name:'钟楼响了',version:'V2',scene:'修复钟楼',product:'音效',source:'demo-bell',
    reason:'观察声音开场是否更吸引观众',test:'只替换前两秒的开场，保留后面内容'})
  const brief='> 演练用虚构数据，不计入运营结果。\n\n'+globalThis.opsMetrics.brief(s)
  fs.writeFileSync(path.join(base,'review.md'),brief)
  const plan=db.mutate({action:'plan',ids:[s.topics[0].id],revision:s.revision,note:'虚构演练，未授权生产'}).plans[0]
  prepare(plan,base)
  console.log('虚构数据演练完成，未调用报表或付费服务。')
  console.log('复盘草稿',path.join(base,'review.md'))
  console.log('练习作业',path.join(base,plan.jobs[0].directory,'story.json'))
}
