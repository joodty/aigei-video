import {setTimeout as delay} from 'node:timers/promises'
import {tap,wait,scroll,back,enter,record,readPanel,switchToPinyin,holdPreview} from './app-device.mjs'

const exact=(nodes,s)=>nodes.find(n=>n.text===s)
const match=(nodes,re)=>nodes.find(n=>re.test(n.text))
const flat=s=>s.replace(/\s/g,'')
const same=(a,b)=>flat(a)===flat(b)
const visible=n=>n.y>45&&n.y<1168
const tabs=n=>n.some(x=>/^首页\nTab /.test(x.text))
const audio=j=>['sfx','similar'].includes(j.kind)
const area=j=>audio(j)?j.category||'音效':j.kind==='pack'?'视频':'在线设计'
const field=(n,j)=>match(n,j.kind==='design'?/^搜 (云设计|在线设计)/:new RegExp('^搜 '+area(j)))
const words=t=>typeof t==='string'&&t.trim().length&&t.length<150
const pinyin=a=>Array.isArray(a)&&a.length>0&&a.every(s=>typeof s==='string'&&/^[a-z0-9]{1,48}$/.test(s))
export function validate(j){
  if(!j||typeof j.id!=='string'||!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(j.id)||/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(j.id))throw Error('作业编号不合法')
  if(!['sfx','similar','design','pack'].includes(j.kind)||!words(j.keyword)||!words(j.target))throw Error(j.id+' 需要类型、关键词和目标标题')
  if(j.category!==undefined&&(!audio(j)||!['音效','配乐'].includes(j.category)))throw Error(j.id+' 分类错误')
  if(j.pinyin!==undefined&&!pinyin(j.pinyin))throw Error(j.id+' 拼音格式错误')
  if(j.kind==='pack'&&(!words(j.video)||!/\.(mp4|mov|m4v)$/i.test(j.video)))throw Error('指定包内视频文件名')
  if(j.kind==='design'&&(!words(j.from)||!words(j.to)||same(j.from,j.to)||!pinyin(j.toPinyin)))throw Error('请指定不同的原文、新文字及新文字拼音')
  if(j.occurrence!==undefined&&(!Number.isInteger(j.occurrence)||j.occurrence<1||j.occurrence>5))throw Error('同屏序号必须是 1～5')
  if(j.scrolls!==undefined&&(!Number.isInteger(j.scrolls)||j.scrolls<0||j.scrolls>15))throw Error('翻页上限必须是 0～15')
}
export function card(nodes,j){
  const hits=nodes.filter(x=>visible(x)&&!x.edit&&x.t>=200&&x.t<1090&&x.text.split('\n').some(s=>same(s,j.target)))
    .filter(x=>!audio(j)||(x.b-x.t>80&&!x.text.startsWith('查看音频详情')&&x.t<1030))
  if(j.occurrence)return hits[j.occurrence-1]
  if(hits.length>1)throw Error('同屏同名素材，请换用唯一标题')
  return hits[0]
}
const loaded=(label,ms=32000)=>wait(n=>n.length&&n,label,ms)
async function ready(test,label,ms=26000){
  console.log('等待',label)
  let retried=false
  for(;;){
    const r=await wait(n=>exact(n,'重新加载')?{retry:exact(n,'重新加载')}:(test(n)?{nodes:n}:null),label,ms)
    if(!r.retry)return r.nodes
    if(retried)throw Error(label+' 加载失败')
    retried=true
    await tap(r.retry,1100)
  }
}
async function searchPage(j,n){
  for(let i=0;i<9;i++){
    console.log('定位',area(j),i+1)
    if(n.some(x=>x.edit&&x.text===j.keyword)&&(exact(n,'免费')||j.kind==='design'&&listReady(n,j)))return n
    if(n.some(x=>x.edit)&&field(n,j)&&!match(n,/^免费$|^综合$/))return n
    if(tabs(n)){
      if(j.kind==='design'){
        const home=match(n,/^首页\nTab /)
        if(!exact(n,'全站搜索')){await tap(home);n=await ready(a=>exact(a,'全站搜索'),'首页')}
        for(const up of [false,true,false]){
          if(n.some(x=>x.text==='在线设计'&&visible(x)))break
          await scroll(up,!up)
          await delay(950)
          n=await loaded('在线设计入口')
        }
        const icon=n.find(x=>x.text==='在线设计'&&visible(x))
        if(!icon)throw Error('首页未找到在线设计图标')
        await tap(icon)
        n=await ready(a=>field(a,j),'在线设计')
      }else if(!field(n,j)){
        const tab=n.find(x=>x.text.startsWith(area(j)+'\nTab '))
        await tap(tab)
        n=await ready(a=>field(a,j),'分类搜索')
      }
    }
    const box=field(n,j)
    if(box&&!n.some(x=>x.edit)){
      await tap(box)
      return ready(a=>a.some(x=>x.edit)||exact(a,j.keyword),'搜索框')
    }
    if(match(n,/修改文字|放弃修改|确认退出|确认支付|确认购买/))throw Error('有未完成的编辑或确认弹窗，留待人工处理')
    await back()
    n=await loaded('返回搜索页')
  }
  throw Error('无法从当前页返回分类，请停在 APP 首页')
}
async function findCard(j,initial){
  let n=await searchPage(j,initial)
  const current=n.some(x=>x.edit&&x.text===j.keyword)&&(exact(n,'免费')||j.kind==='design'&&listReady(n,j))
  if(current&&card(n,j))return locate(n,j)
  if(current&&j.kind==='design'){await scroll(true);n=await loaded('返回设计列表顶部')}
  const chip=n.find(x=>x.text===j.keyword&&x.y>145&&visible(x)&&!x.edit)
  if(!current&&chip)await tap(chip,1000)
  else if(!current){
    let input=n.find(x=>x.edit)
    if(!input||!j.pinyin)throw Error('历史词不存在，需提供拼音')
    if(!input.focused)await tap(input)
    await enter(j.pinyin,!!input.text)
    n=await loaded('核对输入')
    if(n.some(x=>x.edit&&flat(x.text)===j.pinyin.join(''))&&/[\u4e00-\u9fff]/.test(j.keyword)){
      await switchToPinyin()
      await enter(j.pinyin,true)
      n=await loaded('核对中文输入')
    }
    if(!n.some(x=>x.edit&&x.text===j.keyword))throw Error('输入法结果与关键词不符，未提交')
    await tap(exact(n,'搜索'),1000)
  }
  if(!current)n=await ready(a=>exact(a,'免费')||card(a,j)||
    (j.kind==='pack'&&match(a,/^视频模[板版]/))||
    (j.kind==='design'&&listReady(a,j)),'搜索结果',65000)
  if(j.kind==='pack'){
    const tab=match(n,/^视频模[板版]/)
    if(tab&&!exact(n,'免费')){
      await tap(tab,1300)
      n=await ready(a=>exact(a,'免费')||listReady(a,j),'视频模板分类',40000)
    }
    if(!exact(n,'免费')){
      n=await ready(a=>exact(a,'免费')||listReady(a,j),'视频模板列表',55000)
      for(let i=0;i<3&&!exact(n,'免费');i++){
        await scroll(true)
        n=await loaded('模板筛选')
      }
    }
  }
  if(j.kind!=='design'){
    const free=exact(n,'免费')
    if(!free)throw Error('找不到免费筛选')
    await tap(free,1300)
    n=await ready(a=>listReady(a,j),'筛选结果',55000)
  }
  return locate(n,j)
}
function listReady(n,j){
  return n.some(x=>x.y>340&&x.y<1060&&x.b-x.t>70&&!x.text.startsWith('查看音频详情')&&
    (audio(j)?/\d+:\d+/.test(x.text):x.text.length>5))
}
async function locate(n,j){
  let previous=''
  for(let i=0;i<=(j.scrolls??10);i++){
    const c=card(n,j)
    if(c)return {c,n}
    const page=n.filter(x=>x.y>405&&x.y<1080).map(x=>x.text).join('|')
    if(i===(j.scrolls??10)||(page&&page===previous))break
    previous=page
    await scroll()
    n=await ready(a=>listReady(a,j)||card(a,j),'列表翻页',23000)
  }
  throw Error('列表中未找到目标 '+j.target)
}
const detailTitle=(n,j)=>n.some(x=>x.t<350&&same(x.text,j.target))
async function sound(j,dir,c){
  return record(dir,async mark=>{
    mark('搜索结果')
    await delay(1100)
    await tap({x:c.x,y:c.t+Math.min(35,Math.floor((c.b-c.t)/2))},900)
    mark('打开音频')
    const d=await ready(n=>detailTitle(n,j)&&match(n,/^以声搜声/),'音频详情',50000)
    mark('目标音频详情')
    await delay(1900)
    if(j.kind==='similar'){
      await tap(match(d,/^以声搜声/),1200)
      mark('以声搜声')
      await ready(n=>match(n,/^以声搜声/)&&exact(n,'免费')&&n.some(x=>x.y>380&&x.text.length>2),'相似音频列表',78000)
      mark('相似结果')
      await delay(2000)
    }
  })
}
export async function shoot(j,dir){
  const initial=await loaded('读取 APP 当前页面')
  if(j.kind==='pack'&&detailTitle(initial,j)&&packButton(initial))return pack(j,dir)
  if(j.kind==='design'&&detailTitle(initial,j)&&match(initial,/换文字/))return design(j,dir)
  const {c}=await findCard(j,initial)
  if(audio(j))return sound(j,dir,c)
  await tap(c,1200)
  if(j.kind==='pack')return pack(j,dir)
  return design(j,dir)
}

const normFile=t=>flat(t.normalize('NFKC')).replace(/[一_—](?=\d)/g,'_').replace(/\((mp4|mov|m4v)\)/i,'.$1').toLowerCase()
export function fileNode(n,video){
  const entries=n.filter(x=>visible(x)&&x.t>395&&x.text.split('\n').some(v=>normFile(v)===normFile(video)))
  if(entries.length!==1)throw Error('包内找不到唯一对应视频 '+video)
  return entries[0]
}
const packButton=n=>n.find(x=>x.text==='压缩包'&&x.y>940&&visible(x))
async function panel(dir,test,label,timeout=26000){
  const end=Date.now()+timeout
  do{
    const nodes=readPanel(dir)
    if(exact(nodes,'压缩包浏览器')&&test(nodes))return nodes
    await delay(650)
  }while(Date.now()<end)
  throw Error('未识别到'+label)
}
async function pack(j,dir){
  const d=await ready(n=>detailTitle(n,j)&&packButton(n),'模板详情及压缩包按钮')
  return record(dir,async mark=>{
    mark('模板预览和压缩包入口')
    await delay(2400)
    await tap(packButton(d),1500)
    mark('打开压缩包')
    const videoTab=n=>match(n,/^视频\s*[(（]?\s*[1-9]/)
    const tree=await panel(dir,videoTab,'压缩包目录及视频分类',38000)
    await tap(videoTab(tree),900)
    mark('包内视频列表')
    const files=await panel(dir,n=>n.some(x=>x.t>395&&normFile(x.text).includes(normFile(j.video))),'包内视频文件')
    const file=fileNode(files,j.video)
    await tap({x:file.x,y:Math.max(430,file.t-105)},2200)
    mark('点击包内视频')
    await panel(dir,n=>n.some(x=>x.y>715&&normFile(x.text).startsWith(normFile(j.video)+'(')),'播放器中的目标文件名',22000)
    mark('播放器已打开')
    await delay(3800)
  })
}
export function editButton(n,from){
  const rows=n.filter(x=>x.y>330&&x.y<1050&&x.text.split('\n').some(s=>same(s,from)))
  if(rows.length!==1)throw Error('原文找不到或不唯一')
  const row=rows[0],button=n.find(x=>x.text==='修改'&&Math.abs(row.y-x.y)<45)
  if(button)return button
  if(row.text.includes('修改')&&row.r>610)return {x:row.r-52,y:row.y}
  throw Error('未找到文字行的修改入口')
}
class EnglishMode extends Error {}
async function design(j,dir){
  let result
  try{result=await recordDesign(j,dir)}
  catch(e){
    if(!(e instanceof EnglishMode))throw e
    result=await recordDesign(j,dir,false)
  }
  return {...result,previewDuration:holdPreview(dir)}
}
async function recordDesign(j,dir,allowRetry=true){
  const d=await ready(n=>detailTitle(n,j)&&match(n,/换文字/),'可改字的设计详情')
  const edit=editButton(d,j.from)
  return record(dir,async mark=>{
    mark('原始设计')
    await delay(1400)
    await tap(edit,500)
    const panel=await ready(n=>exact(n,'修改文字')&&n.some(x=>x.edit&&same(x.text,j.from)),'改字面板')
    const input=panel.find(x=>x.edit&&same(x.text,j.from))
    if(!input.focused)await tap(input)
    mark('修改文字')
    await enter(j.toPinyin,true)
    const typed=await loaded('核对修改文字')
    if(!typed.some(x=>x.edit&&same(x.text,j.to))){
      const cancel=exact(typed,'取消')
      const english=typed.some(x=>x.edit&&flat(x.text)===j.toPinyin.join(''))
      if(allowRetry&&english&&cancel&&/[\u4e00-\u9fff]/.test(j.to)){
        await switchToPinyin()
        await tap(cancel)
        throw new EnglishMode('已切换中文输入法，重录当前设计')
      }
      if(cancel)await tap(cancel)
      throw Error('文字和预期不符，未提交')
    }
    await tap(exact(typed,'完成'),1200)
    mark('更新预览')
    await ready(n=>!match(n,/修改中|更新预览|修改文字/)&&n.some(x=>!x.edit&&x.text.split('\n').some(s=>same(s,j.to))),'确认新文字',88000)
    mark('新文字就绪')
    await delay(2400)
  })
}
