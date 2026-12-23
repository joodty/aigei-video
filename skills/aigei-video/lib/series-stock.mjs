import fs from 'node:fs'
import path from 'node:path'
import {root,read,sha,check,local} from './delivery.mjs'
import {selectCard,pageView,request} from './page-cache.mjs'
import {digest} from './batch-state.mjs'

const rel=f=>path.relative(root,f).replaceAll('\\','/')
function archived(dir,manifest,row){
  const original=manifest.files.find(t=>t.key===row.key)
  check(original&&['file','url','license','sha256'].every(k=>original[k]===row[k]),'原件清单不符 '+row.key)
  check(row.freeCommercialAd===true&&row.thirdPartyCleared===true&&row.attribution==='none','原件权限不符 '+row.key)
  const file=path.resolve(dir,row.file),evidence=local('work',rel(path.resolve(dir,row.evidence)))
  if(row.key!=='font')local('work',rel(file))
  check(sha(file)===row.sha256&&fs.statSync(evidence).size>0,'源文件或凭证异常 '+row.key)
  const archive=(row.archive||[]).map(f=>local('work',rel(path.resolve(dir,f))))
  const {url,license,sha256,author}=row
  return {file,url,license,sha256,author:author||'',evidence,archive,proof:digest([evidence,...archive].map(sha))}
}

// 仅匹配同一交付单下的原音和真实截图，不联网，不沿用批准状态。
export function collect(manifests){
  const stock={items:[],avoid:[]},seen=new Set()
  for(const name of manifests){
    const manifest=local('work',name),dir=path.dirname(manifest),m=read(manifest),rights=read(path.join(dir,'rights.json'))
    stock.avoid.push(m.name)
    const font=rights.find(r=>r.key==='font'&&/OFL|Open Font License/i.test(r.license))
    if(!stock.font&&font)stock.font=archived(dir,m,font)
    const clips=rights.filter(r=>/\.mp3$/i.test(r.file)&&/CCE0/i.test(r.license))
    for(const page of rights.filter(r=>/^https:\/\/www\.aigei\.com\/s\?/.test(r.url)&&/\.jpg$/i.test(r.file))){
      const view=archived(dir,m,page),sheet=read(view.evidence)
      check(sheet.url===view.url&&sheet.cleanShotSha256===view.sha256,'截图凭证不匹配 '+page.key)
      for(const sound of clips){
        const keyword=sheet.keyword
        if(seen.has(keyword)||!sheet.cards?.some(z=>z.url===sound.url))continue
        const card=selectCard(sheet,request({keyword,target:sound.url}))
        if(card.code!=='cce0'||!card.original)continue
        const clip=archived(dir,m,sound)
        check(card.license===clip.license&&card.author===clip.author,'作者或许可不符 '+keyword)
        stock.items.push({keyword,name:card.title,clip,view,show:pageView(sheet,card),source:name,scope:m.scope})
        seen.add(keyword)
      }
    }
  }
  check(stock.font&&stock.items.length>=3,'需要可核对的字体和至少三个搜索词')
  return stock
}
export function asset(a,dir){
  check(sha(a.file)===a.sha256&&digest([a.evidence,...a.archive].map(sha))===a.proof,'原件或存档变化，请复查 '+a.url)
  const relative=f=>path.relative(dir,f).replaceAll('\\','/')
  return {...a,file:relative(a.file),evidence:relative(a.evidence),archive:a.archive.map(relative)}
}
