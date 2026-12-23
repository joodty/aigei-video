import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {root,check} from '../aigei-video/lib/delivery.mjs'
import {pull} from './report.mjs'
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',jpg:'image/jpeg',mp4:'video/mp4',md:'text/plain; charset=utf-8'}
const allowed=/^library\/(?:index\.html|ops\.html|data\/(?:catalog|ops-data)\.js|assets\/(?:(?:library|ops|ops-metrics)\.(?:js|css)|thumbs\/[a-f0-9]+\.jpg))$/
function serveFile(req,res,name){
  if(name.endsWith('.mp4')){
    const raw=fs.readFileSync(path.join(root,'library/data/catalog.js'),'utf8')
    const m=JSON.parse(raw.slice(raw.indexOf('=')+1).trim().replace(/;$/,''))
    check([...m.movies,...m.reviewOnly].some(e=>e.file===name),'影片未登记')
  }else check(allowed.test(name)||/^skills\/aigei-video\/(?:references|templates\/before-after)\/[\w-]+\.md$/.test(name),'未找到页面')
  const f=path.resolve(root,name)
  check(f.startsWith(path.resolve(root)+path.sep)&&fs.existsSync(f),'文件未找到')
  const {size}=fs.statSync(f)
  res.setHeader('Content-Type',types[name.split('.').at(-1)])
  const match=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  let start=0,end=size-1
  if(match){
    start=Number(match[1]);end=match[2]?Math.min(+match[2],size-1):end
    if(start>end){res.writeHead(416);return res.end()}
    res.statusCode=206
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
  }
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Content-Length',end-start+1)
  if(req.method==='HEAD')return res.end()
  const stream=fs.createReadStream(f,{start,end})
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
}
export function start(db,port=8779){
  const host='127.0.0.1:'+port,origin='http://'+host
  const send=(res,obj)=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(obj))}
  let updating=false
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    try{
      check(req.headers.host===host,'仅限本机访问')
      const name=decodeURIComponent(new URL(req.url,origin).pathname.slice(1))
      if(req.method==='GET'||req.method==='HEAD'){
        if(!name){res.writeHead(302,{Location:'/library/ops.html'});return res.end()}
        if(name==='api/state')return send(res,db.state())
        return serveFile(req,res,name)
      }
      check(req.method==='POST'&&name==='api/update'&&req.headers.origin===origin&&req.headers['content-type']==='application/json','仅限本机工作台更新')
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){raw+=chunk;check(raw.length<=64000,'请求过大')}
      const input=JSON.parse(raw)
      if(input.action==='sync'){
        check(!updating,'正在读取报表')
        updating=true
        try{return send(res,db.saveReport(await pull(input.from,input.to)))}finally{updating=false}
      }
      return send(res,db.mutate(input))
    }catch(e){if(!res.headersSent){res.statusCode=400;send(res,{error:e.message})}else res.destroy()}
  })
  server.listen(port,'127.0.0.1',()=>console.log(origin+'/library/ops.html'))
  return server
}
