'use strict'
const $=id=>document.getElementById(id)
const h=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const {measure,decision,stages,similarity}=opsMetrics
const online=location.protocol==='http:'
let s=window.AIGEI_OPS,page='review',stage='D3',platform='all',r,order='samples',timer
const picked=new Set()
const pages={review:'效果复盘',templates:'模板库',topics:'选题库',plans:'排产记录'}
const label=x=>x==='current'?'累计':x
const fmt=n=>n==null?'—':Number(n).toFixed(2)
const chip=(txt,cls='')=>`<span class="chip ${cls}">${h(txt)}</span>`
const act=(a,text,id='',cls='')=>`<button class="${cls}" data-action="${a}" data-id="${h(id)}">${h(text)}</button>`
const opt=(id,text)=>`<option value="${h(id)}">${h(text)}</option>`
const empty=text=>`<div class="empty">${h(text)}</div>`
const table=(headers,rows)=>`<div class="table"><table><thead><tr>${headers.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
const metric=(k,v,sub)=>`<div><span class="muted">${k}</span><b>${v}</b><small>${sub}</small></div>`
const clip=x=>`<a href="index.html#${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${h(x.name)} ↗</a>`
const tpl=k=>s.templates.find(x=>x.key===k)
const films=k=>s.rows.filter(x=>x.key===k)
const job=id=>s.jobs.find(j=>j.topicId===id)
const status=t=>job(t.id)?.progress||(t.paused?'暂停':'候选')
const todo=k=>s.topics.filter(t=>t.key===k&&status(t)==='候选')
const find=id=>s.rows.find(x=>x.id===id)
const score=x=>measure(x,platform,stage)
function notify(text){clearTimeout(timer);$('toast').textContent=text;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,5000)}
function dialog(title,body){
  $('modalTitle').textContent=title;$('content').innerHTML=body;$('error').textContent=''
  $('modal').showModal();$('modal').scrollTop=0
}
function download(name,text){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function init(reset=false){
  if(!s)throw Error('缺少快照，请在项目根目录运行 node scripts/setup.mjs。')
  r=s.report||{platforms:[],groups:{},items:{},range:{from:'',to:''}}
  const hash=location.hash.slice(1)
  page=Object.hasOwn(pages,hash)?hash:'review'
  $('offline').hidden=online
  $('platform').innerHTML=opt('all','全部平台')+r.platforms.map(p=>opt(p.code,p.label)).join('')
  if(!r.platforms.some(x=>x.code===platform))platform='all'
  $('platform').value=platform
  const old=reset?'':$('category').value
  $('category').innerHTML=opt('','全部大类')+[...new Set(s.templates.map(t=>t.category))].sort().map(v=>opt(v,v)).join('')
  $('category').value=old
  if(reset){
    $('q').value=''
    const choices={review:['全部形式','有读数','无读数或待到期','无通过记录'],templates:['全部用途','常规','指定试拍','仅供参考'],topics:['候选','全部选题','已排产','制作中','已交付','已上线','暂停','历史作品'],plans:[]}
    $('scope').innerHTML=choices[page].map(x=>opt(x,x)).join('')
  }
  draw()
}
function draw(){
  const review=page==='review',plans=page==='plans'
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+page))
  $('heading').textContent=pages[page]
  const span=r.range.from.slice(0,16)+' 至 '+r.range.to.slice(0,16)
  $('sub').textContent=({review:span+'　·　排除内部测试　·　按初审通过日跟踪'+(r.hasGap?'　⚠ 数据有缺口':''),templates:'按大类和广告形式归类，制作要求沿用原制片指南。',topics:'共 '+s.rows.length+' 部历史作品，'+s.topics.filter(t=>status(t)==='候选').length+' 个候选选题。改版可以关联原片。',plans:'任务单保留排产时的数据和依据。制作进度随作业目录与看片库更新。'})[page]
  $('stage').innerHTML=stages.map(x=>act('stage',label(x),x,x===stage?'on':'')).join('')
  $('stage').hidden=$('platform').hidden=!review&&page!=='topics'
  $('filters').hidden=plans
  $('actions').innerHTML=review?act('brief','复盘草稿')+act('export','导出表格')+act('sync','同步报表','','primary'):page==='topics'?act('suggest','建议排产')+act('add','＋ 新建选题','','primary'):plans?act('reload','刷新进度'):act('goto','查看选题','topics')
  if(!s.report&&review){
    $('sub').textContent='尚未接入报表。可以先浏览模板库和历史作品。'
    $('filters').hidden=$('stage').hidden=$('platform').hidden=$('tray').hidden=true
    $('actions').innerHTML=online?act('sync','同步本机报表','','primary'):''
    $('body').innerHTML=empty('无需账号即可演练。在仓库根目录运行 node skills/aigei-video-ops/ops.mjs demo，查看虚构样例。真实复盘需要单独配置报表服务。')
    return
  }
  if(!s.report&&page==='topics')$('actions').innerHTML=s.templates.length?act('add','＋ 新建选题','','primary'):''
  const q=$('q').value.trim().toLowerCase(),cat=$('category').value,scope=$('scope').value
  const match=(k,extra='')=>(!cat||tpl(k)?.category===cat)&&(k+' '+extra).toLowerCase().includes(q)
  const groups=s.templates.filter(t=>match(t.key,films(t.key).map(x=>[x.name,x.scene,x.product,x.item].join(' ')).join(' ')))
  if(review)renderReview(groups,scope)
  if(page==='templates')renderTemplates(groups.filter(x=>scope==='全部用途'||x.mode===scope))
  if(page==='topics')renderTopics(match,scope)
  if(plans)renderPlans()
  $('tray').hidden=!picked.size||page!=='topics'
  $('tray').innerHTML=`<b>已选 ${picked.size} 条</b><div class="row">${act('clear','清空')}${act('confirm','核对排产','','primary')}</div>`
}
function summary(t){
  const ad=r.groups[t.key]
  const n=films(t.key).filter(x=>score(r.items[x.item]).samples).length
  return {t,ad,n,...score(ad),advice:decision(ad,platform,stage,r,n)}
}
function renderReview(groups,scope){
  const v=score(r.total)
  const items=s.rows.filter(x=>x.item&&score(r.items[x.item]).approved)
  const metrics=metric('历史上线素材',r.total.units,'片库匹配 · 全部大类')+metric('通过链接',v.approved,items.length+' 条不同素材 · '+v.authors+' 人')+
    metric('有读数 / 到期',v.samples+' <span class="muted">/ '+v.eligible+'</span>',label(stage)+' · '+v.pending+' 条待到期')+
    metric('可观测互动',v.interactions??'—','赞、评、藏、转合计')+metric('条均互动',fmt(v.mean),'只计有读数的作品')
  const rows=groups.filter(x=>r.groups[x.key]).map(summary).filter(a=>scope==='全部形式'||(scope==='有读数'?a.samples:scope==='无通过记录'?!a.approved:a.approved&&!a.samples))
  rows.sort((a,b)=>(b[order]??-1)-(a[order]??-1)||b.approved-a.approved||b.ad.units-a.ad.units)
  const max=Math.max(1,...rows.map(a=>a.mean||0))
  const html=rows.map(a=>`<tr><td>${act('detail',a.t.format,a.t.key,'link')}<small>${h(a.t.category)}</small></td>
<td>${a.ad.units}</td><td>${a.ad.preview} / ${a.ad.download}</td><td>${a.submitted} / ${a.approved}</td>
<td>${a.n}</td><td>${a.samples} / ${a.eligible}</td><td>${a.interactions??'—'}</td>
<td>${a.mean==null?'':`<span class="track"><i style="width:${a.mean/max*100}%"></i></span>`}${fmt(a.mean)}</td>
<td>${chip(a.advice,a.advice==='样本少'?'low':a.advice==='复核后扩量'?'':'dim')}</td>
<td>${act('ideas','选题 '+todo(a.t.key).length,a.t.key,'link')}</td></tr>`)
  $('body').innerHTML=`<div class="metrics">${metrics}</div>
<div class="note">上方为所选平台全部大类。站内预览、下载人数不分平台。点击广告形式查看单片、互动明细与对照片。
${v.samples<r.threshold?'<span class="warn">当前读数不足 '+r.threshold+' 条，暂不据此淘汰或扩量。</span>':''}</div>
<div class="title"><h2>广告形式 <span class="muted">· ${rows.length}</span></h2><select id="order" aria-label="排序">${[['samples','读数最多'],['approved','通过最多'],['interactions','互动最多'],['mean','条均互动最高']].map(a=>opt(...a)).join('')}</select></div>
${html.length?table(['广告形式 / 大类','素材','预览 / 下载','提交 / 通过','有读数素材','读数 / 到期','互动','条均互动','建议','可选'],html):empty('此范围没有匹配的历史上线记录。')}
<details><summary>统计口径与建议依据</summary><p>初审通过后按北京时间自然日跟踪。累计使用最近可用读数。站外通过作为发布代理，不代表真实发帖时间。未到期、无读数均不记零。每条链接只在有互动读数时计入均值，互动不等于播放。</p>
<p>同平台 D7 的本组和其他组各有至少 ${r.threshold} 个读数、本组有多条读数素材和多位通过作者时，比较条均互动。建议仅供人工复核，不自动排产。还需核实样本是否集中在单一账号、单片或同一时段。</p></details>`
  $('order').value=order
  $('order').onchange=e=>{order=e.target.value;draw()}
}
function renderTemplates(groups){
  $('body').innerHTML=`<div class="title"><h2>${groups.length} 个分类与形式组合</h2><span class="muted">历史样片和指定试拍单列，不自动启用</span></div>`+
    (groups.length?'<div class="cards">'+groups.sort((a,b)=>b.films-a.films).map(t=>{
      const x=films(t.key)[0]
      return `<article class="card"><div class="row">${chip(t.mode,t.mode==='常规'?'':'dim')}<small>${t.films} 部作品 · ${todo(t.key).length} 个候选</small></div>
      <div class="poster">${x?`<img loading="lazy" src="${h(x.poster)}" alt="">`:''}<div><small>${h(t.category)}</small><h3>${h(t.format)}</h3></div></div>
      <p>${h(t.structure)}</p><p>可替换 · ${h(t.variables)}</p>
      <div class="bottom row"><a href="../${h(t.guide)}" target="_blank" rel="noopener">制片指南 ↗</a>${act('detail','看作品',t.key,'link')}${t.mode==='仅供参考'?'':act('add','新建选题',t.key)}</div></article>`
    }).join('')+'</div>':empty('没有匹配的模板。'))
}
function renderTopics(match,scope){
  if(scope==='历史作品'){
    const list=s.rows.filter(x=>match(x.key,[x.title,x.topic,x.id,x.name,x.item,x.scene,x.product].join(' ')))
    $('body').innerHTML=`<div class="title"><h2>${list.length} 部作品</h2><span class="muted">技术返工按片库版本组合并，优先展示上线版。补录信息来自历史片名与台账。</span></div>`+table(['片名','主模板','应用场景','推广对象','版本数','登记状态',''],list.map(x=>`<tr><td>${clip(x)}<small>${h(x.item||x.id)}</small></td><td>${h(x.key)}</td><td>${h(x.scene||'—')}</td><td>${h(x.product||'—')}${x.derived?' · 补录':''}</td><td>${x.cuts}</td><td>${h(x.status)}</td><td>${act('variant','做对照',x.id,'link')}</td></tr>`))
    return
  }
  const list=s.topics.filter(t=>match(t.key,[t.id,t.name,t.product,t.version,t.scene,t.reason,t.test,find(t.source)?.item].join(' '))&&(scope==='全部选题'||scope===status(t)))
  $('body').innerHTML=`<div class="title"><h2>${h(scope)} · ${list.length}</h2><span class="muted">按当前平台与阶段保留排产依据，选中一题对应一条成片。</span></div>`+
    (list.length?'<div class="cards">'+list.map(t=>{
      const ref=find(t.source),st=status(t),saved=job(t.id),type=tpl(t.key)
      const allow=s.report&&st==='候选'&&type?.mode==='常规'
      const a=summary(type)
      return `<article class="card ${picked.has(t.id)?'checked':''}"><div class="row">${chip(t.id+' · '+t.version,ref?'':'dim')}${allow?`<label><input type="checkbox" data-pick="${h(t.id)}" ${picked.has(t.id)?'checked':''}> 加入排产</label>`:chip(type?.mode==='指定试拍'?'指定试拍':st,'dim')}</div>
      <div><small>${h(t.key)}　·　${h(t.product)}</small><h3>${h(t.name)}</h3></div>
      <p>${h(t.scene)}　${ref?clip(ref):''}</p>
      <p>${h(t.reason)}</p><p><span class="accent">验证</span>　${h(t.test)}</p>
      <div class="bottom row">${act('detail',a.ad?label(stage)+' · '+a.samples+' 条读数 · '+a.advice:'查看试片',t.key,'link')}${saved?act('goto',st,'plans'):act('edit','编辑',t.id)}</div></article>`
    }).join('')+'</div>':empty('暂无匹配选题。可以从模板库或历史作品发起新选题。'))
}
function renderPlans(){
  $('body').innerHTML=s.plans.map(p=>{
    const jobs=s.jobs.filter(j=>j.batch===p.batch)
    return `<div class="title"><div><h2>${h(p.batch)} · ${jobs.length} 条</h2><p>${h(p.created)}　${h(p.note)}</p></div>${act('planJson','导出任务单',p.batch)}</div>
<p>依据　${h(p.range.from)} 至 ${h(p.range.to)} · ${h(p.platform)} / ${label(p.stage)}　<code>work/${h(p.batch)}/plan.json</code></p>
${table(['选题','模板','版本','排产时读数','当时建议','进度','对照复盘'],jobs.map(j=>`<tr><td>${h(j.name)}<small>${h(j.id)}</small></td><td>${h(j.format)}</td><td>${h(j.version)}</td><td>${j.evidence?.samples??'—'}</td><td>${h(j.assessment)}</td><td>${chip(j.progress)}</td><td>${act('compare','查看',j.id,'link')}</td></tr>`))}`
  }).join('')||empty('暂无排产记录。去选题库勾选候选并核对排产，可以生成本地任务单。')
}
function breakdown(row,pl=platform,st=stage){
  const a=measure(row,pl,st)
  return `<p>通过 ${a.approved} 条 · ${a.authors} 人　公开 / 确认 ${a.public} / ${a.confirmed}　有读数 / 到期 ${a.samples} / ${a.eligible}　条均互动 ${fmt(a.mean)}</p><p>赞 / 评 / 藏 / 转　${a.parts.map(x=>x??'—').join(' / ')}</p>`
}
function detail(k){
  const t=tpl(k),ad=r.groups[k]
  const list=films(k).sort((a,b)=>score(r.items[b.item]).samples-score(r.items[a.item]).samples)
  dialog(k,`<p>${h(t.structure)}　<a href="../${t.guide}" target="_blank" rel="noopener">制片指南 ↗</a></p>
  <p>${h($('platform').selectedOptions[0].text)} · ${label(stage)}　${ad?'':'未匹配投放数据'}</p>${ad?breakdown(ad):''}
  <div class="title"><h3>原片与对照</h3>${act('ideas','查看候选 '+todo(k).length,k)}</div>`+
  table(['作品','通过','读数 / 到期','条均互动',''],list.map(x=>{
    const row=r.items[x.item],a=score(row)
    return `<tr><td>${clip(x)}<small>${h(x.item||x.status)}</small></td><td>${row?a.approved:'—'}</td><td>${row?a.samples+' / '+a.eligible:'—'}</td><td>${fmt(a.mean)}</td><td>${act('variant','做对照',x.id,'link')}</td></tr>`
  })))
}
function compare(id){
  const j=s.jobs.find(x=>x.id===id)
  dialog(j.name,`<p>${h(j.reason)}</p><p>验证　${h(j.test)}</p><p>当前报表 · ${h(r.range.from)} 至 ${h(r.range.to)}</p>`+
    [j.source,j.movie].map((key,i)=>{
      const x=find(key),ad=r.items[x?.item]
      return `<div class="title"><h3>${i?'本次 · '+h(j.version):'对照片'}　${x?clip(x):'—'}</h3></div>`+(ad?table(['平台','D1','D3','D7'],r.platforms.map(p=>'<tr><td>'+h(p.label)+'</td>'+['D1','D3','D7'].map(st=>{const v=measure(ad,p.code,st);return `<td>${fmt(v.mean)} (${v.samples}/${v.eligible})</td>`}).join('')+'</tr>')):'<p>暂无可比数据</p>')
    }).join('')+'<p>条均互动（有读数 / 到期），仅比较同平台、同阶段。</p>')
}
function formTopic(t={},k='',source=''){
  const ref=find(source)
  const choices=s.templates.filter(x=>x.mode!=='仅供参考')
  dialog(t.id?'编辑选题':'新建选题',`<form id="topic">
  <input type="hidden" name="id" value="${h(t.id)}">
  <label>主模板<select name="key" required>${opt('','请选择模板')}${choices.map(x=>opt(x.key,x.key+' · '+x.mode)).join('')}</select></label>
  <div class="row"><label>标题<input name="name" maxlength="80" required value="${h(t.name)}"></label><label>营销版本<input name="version" maxlength="32" required value="${h(t.version||(source?'V2':'V1'))}"></label></div>
  <div id="similar" class="note"></div>
  <div class="row"><label>应用场景<input name="scene" maxlength="80" required value="${h(t.scene||ref?.scene)}"></label><label>推广对象<input name="product" maxlength="80" required value="${h(t.product||ref?.product)}"></label></div>
  <label>对照原片<select name="source">${opt('','新选题，无原片')}${s.rows.map(x=>opt(x.id,x.name+' · '+(x.item||x.id))).join('')}</select></label>
  <label>选题依据<textarea name="reason" required maxlength="350">${h(t.reason)}</textarea></label>
  <label>要改变和验证什么<textarea name="test" required maxlength="260">${h(t.test)}</textarea></label>
  <label>状态<select name="paused">${opt('','候选')}${opt('yes','暂停')}</select></label>
  <button class="primary">保存选题</button></form>`)
  const f=$('topic'),e=f.elements
  e.key.value=t.key||(choices.some(x=>x.key===k)?k:'')
  e.source.value=t.source||source;e.paused.value=t.paused?'yes':''
  function similar(){
    const match=[...s.topics,...s.rows].filter(x=>x.id!==t.id).map(x=>({x,v:Math.max(similarity(x.name,e.name.value),similarity(x.scene||'',e.scene.value)*0.65)})).filter(p=>p.v>=0.32).sort((a,b)=>b.v-a.v).slice(0,4)
    $('similar').innerHTML=match.length?'相近记录，请核对　'+match.map(({x})=>x.group?clip(x):h(x.name)).join(' · '):'按标题和场景提示相似记录，排产前还需核对创意是否重复。'
  }
  e.name.oninput=e.scene.oninput=similar;similar()
  f.onsubmit=ev=>{ev.preventDefault();update({action:'topic',...Object.fromEntries(new FormData(f)),paused:!!e.paused.value})}
}
function confirmPlan(){
  const list=s.topics.filter(t=>picked.has(t.id))
  dialog('核对排产 · '+list.length+' 条',`<p>${h($('platform').selectedOptions[0].text)} / ${label(stage)}　${h(r.range.from)} 至 ${h(r.range.to)}</p>`+
    table(['选题','模板','读数','建议'],list.map(t=>{const a=summary(tpl(t.key));return `<tr><td>${h(t.name)}</td><td>${h(a.t.format)}</td><td>${a.samples}</td><td>${h(a.advice)}</td></tr>`}))+
    `<form id="commit"><label>本批安排依据<textarea name="note" required maxlength="500" placeholder="例如，小样本阶段先改开场，其余镜头保持一致。"></textarea></label>
    <p>仅保存本地任务单。未准备素材、调用制片服务或发布。确认后选题将进入已排产状态。</p>
    <button class="primary">生成本地任务单</button></form>`)
  $('commit').onsubmit=e=>{e.preventDefault();update({action:'plan',ids:[...picked],note:e.target.elements.note.value,stage,platform})}
}
async function current(){
  const response=await fetch('/api/state')
  if(!response.ok)throw Error('工作台读取失败')
  s=await response.json()
}
async function update(input){
  const btn=$('modal').querySelector('form button')
  if(btn)btn.disabled=true
  try{
    const response=await fetch('/api/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:s.revision,...input})})
    const data=await response.json()
    if(!response.ok)throw Error(data.error||'未保存')
    s=data
    $('modal').close()
    if(input.action==='plan'){picked.clear();location.hash='plans'}
    if(input.action==='topic'){
      if(input.id)picked.delete(input.id)
      location.hash='topics'
    }
    init(input.action!=='sync')
    if(input.paused){$('scope').value='暂停';draw()}
    notify(input.action==='plan'?'已保存至 work/'+s.plans[0].batch+'/plan.json':input.action==='topic'?'选题已保存':'已更新本地报表')
  }catch(e){$('error').textContent=e.message+'。请检查服务和当前数据后重试。'}finally{if(btn)btn.disabled=false}
}
function sync(){
  dialog('同步本机运营报表',`<form id="sync"><label>开始日期<input name="from" type="date" required value="${r.range.from.slice(0,10)}"></label>
  <label>结束时间（不含，留空读取至最新）<input type="datetime-local" name="to"></label>
  <p>使用北京时间。只读 8768 已采集数据，替换当前工作台快照。已保存任务单保留原来的复盘依据。</p><button class="primary">读取报表</button></form>`)
  $('sync').onsubmit=e=>{e.preventDefault();update({action:'sync',...Object.fromEntries(new FormData(e.target))})}
}
function exportReview(){
  const rows=[...$('body').querySelectorAll('table tr')].map(tr=>[...tr.children].map(cell=>cell.innerText.replace(/\n/g,' / ')))
  if(!rows.length)return notify('当前没有可导出的分组')
  const meta=[r.range.from,r.range.to,$('platform').selectedOptions[0].text,label(stage)]
  const csv=rows.map((row,i)=>[...(i?meta:['通过起点','通过终点','平台','阶段']),...row].map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
  download('广告复盘-'+r.range.to.slice(0,10)+'-'+platform+'-'+stage+'.csv','\uFEFF'+csv)
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]')
  if(!b)return
  const {id,action}=b.dataset
  if(!online&&['sync','add','edit','variant','confirm','reload'].includes(action)){
    dialog('打开本地工作台','<p>当前是只读快照。请在本机工作台操作，原片仍可直接查看。</p><p><a href="http://127.0.0.1:8779/library/ops.html#'+page+'">打开可编辑工作台 ↗</a>　服务未运行时，双击「启动选题工作台.cmd」。</p>')
    return
  }
  switch(action){
    case 'stage':stage=id;draw();break
    case 'detail':detail(id);break
    case 'goto':location.hash=id;break
    case 'add':formTopic({},id);break
    case 'edit':formTopic(s.topics.find(x=>x.id===id));break
    case 'variant':formTopic({},find(id).key,id);break
    case 'brief':download('全平台复盘-'+r.range.to.slice(0,10)+'.md',opsMetrics.brief(s));break
    case 'export':exportReview();break
    case 'ideas':{
      $('modal').close()
      const t=tpl(id)
      history.replaceState(null,'','#topics');init(true)
      $('category').value=t.category;$('q').value=t.format;draw()
      if(!todo(id).length&&t.mode!=='仅供参考'&&online)formTopic({},id)
      break
    }
    case 'sync':sync();break
    case 'clear':picked.clear();draw();break
    case 'suggest':{
      dialog('生成排产建议',`<form id="suggest"><label>希望制作几条<input name="count" required min="1" type="number" value="5"></label>
      <p>取全部常规候选。优先考虑有数据支持的改版，先让不同形式各入选一条，再补其余选题。样本少的只用于探索。不会覆盖已排产记录。</p>
      <p>本次会重新勾选，核对后再生成任务单。</p><button class="primary">生成建议清单</button></form>`)
      $('suggest').onsubmit=ev=>{
        ev.preventDefault()
        const count=Number(ev.target.elements.count.value)
        const list=opsMetrics.suggest(s,platform,stage,count)
        if(!list.length){$('error').textContent='暂无可选的常规选题。';return}
        picked.clear();list.forEach(x=>picked.add(x.id))
        $('scope').value='候选';$('category').value=$('q').value=''
        $('modal').close();draw()
        notify('已建议 '+list.length+' 条'+(list.length<count?'，还差 '+(count-list.length)+' 条，请补充选题':'，请核对后再排产'))
      }
      break
    }
    case 'confirm':confirmPlan();break
    case 'compare':compare(id);break
    case 'planJson':download(id+'.json',JSON.stringify(s.plans.find(x=>x.batch===id),null,2));break
    case 'reload':try{await current();init();notify('已读取片库与作业状态')}catch(e){notify(e.message)}break
  }
})
$('body').onchange=e=>{
  const id=e.target.dataset.pick
  if(id){if(e.target.checked)picked.add(id);else picked.delete(id);draw()}
}
$('close').onclick=()=>$('modal').close()
$('platform').onchange=e=>{platform=e.target.value;draw()}
$('category').onchange=$('scope').onchange=$('q').oninput=draw
window.onhashchange=()=>{init(true);window.scrollTo(0,0)}
async function boot(){
  if(online)await current()
  init(true)
}
boot().catch(e=>{$('body').textContent=e.message})
