import fs from 'node:fs'
import path from 'node:path'
import {kinds} from '../aigei-video/lib/story-input.mjs'
import {check} from '../aigei-video/lib/delivery.mjs'

// 只准备作业，脚本不会生成素材、调用配音或代签审片。
export function prepare(p,base){
  const folder=path.join(base,'work',p.batch)
  const tasks=[]
  for(const [i,j] of p.jobs.entries()){
    const id=p.batch+'-'+String(i+1).padStart(2,'0')
    check(j.id===id&&j.delivery.id===id&&j.directory==='work/'+p.batch+'/'+id,'工作目录或片号与计划不一致')
    const dir=path.join(folder,id)
    const roles=Object.hasOwn(kinds,j.template)?kinds[j.template]:null
    if(roles)tasks.push({id,template:j.template,story:j.directory+'/story.json'})
    if(!fs.existsSync(dir))fs.mkdirSync(dir)
    const file=path.join(dir,roles?'story.json':'brief.json')
    if(!fs.existsSync(file)){
      const stub=roles?{template:j.template,assets:{},delivery:{...j.delivery,tags:'',title:'',scope:'',review:'review.md'},shots:roles.map(role=>({role,title:'',line:'',text:'',show:[],sounds:[]}))}:j
      fs.writeFileSync(file,JSON.stringify(stub,null,2),{flag:'wx'})
    }
  }
  const file=path.join(folder,'batch.json')
  if(tasks.length&&!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify({jobs:tasks,pages:[],sessions:[]},null,2),{flag:'wx'})
  console.log('批次',p.batch,'分镜作业',tasks.length,'专用工具简报',p.jobs.length-tasks.length,'已有文件保留。填写后按制片规范验收。')
}
