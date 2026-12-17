import fs from 'node:fs'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const [mode='test',height='800',samples='1',times='0,0.8,1.5,2.2,3.1,4,5,6,7,7.97',variant='empty',zoom='1']=process.argv.slice(2)
if(!['test','live','movie'].includes(mode)||!/^[a-z0-9_-]+$/i.test(variant)||!(+zoom>=.8&&+zoom<=1.2)||!(+height>=320&&+height<=3840)||!Number.isInteger(+samples)||!(+samples>=1&&+samples<=64))throw Error('Invalid render settings')
const movie=mode==='movie', live=mode==='live'
const list=movie?Array.from({length:240},(_,i)=>i/30):times.split(',').map(Number)
if(list.some(t=>!(t>=0&&t<8)))throw Error('Time outside [0,8)')
const data=JSON.parse(fs.readFileSync('layout.json','utf8').replace(/^\uFEFF/,''))
const view=process.argv[8]
if(view){if(!data.views?.[view])throw Error('Unknown camera');data.camera=data.views[view]}
const obj=variant==='empty'?null:data.takes[variant]
if(variant!=='empty'&&(!obj||!/^[-\w.]+\.glb$/i.test(obj.file)||!fs.existsSync('models/'+obj.file)))throw Error('Check takes and local models/*.glb')
const cfg={data,obj,width:Math.round(+height*9/16),height:+height,samples:+samples,list,variant,zoom:+zoom,live}
for(const dir of ['tests','frames'])fs.mkdirSync(dir,{recursive:true})
if(movie && fs.existsSync('frames/take.json'))fs.unlinkSync('frames/take.json')
let proc,done=false,start=Date.now(),received=0
function close(code){
 if(done)return
 done=true
 server.close();server.closeAllConnections()
 proc?.kill()
 process.exitCode=code
}
const server=http.createServer(async(req,res)=>{
 const u=req.url.slice(1)
 if(req.method==='POST'){
  const chunks=[]
  for await(const c of req)chunks.push(c)
  const buf=Buffer.concat(chunks)
  if(u==='log'||u==='err'){console.log(buf.toString());res.end();if(u==='err')close(1);return}
  if(u!=='frame'||buf.length<1000||received>=list.length){res.writeHead(400).end();return}
  fs.writeFileSync(movie?'frames/'+String(received).padStart(3,'0')+'.jpg':'tests/t'+list[received]+'.jpg',buf)
  if(received%20===0||!movie)console.log(received,list[received],((Date.now()-start)/1000).toFixed(2))
  received++;res.end()
  if(received===list.length&&movie)fs.writeFileSync('frames/take.json',JSON.stringify({variant,height,samples,zoom,data}))
  if(received===list.length)setTimeout(()=>close(0),100)
  return
 }
 if(u==='subject'&&obj){res.setHeader('Content-Type','model/gltf-binary');return res.end(fs.readFileSync('models/'+obj.file))}
 if(u==='cfg')return res.end(JSON.stringify(cfg))
 if(!/^((vendor\/)?[\w.-]+\.js|index\.html)?$/.test(u)||!fs.existsSync(u||'index.html')){res.writeHead(404).end();return}
 res.setHeader('Content-Type',u.endsWith('.js')?'application/javascript':'text/html')
 res.end(fs.readFileSync(u||'index.html'))
})
server.listen(live?data.port:0,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+server.address().port+'/'
 console.log(url)
 if(live)return
 proc=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--no-default-browser-check','--user-data-dir='+path.resolve('tests/chrome'),'--window-size=900,1400','--enable-webgl','--use-angle=d3d11','--disable-background-timer-throttling',url],{windowsHide:true,stdio:'ignore'})
 proc.on('exit',()=>close(1))
 setTimeout(()=>{if(received===0)close(1)},60000).unref()
})
