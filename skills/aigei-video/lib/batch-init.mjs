import fs from 'node:fs'
import path from 'node:path'
import {local,root,check} from './delivery.mjs'
import {atomic} from './batch-state.mjs'

const topics=['声音讲故事','搜索词讲故事','一声反转','万物皆可配音','声音接力','一句话找氛围','带着条件验货','成品拆成素材清单','限量素材挑战']

export function init(file,specs){
  const dest=local('work',file),dir=path.dirname(dest),batch=path.basename(dir)
  check(!fs.existsSync(dest)&&dir!==path.join(root,'work')&&/^[a-z0-9_-]{1,32}$/i.test(batch),'使用新文件 work/<英文批次名>/batch.json')
  check(specs.length,'需要指定创意编号和条数，例如 03=2 07=1')
  const jobs=[],ids=new Set()
  for(const spec of specs){
    check(/^0[1-9]=[1-9]\d?$/.test(spec),'格式应为 01=1 到 09=99')
    const [kind,count]=spec.split('=')
    for(let n=1;n<=Number(count);n++){
      const label=kind+'-'+String(n).padStart(2,'0'),id=batch+'-'+label
      check(!ids.has(id)&&!fs.existsSync(path.join(dir,label)),'目录或编号重复 '+id)
      ids.add(id)
      jobs.push({id,template:'creative-'+kind,story:path.posix.join(path.posix.dirname(file),label,'story.json')})
    }
  }
  for(const {story,id,template} of jobs){
    const file=local('work',story),format=topics[Number(template.slice(-2))-1]
    const assets={font:{file:'',url:'',license:'',evidence:''}}
    const shots=['hook','step','result','cta'].map(role=>{
      const key='image_'+role
      assets[key]={file:'',url:'',license:'',evidence:''}
      return {role,title:'',line:'',voice:'voice_'+role,text:'',show:[{key}],sounds:[]}
    })
    atomic(file,{template,font:'font',delivery:{id,batch,name:'',category:'创意短片',scene:'',product:template==='creative-07'?'3D 模型':'音效',
      format,topic:'',title:'',tags:'',scope:'',review:'review.md'},assets,shots})
  }
  atomic(dest,{jobs,pages:[],sessions:[]})
  console.log('已生成待填作业',jobs.length,file)
}
