'use strict'
const $=id=>document.getElementById(id),data=window.AIGEI_MOVIES,all=data.movies.concat(data.reviewOnly||[]).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',heart:'M12 21 4.2 13.2C-2 6.6 6.1-.1 12 6c5.9-6.1 14 0.6 7.8 7.2Z',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',film:'M3 4h18v16H3zM3 8h18M7 4l2 4m4-4 2 4M10 12l5 2.5-5 2.5Z',game:'M8 6h8c4 0 4 2 5 7l1 5q-2 4-6-1.5H8Q4 22 2 18l1-5q1-7 5-7ZM8 9v5m-2.5-2.5h5M15 13h.3M18 10h.3',music:'M9 17V5l12-2v12M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0M21 15a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0',cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10',link:'M9 15l6-6M6.5 10 4 12.5a5.3 5.3 0 0 0 7.5 7.5l3-3M17.5 14l2.5-2.5A5.3 5.3 0 0 0 12.5 4l-3 3',search:'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 1 1 13.6 0M15.5 15.5 21 21',export:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',close:'m6 6 12 12M6 18 18 6',play:'M7 4v16l13-8z'}
function icon(key){return '<svg aria-hidden="true" class="ico-'+key+'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[key]+'"/></svg>'}
document.querySelectorAll('[data-ico]').forEach(n=>n.innerHTML=icon(n.dataset.ico))
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem('aigei:v1:'+k))??def}catch{return def}},save=(k,v)=>{try{localStorage.setItem('aigei:v1:'+k,JSON.stringify(v))}catch{}}
let fav=new Set(read('favorites',[])),recent=read('recent',[]),layout=read('layout','grid'),nav='全部作品',filter='best',shown=[],current=null,queue=[]
const cat={'MCP':'link','游戏':'game','AI 漫剧':'film','配乐':'music','3D 模型':'cube'}
const time=t=>String(Math.floor(Math.round(t)/60)).padStart(2,'0')+':'+String(Math.round(t)%60).padStart(2,'0')
const views={
 best:['最新合格',m=>m.latestApproved,'每条作品只显示最新通过验收的版本'],
 changed:['修改后已合格',m=>m.latestApproved&&m.revised,'仅显示改过且通过验收的最新版本'],
 redo:['需返工',m=>m.verdict==='需返工'&&!m.archived,'当前仍需修改的作品，已经修好的退回片可在历史版本中查看'],
 pending:['待复核',m=>m.verdict==='待复核'||m.verdict==='未验收','包括未完成复核和没有验收记录的片子'],
 history:['历史版本',m=>m.archived,'仅显示已有后续版本的旧片，验收结果单独标注'],
 all:['全部版本',()=>true,'含原版和修订版，验收与发布状态分别显示']
}
const family=new Map()
for(const m of all){
 if(!family.has(m.group))family.set(m.group,[])
 family.get(m.group).push(m)
}
for(const list of family.values())list.sort((a,b)=>b.edition-a.edition)
function tags(m){
 const state=m.verdict==='合格'?'ok':m.verdict==='需返工'?'bad':'pending'
 return '<span class="reviewLabels"><span class="pill '+state+'">'+(m.resolved?'曾退回 · 已修好':esc(m.verdict))+'</span>'+
 (m.revised?'<span class="pill revised">修改版'+(m.edition>1?' V'+m.edition:'')+'</span>':m.hasHistory?'<span class="pill">原版</span>':'')+
 (m.archived?'<span class="pill">旧版</span>':'')+'</span>'
}
function versions(m){
 if(!m.hasHistory)return ''
 const list=family.get(m.group)
 return '<div class="history"><b>切换版本</b>'+list.map(x=>'<button type="button" data-version="'+esc(x.id)+'" aria-pressed="'+(x===m)+'"><span>'+(x.edition===1?(x.revised?'修改版':'原版'):'修改版 V'+x.edition)+'</span><span>'+(x.latestApproved?'最新合格':esc(x.verdict))+'</span><time>'+esc(x.date.slice(5,16))+'</time></button>').join('')+'</div>'
}
const url=m=>'../'+m.file.split('/').map(encodeURIComponent).join('/')+'?v='+m.version
const matchNav=(x,n)=>n==='全部作品'||(n==='我的收藏'?fav.has(x.id):n==='最近看过'?recent.includes(x.id):n===x.category||(x.scene===n||x.category==='MCP'&&(n==='AI 漫剧'&&x.batch.includes('漫剧')||n==='游戏'&&x.batch.includes('游戏'))))
const badge=x=>'<span class="status '+(x.status==='已上线'?'live':x.status==='试片'?'':'wait')+'"><i></i>'+esc(x.status)+'</span>'
const fill=(id,label,values)=>$(id).innerHTML='<option value="">'+label+'</option>'+[...new Set(values)].filter(Boolean).map(v=>'<option>'+esc(v)+'</option>').join('')
fill('batch','全部批次',all.map(x=>x.batch));fill('date','全部日期',all.map(x=>x.date.slice(0,10)))
$('updated').textContent='更新于 '+data.updated.slice(5,16)
function sidebar(){
 const item=([s,ico])=>'<button class="navItem '+(s===nav?'active':'')+'" data-nav="'+esc(s)+'" aria-pressed="'+(s===nav)+'">'+icon(ico)+esc(s)+'<em>'+all.filter(x=>views[filter][1](x)&&matchNav(x,s)).length+'</em></button>'
 $('side').innerHTML=[['全部作品','grid'],['我的收藏','heart'],['最近看过','clock']].map(item).join('')+'<div class="legend">作品分类</div>'+[...new Set(Object.keys(cat).concat(all.map(x=>x.category)))].filter(s=>all.some(x=>x.category===s)).map(s=>item([s,cat[s]||'film'])).join('')
}
function draw(){
 sidebar()
 $('title').textContent=$('crumb').textContent=nav
 const query=$('search').value.toLowerCase().trim().split(/\s+/)
 const status=$('publish').value
 const pool=all.filter(x=>matchNav(x,nav)&&(!status||x.status===status||status==='待上线'&&!['已上线','试片'].includes(x.status))&&(!$('batch').value||x.batch===$('batch').value)&&(!$('date').value||x.date.startsWith($('date').value))&&query.every(t=>[x.category,x.scene,x.product,x.name,x.id,x.title,x.topic,x.format,x.batch,x.tags,x.date,x.item,x.voice,x.rights,x.verdict].join(' ').toLowerCase().includes(t)))
 $('reviewTabs').innerHTML=Object.entries(views).map(([key,[label,test]])=>'<button data-filter="'+key+'" aria-pressed="'+(filter===key)+'">'+label+'<em>'+pool.filter(test).length+'</em></button>').join('')
 shown=pool.filter(views[filter][1])
 $('scopeHint').textContent=views[filter][2]
 const s=$('sort').value
 if(s==='old')shown.reverse()
 else if(s==='short')shown.sort((a,b)=>a.seconds-b.seconds)
 else if(s==='name')shown.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'))
 else if(nav==='最近看过')shown.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id))
 $('count').textContent=shown.length+' 部'
 $('empty').hidden=shown.length>0;$('hint').textContent=nav==='我的收藏'?'点击海报右上角的爱心来收藏作品。':nav==='最近看过'?'播放过的作品会显示在这里。':pool.length?'切换到「全部版本」可查看当前范围内的 '+pool.length+' 个版本。':'试试清空关键词或调整筛选条件。'
 $('export').disabled=!shown.length
 $('movies').className=layout
 for(let s of ['grid','list']){$(s+'View').className=layout===s?'on':'';$(s+'View').setAttribute('aria-pressed',layout===s)}
 $('movies').innerHTML=shown.map((m,i)=>'<article class="film"><button class="open" data-id="'+esc(m.id)+'" data-i="'+i+'" title="'+esc(m.title||m.name)+'" aria-label="播放 '+esc(m.name)+'"><span class="pic"><img loading="'+(i<9?'eager':'lazy')+'" src="'+esc(m.poster)+'" alt=""><span class="time">'+time(m.seconds)+'</span><span class="play">'+icon('play')+'</span></span><span class="label"><strong>'+esc(m.name)+'</strong>'+badge(m)+'</span>'+tags(m)+'<span class="meta"><span>'+esc(m.category==='MCP'?m.batch:m.category+' · '+(m.format==='站内搜索+分层试听'?'音效演示':m.format))+'</span>'+(m.rights?.includes('例外')?'<em>例外</em>':'')+'<span class="ext">'+esc(m.item?'#'+m.item:'')+'</span><time>'+m.date.slice(5,10)+'</time></span></button><button class="fav" aria-pressed="'+fav.has(m.id)+'" data-fav="'+i+'" aria-label="收藏 '+esc(m.name)+'">'+icon('heart')+'</button></article>').join('')
}
function reset(){for(let id of ['batch','date','search','publish'])$(id).value='';$('sort').value='new'}
$('side').onclick=e=>{let b=e.target.closest('[data-nav]');if(!b)return;nav=b.dataset.nav;reset();draw();window.scrollTo(0,0);$('side').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})}
$('reviewTabs').onclick=e=>{const b=e.target.closest('[data-filter]');if(b){filter=b.dataset.filter;draw()}}
$('reset').onclick=()=>{reset();nav='全部作品';filter='all';draw()}
for(let k of ['batch','date','sort','publish'])$(k).onchange=draw
$('search').oninput=draw
for(let s of ['grid','list'])$(s+'View').onclick=()=>{layout=s;save('layout',s);draw()}
function heart(m){fav.has(m.id)?fav.delete(m.id):fav.add(m.id);save('favorites',[...fav]);draw();if(current)$('star').setAttribute('aria-pressed',fav.has(current.id))}
$('movies').onclick=e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.fav!==undefined)heart(shown[b.dataset.fav]);else{queue=shown.slice();play(+b.dataset.i)}}
const v=$('player'),dialog=$('viewer')
let queueIndex=0
$('details').onclick=e=>{
 const b=e.target.closest('[data-version]')
 if(!b)return
 const m=family.get(current.group).find(x=>x.id===b.dataset.version)
 if(m&&m!==current)play(queueIndex,true,m)
}
function play(i,autoplay=true,alternate=null){
 if(!queue[i])return
 queueIndex=i
 let m=current=alternate||queue[i]
 if(!dialog.open)dialog.showModal()
 document.body.style.overflow='hidden';dialog.querySelector('.inside').scrollTop=dialog.querySelector('.info').scrollTop=0
 $('pos').textContent=(i+1)+' / '+queue.length;$('star').innerHTML=icon('heart');$('star').setAttribute('aria-pressed',fav.has(m.id))
 $('prev').disabled=i===0;$('next').disabled=i===queue.length-1
 const fields=[['批次',m.batch],['制作时间',m.date],['应用场景',m.scene],['推广对象',m.product],['形式',m.format],['关键词',m.tags],['配音',m.voice],['素材 ID',m.item],['站内创建',m.created],['搜索 / 推荐',m.rate?'倍率 '+m.rate+'　加分 '+m.add+(m.idx==='SUCC'?'　已重建索引':''):''],['授权记录',m.rights]]
 if(m.sampled)fields.push(['分享奖励抽查',(m.placementNote||(m.page?'第 '+m.page+' 页':'前 '+m.range+' 页未见'))+' · '+m.sampled])
 const replacement=m.verdict==='需返工'&&family.get(m.group).find(x=>x.latestApproved&&x.edition>m.edition)
 const note=m.reviewNote||(replacement?.reviewNote?'后续版本已修正。'+replacement.reviewNote:'')
 $('details').innerHTML='<div class="outcome">'+tags(m)+badge(m)+'</div><h2>'+esc(m.name)+'</h2><p>'+esc(m.title||m.topic||m.batch)+'</p>'+versions(m)+(note?'<div class="reviewNote">'+esc(note)+'</div>':'')+'<dl>'+fields.filter(x=>x[1]).map(([k,a])=>'<dt>'+k+'</dt><dd class="'+(/例外|待核实/.test(a)?'warn':'')+'">'+esc(a)+'</dd>').join('')+'</dl><div class="links"><a target="_blank" rel="noopener" href="'+esc(url(m))+'">打开当前视频 ↗</a>'+(/^https:\/\/www\.aigei\.com\/item\//.test(m.url)?'<a target="_blank" rel="noopener" href="'+esc(m.url)+'">站内详情 ↗</a>':'')+'</div>'
 v.poster=m.poster;v.src=url(m);if(autoplay)v.play().catch(()=>{})
 try{history.replaceState(null,'','#'+encodeURIComponent(m.id))}catch{}
}
v.onplaying=()=>{if(current){recent=[current.id,...recent.filter(x=>x!==current.id)].slice(0,200);save('recent',recent);sidebar()}}
$('star').onclick=()=>heart(current)
$('prev').onclick=()=>play(queueIndex-1)
$('next').onclick=()=>play(queueIndex+1)
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
dialog.onclose=()=>{current=null;v.pause();v.removeAttribute('src');v.load();document.body.style.overflow='';try{history.replaceState(null,'',location.href.split('#')[0])}catch{}if(nav==='最近看过')draw()}
document.addEventListener('keydown',e=>{
 if(dialog.open){if(e.target===v)return;if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click()}
 else if(e.key==='/'&&e.target!==$('search')){e.preventDefault();$('search').focus()}
})
$('export').onclick=()=>{
 const toCSV=a=>a.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')
 const rows=[['制片编号','片名','类别','批次','应用场景','推广对象','广告形式','主题','关键词','制作时间（北京时间）','时长（秒）','发布状态','验收结果','版本','最新合格','素材ID','站内创建时间','索引状态','倍率','加分','授权记录','站内链接','文件'],...shown.map(x=>[x.id,x.name,x.category,x.batch,x.scene,x.product,x.format,x.topic,x.tags,x.date,x.seconds,x.status,x.verdict,x.revised?(x.edition>1?'修改版 V'+x.edition:'修改版'):'原版',x.latestApproved?'是':'否',x.item,x.created,x.idx,x.rate,x.add,x.rights,x.url,x.file])]
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(toCSV).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='爱给看片库-'+nav+'-'+shown.length+'部.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const requestedView=new URLSearchParams(location.search).get('view')
if(Object.hasOwn(views,requestedView))filter=requestedView
draw()
if(location.hash){let id=decodeURIComponent(location.hash.slice(1));queue=shown.some(x=>x.id===id)?shown.slice():all.slice();play(queue.findIndex(x=>x.id===id),false)}
