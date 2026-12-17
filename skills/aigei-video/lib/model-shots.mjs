import {setting} from './env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {local,read,sha,check} from './delivery.mjs'
import {CdpClient} from './cdp.mjs'
import {write} from './story-input.mjs'

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,20)
const frame=i=>String(i).padStart(3,'0')+'.jpg'
const posix=s=>s.replaceAll('\\','/')

// Cache only complete takes. A failed attempt never replaces an earlier take.
async function cached(base,kind,input,produce){
 const dir=local('work',base+'/'+kind+'-'+digest(input))
 const manifest=path.join(dir,'take-index.json')
 if(!fs.existsSync(manifest)){
   fs.mkdirSync(dir,{recursive:true})
   const run=fs.mkdtempSync(path.join(dir,'run-'))
   const {count,folder='',...proof}=await produce(run)
   const frames=path.join(run,folder)
   const hashes=Array.from({length:count},(_,i)=>sha(path.join(frames,frame(i))))
   const tmp=path.join(run,'index.json')
   write(tmp,{input,proof,folder:posix(path.relative(dir,frames)),hashes})
   fs.copyFileSync(tmp,manifest,fs.constants.COPYFILE_EXCL)
 }else console.log('复用',manifest)
 const record=read(manifest)
 const frames=path.join(dir,record.folder)
 check(digest(record.input)===digest(input)&&record.hashes.length&&record.hashes.every((h,i)=>sha(path.join(frames,frame(i)))===h),'缓存损坏，请更换缓存目录 '+manifest)
 return {pattern:path.join(frames,'{3}.jpg'),first:0,count:record.hashes.length,evidence:manifest,url:record.proof.url}
}

export async function captureScene(base,{master,take,view='',model,placement={}}){
 check(/^[\w-]+(\/model-v\d+)?$/.test(master)&&/^[\w-]+$/.test(take),'母版或镜头名称错误')
 const home=local('work','work/scene-library/'+master)
 check(fs.existsSync(path.join(home,'layout.json')),'此母版没有标准换模接口，请输入已有的空场和加模帧序列')
 const layout=read(path.join(home,'layout.json'))
 check(Object.hasOwn(layout.takes,take)&&(!view||Object.hasOwn(layout.views||{},view)),'未找到主体或机位')
 const subject={...layout.takes[take],...placement}
 check(Object.keys(placement).every(k=>['offset','height','yaw','lift','scale','path','roll','slot'].includes(k)),'未知摆放参数')
 check(/^[\w.-]+\.glb$/i.test(subject.file),'GLB 文件名错误')
 const glb=model?local('work',model):path.join(home,'models',subject.file)
 check(glb.toLowerCase().endsWith('.glb'),'需本地 GLB')
 const sources=['render.mjs','index.html',...['','vendor'].flatMap(d=>fs.readdirSync(path.join(home,d)).filter(f=>f.endsWith('.js')).map(f=>path.join(d,f)))]
 const code=Object.fromEntries(sources.map(f=>[f,sha(path.join(home,f))]))
 async function one(variant){
   const empty=variant==='empty'
   const data={...layout,takes:empty?{}:{[take]:subject}}
   const input={master,variant,view,code,data,height:1920,samples:2,glb:empty?null:sha(glb)}
   return cached(base,'scene',input,async dir=>{
     fs.mkdirSync(path.join(dir,'vendor'))
     for(const f of sources)fs.copyFileSync(path.join(home,f),path.join(dir,f))
     write(path.join(dir,'layout.json'),data)
     if(!empty){
       fs.mkdirSync(path.join(dir,'models'))
       fs.copyFileSync(glb,path.join(dir,'models',subject.file))
     }
     console.log('渲染',master,variant,view||'main')
     execFileSync(process.execPath,['render.mjs','movie','1920','2','0',variant,'1',...(view?[view]:[])],{cwd:dir,windowsHide:true,timeout:480000,env:setting('CHROME')?{...process.env,CHROME:setting('CHROME')}:process.env,stdio:['ignore','ignore','inherit']})
     check(read(path.join(dir,'frames/take.json')).variant===variant,'出帧未完成')
     return {count:240,folder:'frames',url:'local:scene/'+master+'/'+digest(input)}
   })
 }
 return [await one('empty'),await one(take)]
}

async function waitFor(fn,reason){
 const stop=Date.now()+25000
 do{
   const value=await fn()
   if(value)return value
   await sleep(250)
 }while(Date.now()<stop)
 throw Error(reason)
}

export async function captureSearch(base,q){
 check(typeof q==='string'&&q.trim()===q&&q.length>0&&q.length<=30,'请给出真实检索词')
 return cached(base,'search',{q,version:3},async dir=>{
   const profile=fs.mkdtempSync(path.join(dir,'headless-'))
   const chrome=setting('CHROME')||'C:/Program Files/Google/Chrome/Application/chrome.exe'
   check(fs.existsSync(chrome),'未找到 Chrome')
   const proc=spawn(chrome,['--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions',
     '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'})
   const closed=new Promise(resolve=>{proc.once('error',resolve);proc.once('close',resolve)})
   let browser,endpoint
   const clients=[]
   async function attach(id){
     const c=new CdpClient(endpoint+'/devtools/page/'+id)
     await c.connect()
     clients.push(c)
     await c.send('Page.enable')
     await c.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false})
     return c
   }
   try{
     const portFile=path.join(profile,'DevToolsActivePort')
     const [port,route]=await waitFor(()=>{
       if(!fs.existsSync(portFile))return null
       const lines=fs.readFileSync(portFile,'utf8').trim().split(/\r?\n/)
       return /^\d+$/.test(lines[0])&&lines[1]?.startsWith('/devtools/browser/')?lines:null
     },'无界面 Chrome 未就绪')
     endpoint='ws://127.0.0.1:'+port
     browser=new CdpClient(endpoint+route)
     await browser.connect()
     const {targetId}=await browser.send('Target.createTarget',{url:'about:blank'})
     const page=await attach(targetId)
     await page.send('Page.navigate',{url:'https://www.aigei.com/3d/'})
     const rect=selector=>page.eval("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el)return;const r=el.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null})()")
     async function click(selector){
       const pt=await waitFor(()=>rect(selector),'找不到 '+selector)
       for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount:1})
     }
     let count=0
     async function snap(client,clip){
       const {data}=await client.send('Page.captureScreenshot',{format:'jpeg',quality:90,clip:{...clip,scale:1}})
       fs.writeFileSync(path.join(dir,frame(count++)),Buffer.from(data,'base64'))
     }
     await waitFor(()=>page.eval("location.hostname==='www.aigei.com' && document.readyState!=='loading' && !!document.querySelector('#searchBtnSite')"),'模型库无法打开')
     await click('#q')
     const input=await rect('#q')
     const field={x:Math.max(0,Math.min(920,Math.round(input.x-260))),y:0,width:520,height:350}
     await snap(page,field)
     for(const ch of q){
       await page.send('Input.insertText',{text:ch})
       await sleep(130)
       await snap(page,field)
     }
     check(await page.eval("document.querySelector('#q').value")===q,'输入检索词失败')
     await click('#searchBtnSite')
     const target=await waitFor(async()=>{
       const {targetInfos}=await browser.send('Target.getTargets')
       return targetInfos.find(t=>{
         if(t.type!=='page'||!t.url.startsWith('https://www.aigei.com/s?'))return false
         const params=new URL(t.url).searchParams
         return params.get('q')===q&&params.get('type')==='3d'
       })
     },'未匹配到检索结果页 '+q)
     const results=target.targetId===targetId?page:await attach(target.targetId)
     await results.send('Page.bringToFront')
     await waitFor(()=>results.eval("document.title && document.readyState!=='loading' && document.body?.innerText.includes('3D模型库')"),'搜索结果尚未完成加载 '+q)
     await results.eval("window.scrollTo(0,350)")
     const state=await waitFor(()=>results.eval("document.querySelector('.unit-container-box')?'cards':document.querySelector('.no-result')?.offsetWidth?'empty':null"),'没有可见模型 '+q)
     check(state==='cards','搜索页返回空列表，请用 searchStory 指向同词实搜凭证或换题，勿循环刷新 '+q)
     await results.eval("document.querySelector('.unit-container-box').scrollIntoView({block:'center'})")
     await sleep(650)
     const cards=await waitFor(()=>results.eval("(()=>{const a=[...document.querySelectorAll('.unit-container-box')].filter(e=>e.offsetWidth>0);const first=a.slice(0,3);return first.length&&first.every(e=>[...e.querySelectorAll('img')].some(i=>i.naturalWidth>60))?a.slice(0,12).map(e=>e.getAttribute('itemid')):null})()"),'结果为空或首排缩略图未加载 '+q)
     await sleep(600)
     const top=await results.eval("Math.floor([...document.querySelectorAll('.unit-container-box')].find(e=>e.offsetWidth>0).getBoundingClientRect().top)")
     check(top>0&&top<1020,'结果列表位置异常')
     await snap(results,{x:35,y:Math.max(0,top-72+await results.eval('window.scrollY')),width:770,height:Math.min(640,1118-top)})
     return {count,cards,url:target.url,at:new Date()}
   }finally{
     clients.forEach(c=>c.close())
     if(browser?.ws?.readyState===1)await browser.send('Browser.close',{},2500).catch(()=>{})
     browser?.close()
     await Promise.race([closed,sleep(1800)])
     if(proc.exitCode===null&&!proc.killed)proc.kill()
     await closed
     if(path.dirname(fs.realpathSync(profile))===fs.realpathSync(dir)&&/^headless-\w{6}$/.test(path.basename(profile))){
       fs.rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:300})
     }
   }
 })
}
