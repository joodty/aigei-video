import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {ffmpeg} from '../skills/aigei-video/lib/env.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
if(Number(process.versions.node.split('.')[0])<24)throw Error('需要 Node.js 24 或更高版本')
for(const folder of ['work/examples/model-application','out','assets/video-materials','library/data/batches']){
  fs.mkdirSync(folder,{recursive:true})
}
const groups='library/data/version-groups.json'
if(!fs.existsSync(groups))fs.writeFileSync(groups,'[]\n',{flag:'wx'})
const sample='work/examples/model-application/story.json'
if(!fs.existsSync(sample))fs.copyFileSync('examples/model-application/story.json',sample,fs.constants.COPYFILE_EXCL)
if(!fs.existsSync('library/data/catalog.js'))execFileSync(process.execPath,['library/scripts/build.mjs'],{windowsHide:true,stdio:'inherit'})
execFileSync(process.execPath,['skills/aigei-video-ops/ops.mjs','build'],{windowsHide:true,stdio:'inherit'})
execFileSync(process.execPath,['scripts/install-scenes.mjs'],{windowsHide:true,stdio:'inherit'})
execFileSync(process.execPath,['skills/aigei-video/model3d.mjs','audit',sample],{windowsHide:true,stdio:'inherit'})
const options={windowsHide:true,encoding:'utf8'}
try{
  const version=execFileSync(ffmpeg,['-version'],options).split(/\r?\n/)[0]
  console.log(version)
  if(/^ffmpeg version [0-6]\./.test(version))console.warn('版本偏旧，建议将 AIGEI_FFMPEG 设置为已验证的 7.1 可执行文件')
}catch{
  console.warn('没有可运行的 FFmpeg。可先测试脚本，渲染前请配置 AIGEI_FFMPEG。')
}
console.log('本地看片库',path.resolve('library/index.html'))
console.log('选题工作台',path.resolve('library/ops.html'))
