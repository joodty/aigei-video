import {qualityPlan} from './lib/quality.mjs'
const files=process.argv.slice(2)
if(!files.length){console.error('用法 node skills/aigei-video/quality.mjs work/<任务>/delivery.json ...');process.exitCode=1}
for(const file of files){
  try{qualityPlan(file)}catch(e){console.error(file,e.message);process.exitCode=1}
}
