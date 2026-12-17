import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const source=path.join(root,'scenes')
const target=path.join(root,'work','scene-library')
const scenes=fs.readdirSync(source).filter(key=>fs.existsSync(path.join(source,key,'render.mjs')))
const requested=process.argv.slice(2)
for(const key of requested)if(!scenes.includes(key))throw Error('未知母版 '+key)
fs.mkdirSync(target,{recursive:true})
if(fs.realpathSync(target)!==path.join(fs.realpathSync(root),'work','scene-library'))throw Error('请在本项目的 work/scene-library 下安装母版')

function generate(dir,name){
  const run=spawnSync(process.execPath,[name],{cwd:dir,windowsHide:true,encoding:'utf8',timeout:90000})
  if(run.status!==0)throw Error(name+' 生成失败 '+(run.error?.message||run.stderr.slice(-600)))
}

let installed=0,models=0
for(const scene of requested.length?requested:scenes){
  const from=path.join(source,scene),to=path.join(target,scene)
  if(fs.existsSync(to)){
    console.log('保留已有工程',scene)
    continue
  }
  // Build in a new directory so a failed generation never leaves a half-installed scene.
  const stage=fs.mkdtempSync(path.join(target,'.build-'+scene+'-'))
  for(const name of fs.readdirSync(from)){
    if(!/^(?:index\.html|layout\.json|models\.sha256\.json|[\w-]+\.(?:mjs|js))$/.test(name))continue
    fs.copyFileSync(path.join(from,name),path.join(stage,name))
  }
  fs.cpSync(path.join(source,'vendor'),path.join(stage,'vendor'),{recursive:true})
  if(fs.existsSync(path.join(stage,'layout.json'))){
    const hashes=JSON.parse(fs.readFileSync(path.join(stage,'models.sha256.json'),'utf8'))
    const config=JSON.parse(fs.readFileSync(path.join(stage,'layout.json'),'utf8').replace(/^\uFEFF/,''))
    fs.mkdirSync(path.join(stage,'models'))
    generate(stage,'models.mjs')
    if(fs.existsSync(path.join(stage,'mallard.mjs')))generate(stage,'mallard.mjs')
    for(const file of new Set(Object.values(config.takes).map(t=>t.file))){
      const bytes=fs.readFileSync(path.join(stage,'models',file))
      if(createHash('sha256').update(bytes).digest('hex')!==hashes[file])throw Error('模型与验收版本不符 '+scene+'/'+file+'。请核对 Node 版本及源码。暂存于 '+stage)
      models++
    }
  }
  if(path.dirname(stage)!==target||path.dirname(to)!==target||fs.existsSync(to))throw Error('目标目录变化 '+scene)
  fs.renameSync(stage,to)
  installed++
  console.log('已安装',scene)
}
console.log('新装母版',installed,'个，已核对 GLB',models,'个')
