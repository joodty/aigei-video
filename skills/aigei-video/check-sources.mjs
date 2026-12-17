import {read,local,sources} from './lib/delivery.mjs'
try{
 const f=local('work',process.argv[2]),data=read(f)
 const credits=sources(f,data.files)
 console.log('已核对文件及凭证',data.files.length,credits)
}catch(e){console.error(e.message);process.exitCode=e.exitCode||1}