import {ffmpeg} from '../../skills/aigei-video/lib/env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {indexReviews,labelVersions,rejectedCuts} from './reviews.mjs'
const dir=fileURLToPath(new URL('../',import.meta.url)), root=path.resolve(dir,'..')
process.chdir(dir)
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const stamp=d=>new Date(+d+28800000).toISOString().slice(0,19).replace('T',' ')
const digest=x=>crypto.createHash('sha256').update(x).digest('hex')
const movies=[],byPath=new Map(),seen=new Map(),ids=new Set()
for(const f of fs.readdirSync('data/batches').filter(x=>x.endsWith('.json')).sort()){
 const rows=read('data/batches/'+f)
 for(const m of rows){
 const k=m.file.replaceAll('\\','/')
 if(!/^(out|demo)\/.+\.mp4$/i.test(k)||k.includes('..')||!m.name||!m.category||byPath.has(k))throw Error('检查批次 '+f+' 中的影片 '+k)
 byPath.set(k,{...m,file:k})
 }}
const names={
 'ancient-temple-001':'古寺惊雷破阵','apocalypse-siege-001':'末日围城','cyber-chase-001':'赛博雨巷追逃','game-stars-demo':'星星收集','mcp-pilot':'午夜访客 · 两次试听',
 'model3d-pilots':'3D 初版','model3d-v2':'3D 第二版','model3d-v3':'3D 第三版','model3d-v4':'3D 模型库','music40-trial':'配乐测试','room-model-study':'早期对照','temple-art-test':'古寺惊雷 · 分镜','temple-audition':'古寺惊雷 · 试音','temple-motion':'古寺惊雷 · 视觉','temple-promo-25':'古寺惊雷 · 推广','walk-music':'林间小路','demo':'雨夜对峙 · 旧配音'
}
const variants={'model3d-v4/10':'脸谱 · 待复核','model3d-v2/A':'金蟾模型','model3d-v3/toad':'金蟾赏析','model3d-v3/auto':'汽车','model3d-pilots/race':'赛车','model3d-pilots/town':'街道','model3d-pilots/viewer':'在线浏览','room-model-study/room-A':'家居 A','room-model-study/room-B':'家居 B','room-model-study/music-A':'果汁 A','room-model-study/music-B':'果汁 B','music40-trial/pet':'萌宠','music40-trial/dance':'舞蹈','music40-trial/sport-first':'运动初剪','music40-trial/sport':'运动','temple-art-test/A-single-25s':'单图','temple-art-test/B-grid-25s':'四格','temple-art-test/compare':'对比'}
function walk(folder){
 if(!fs.existsSync(path.join(root,folder)))return
 for(const f of fs.readdirSync(path.join(root,folder),{withFileTypes:true})){
 if(f.isSymbolicLink()||f.name.startsWith('.'))continue
 const k=folder+'/'+f.name
 if(f.isDirectory()){walk(k);continue}
 if(!/\.mp4$/i.test(k)||byPath.has(k))continue
 const b=k.split('/').at(-2),sn=f.name.slice(0,-4),label=names[b]||b,ver=variants[b+'/'+sn]||(/^(video|demo|temple-25s|午夜访客-爱给网MCP|ai-manju-rainy-night-demo-prev-tts)$/.test(sn)?'':sn)
 const category=b.includes('mcp')?'MCP':b.includes('model3d')||sn.startsWith('room-')?'3D 模型':b.includes('music')||sn.startsWith('music-')?'配乐':b.startsWith('game')?'游戏':names[b]?'AI 漫剧':'其他'
 byPath.set(k,{name:[label,ver].filter(Boolean).join(' · '),file:k,category,format:'试片',batch:label,status:names[b]?'试片':'待归类',rights:b==='model3d-v4'?'封面与预览差异、AI 标注待核实':'未核实投放范围'})
 }}
walk('out');walk('demo')
const reviews=indexReviews(path.join(root,'work'))
fs.mkdirSync('assets/thumbs',{recursive:true})
for(const [k,m] of [...byPath,...rejectedCuts(root,reviews)]){
 const file=path.join(root,k),st=fs.statSync(file)
 if(!st.isFile()||!st.size)throw Error('文件未就绪 '+k)
 const hash=digest(fs.readFileSync(file)),poster='assets/thumbs/'+hash.slice(0,20)+'.jpg'
 if(m.reviewOnly&&(m.sha256!==hash||seen.has(hash)))continue
 if(m.sha256&&m.sha256!==hash)throw Error("成片已更换，复核授权及上线状态 "+k)
 if(seen.has(hash)){seen.get(hash).copies=(seen.get(hash).copies||[]).concat(k);continue}
 let id=m.id||digest(k).slice(0,14)
 if(ids.has(id))throw Error('重复编号 '+id)
 ids.add(id)
 let seconds=m.seconds
 if(!seconds){let meta=spawnSync(ffmpeg,['-hide_banner','-i',file],{windowsHide:true,encoding:'utf8'}).stderr.match(/Duration: (\d+):(\d+):([\d.]+)/)
 if(!meta)throw Error('时长读取失败 '+k)
 seconds=meta[1]*3600+meta[2]*60+ +meta[3]}
 if(!fs.existsSync(poster)){
 let at=m.category==='MCP'?.95:m.category==='3D 模型'&&k.includes('model3d-v4')?31:m.category==='配乐'?8:.8
 const proc=spawnSync(ffmpeg,['-v','error','-nostdin','-ss',String(Math.min(at,seconds*.86)),'-i',file,'-frames:v','1','-vf','scale=370:-2','-q:v','3','-y',poster],{windowsHide:true,encoding:'utf8'})
 if(proc.status!==0||!fs.existsSync(poster))throw Error('封面读取失败 '+file)
 }
 let record={...m,id,status:m.status||'待发布',date:m.date||stamp(st.mtime),seconds,poster,version:hash.slice(0,12)}
 const versions=reviews.get(m.sourceId||id),review=versions?.get(hash)
 record.verdict=review?.result||'未验收'
 record.reviewNote=review?.note||''
 record.revised=Boolean(review&&versions.size>1)
 movies.push(record);seen.set(hash,record)
}
labelVersions(movies,read('data/version-groups.json'))
movies.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))
const payload='window.AIGEI_MOVIES='+JSON.stringify({updated:stamp(Date.now()),movies:movies.filter(x=>!x.reviewOnly),reviewOnly:movies.filter(x=>x.reviewOnly)},null,1)+';\n'
fs.writeFileSync('data/catalog.js.tmp',payload);fs.renameSync('data/catalog.js.tmp','data/catalog.js')
console.log(seen.size,'个版本，含本地退回试片',movies.filter(x=>x.reviewOnly).length)
// 本地运营扩展可选，离线快照更新失败不改变本次影片交付结果。
if(fs.existsSync('../skills/aigei-video-ops/store.mjs')&&fs.existsSync('../work')){
 try{(await import('../../skills/aigei-video-ops/store.mjs')).files().snapshot()}
 catch(e){console.warn('选题快照未更新，检查后用 ops.mjs build 重建。',e.message)}
}
