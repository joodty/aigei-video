import fs from 'node:fs'
import path from 'node:path'
import {loadImage} from '@napi-rs/canvas'
import {setTimeout as wait} from 'node:timers/promises'
import {local,root,sha,read,check} from './delivery.mjs'
import {openCdpTab} from './cdp.mjs'
import {catalog,verifySelection} from './materials.mjs'
import {setting} from './env.mjs'
import {atomic,digest,stopReason} from './batch-state.mjs'

const width=1440,height=1050
const rel=f=>path.relative(root,f).replaceAll('\\','/')
const targetUrl=q=>'https://www.aigei.com/s?type='+q.kind+'&q='+encodeURIComponent(q.keyword)
export function request(q){
  const keyword=q.keyword?.trim(),kind=q.kind??'cc_sound'
  check(keyword&&['cc_sound','sound','music'].includes(kind),'请提供关键词和有效的音效或配乐分类')
  if(q.target)check(/^https:\/\/www\.aigei\.com\/item\/[^?#\s]+\.html$/.test(q.target),'目标需要完整的爱给网条目网址')
  return {...q,keyword,kind}
}
function matchUrl(url,q){
  const u=new URL(url)
  return u.origin==='https://www.aigei.com'&&u.pathname==='/s'&&u.searchParams.get('type')===q.kind&&
    u.searchParams.get('q')===q.keyword&&u.searchParams.size===2
}
export function selectCard(sheet,q){
  check(sheet.keyword===q.keyword&&matchUrl(sheet.url,q)&&matchUrl(sheet.finalUrl,q),'关键词、站点或分类不符')
  check(sheet.cards?.length,'搜索页没有可识别条目')
  if(!q.target)return null
  const card=sheet.cards.find(x=>x.url===q.target)
  check(card,'本页没有所选条目，换词或换页，不能用同词其他条目替代')
  const [x,y,w,h]=card.rect||[]
  check([x,y,w,h].every(Number.isFinite)&&x>=0&&y>=0&&w>0&&h>0&&x<sheet.cleanWidth&&
    y+h<=sheet.cleanHeight&&x+Math.min(w,450)<=sheet.cleanWidth,'目标条目不在截图可见范围')
  return card
}
export function pageView(sheet,card){
  const h=sheet.rawSize?.[1]||height
  const [x,y,w,row]=card.rect
  const top=Math.min(sheet.cleanHeight-h,Math.max(0,Math.round(y+(row-h)/2)))
  return {crop:[0,0,sheet.cleanWidth,h],scrollTo:top,
    click:[Math.min(.92,(x+Math.min(180,w/2))/sheet.cleanWidth),(y+row/2-top)/h]}
}
async function validate(sheet,q,jpg){
  selectCard(sheet,{...q,target:null})
  check(sha(jpg)===sheet.cleanShotSha256,'截图文件变化')
  const image=await loadImage(jpg)
  check(image.width===sheet.cleanWidth&&image.height===sheet.cleanHeight&&image.width>=1000&&image.height>=height,'截图尺寸异常')
}
function prior(items,card){
  if(!card)return []
  for(const [hash,rows] of items){
    if(!rows.some(x=>!x.pending&&x.url===card.url))continue
    const hits=verifySelection(items,hash).filter(x=>!x.pending&&x.url===card.url&&x.integrity==='一致')
    if(hits.length)return hits.map(({file,sha256,manifest,evidence,license})=>({file,sha256,manifest,evidence,license}))
  }
  return []
}

// 每页只导航一次，在同一页面同时留图和卡片坐标；关闭的仅限本次创建的标签。
export async function browser(){
  const url=setting('CHROME_DEBUG_URL')||'http://127.0.0.1:9223'
  check(/^http:\/\/(?:127\.0\.0\.1|localhost):9223\/?$/.test(url),'仅使用制片 Chrome 9223')
  const tab=await openCdpTab(url)
  const {client}=tab
  return {dispose:()=>tab.dispose(),async capture(q){
    const url=targetUrl(q)
    await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    const old=await client.eval('performance.timeOrigin')
    const nav=await client.send('Page.navigate',{url},10000)
    check(!nav.errorText,'搜索页导航失败')
    let ready=false
    for(let turn=0;turn<32&&!ready;turn++){
      await wait(250)
      try{
        ready=await client.eval('performance.timeOrigin!=='+old+' && document.readyState!=="loading" && !!document.querySelector(".unit-container-audio-item")')
      }catch(e){if(!/context/i.test(e.message))throw e}
    }
    check(ready,'搜索无结果或页面超时')
    await client.eval('('+cleanPage.toString()+')()')
    await wait(500)
    const scan=()=>client.eval('('+pageInfo.toString()+')()')
    let info=await scan()
    // 懒加载可能改变卡片位置，直接在原页等待，不重复导航。
    for(let attempt=0;attempt<2;attempt++){
      for(let turn=0;turn<6;turn++){
        await wait(330)
        const next=await scan()
        if(digest(next)===digest(info))break
        info=next
      }
      check(matchUrl(info.finalUrl,q)&&info.cleanHeight<=16000,'结果页跳转或过长')
      const {data}=await client.send('Page.captureScreenshot',{format:'jpeg',quality:93,fromSurface:true,
        captureBeyondViewport:true,clip:{x:0,y:0,width,height:info.cleanHeight,scale:1}},12000)
      const after=await scan()
      if(digest(info)===digest(after))return {
        record:{...info,url,keyword:q.keyword,at:new Date().toISOString(),rawSize:[width,height]},
        bytes:Buffer.from(data,'base64')}
      info=after
    }
    throw Error('截图时页面重排，需补采')
  }}
}
function cleanPage(){
  document.activeElement?.blur()
  document.querySelectorAll('.modal,.popup,[class*="ad-float"],[class*="guide-pop"],#kiss-translator-fab,#kiss-translator-box,.user-info,.login-info,.user-avatar,.search-history,[class*="login-user"]').forEach(e=>e.style.visibility='hidden')
  window.scrollTo(0,0)
  return true
}
function pageInfo(){
  const cards=[...document.querySelectorAll('.unit-container-audio-item')].map((el,i)=>{
    const a=el.querySelector('.item-view-url a')||el.querySelector('a[href*="/item/"]')
    const lic=el.querySelector('.license[unitlicensewin]'),r=el.getBoundingClientRect()
    return {i,url:a?.href,title:a?.innerText.trim(),code:lic?.getAttribute('unitlicensewin'),
      license:lic?.innerText.trim(),rect:[r.x,r.y,r.width,r.height].map(Math.round)}
  }).filter(c=>c.url&&c.title)
  return {finalUrl:location.href,cleanWidth:innerWidth,cleanHeight:Math.max(innerHeight,document.documentElement.scrollHeight),cards}
}

export async function cachedPage(cache,q,load){
  const file=path.join(cache,digest([2,targetUrl(q),width,height])+'.json')
  if(!q.refresh&&fs.existsSync(file)){
    try{
      const {sheet,checksum}=read(file)
      check(checksum===digest(sheet),'缓存元数据变动')
      const jpg=local('work',sheet.image)
      await validate(sheet,q,jpg)
      return {sheet,hit:true}
    }catch(e){console.error('无效缓存，将补采',q.keyword,e.message)}
  }
  let record,bytes
  if(q.source){
    const source=local('work',q.source)
    record=read(source)
    check(typeof record.cleanShot==='string'&&path.basename(record.cleanShot)===record.cleanShot,'历史截图路径无效')
    const jpg=local('work',rel(path.join(path.dirname(source),record.cleanShot)))
    await validate(record,q,jpg)
    bytes=fs.readFileSync(jpg)
  }else ({record,bytes}=await load(q))
  const folder=path.join(cache,'images')
  fs.mkdirSync(folder,{recursive:true})
  const tmp=fs.mkdtempSync(path.join(folder,'page-')),jpg=path.join(tmp,'full.jpg')
  fs.writeFileSync(jpg,bytes)
  const sheet={...record,cleanShot:'full.jpg',image:rel(jpg),cleanShotSha256:sha(jpg)}
  await validate(sheet,q,jpg)
  atomic(file,{sheet,checksum:digest(sheet)})
  return {sheet,hit:false}
}

export async function pages(queries,store,dir,offline=false){
  check(Array.isArray(queries)&&queries.length,'缺少 pages 查询清单')
  const cache=local('work','work/page-cache-v2'),items=catalog(),seen=new Map(),results=[]
  let tab,failed=0
  try{
    for(const q of queries.map(request)){
      if(store.reason())break
      const url=targetUrl(q),start=Date.now()
      try{
        if(!seen.has(url)){
          const result=await cachedPage(cache,q,async q=>{
            check(!offline,'离线缓存未命中')
            tab??=await browser()
            return tab.capture(q)
          })
          seen.set(url,result)
        }
        const result=seen.get(url),sheet=result.sheet,card=selectCard(sheet,q)
        const source={keyword:q.keyword,url,target:q.target,at:sheet.at,sha256:sheet.cleanShotSha256,image:sheet.image,
          rawSize:sheet.rawSize,cleanWidth:sheet.cleanWidth,cleanHeight:sheet.cleanHeight,
          cards:sheet.cards,selected:card,view:card?pageView(sheet,card):null,localCandidates:prior(items,card)}
        results.push(source)
        store.log('page',{url,hit:result.hit,ms:Date.now()-start,image:sheet.image})
        console.log(result.hit?'复用':'留存',q.keyword,sheet.cards.length,'项',sheet.image)
        result.hit=true
      }catch(e){
        failed++
        results.push({url,target:q.target,error:e.message})
        store.log('page-error',{url,ms:Date.now()-start,error:e.message})
        console.error(q.keyword,e.message)
        const reason=stopReason(e)
        if(reason)store.pause(reason)
        if(tab&&!seen.has(url)){await tab.dispose();tab=null}
      }
      atomic(path.join(dir,'pages.json'),results)
    }
  }finally{await tab?.dispose()}
  if(failed)process.exitCode=1
}
