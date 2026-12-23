// 浏览器与命令行共用。未到期、缺采、无读数均不按零互动处理。
(function(root){
  const stages=['current','D1','D3','D7']
  function measure(row,platform='all',stage='D3'){
    const ext=row?.external?.[platform]||{},s=ext[stage]||{}
    const samples=s.samples||0, eligible=s.eligible||0
    const approved=ext.approved||0
    return {submitted:ext.submitted||0,approved,authors:ext.approvedUsers||0,samples,eligible,
      pending:s.pending||0,confirmed:s.confirmed||0,public:s.public||0,
      interactions:samples?s.interactions:null,mean:samples?s.interactions/samples:null,
      parts:['likes','comments','saves','shares'].map(k=>s[k]??null)}
  }
  function decision(row,platform,stage,report,n){
    if(!row)return '未匹配'
    const v=measure(row,platform,stage)
    if(!v.approved)return v.submitted?'核对审核':'无通过记录'
    if(!v.eligible)return '待到期'
    if(!v.samples)return '无读数'
    if(v.samples<report.threshold)return '样本少'
    if(stage!=='D7'||platform==='all')return '分平台看 D7'
    if(n<2||v.authors<2)return '补充样本'
    const baseline=measure(report.total,platform,stage)
    if(baseline.samples<=v.samples)return '缺少对照'
    const peer=(baseline.interactions-v.interactions)/(baseline.samples-v.samples)
    if(baseline.samples-v.samples<report.threshold)return '对照样本少'
    return v.mean>peer?'复核后扩量':v.mean<peer?'检查改版':'继续观察'
  }
  function normalize(str){return str.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')}
  function similarity(a,b){
    const grams=x=>new Set(Array.from({length:x.length-1},(_,i)=>x.slice(i,i+2)))
    const l=grams(normalize(a)),r=grams(normalize(b))
    return [...l].filter(g=>r.has(g)).length*2/(l.size+r.size||1)
  }
  // 先保证不同拍法各一个候选，再补同模板的其他选题。人工确认前不落盘。
  function suggest(s,platform,stage,count){
    const pool=[]
    for(const topic of s.topics){
      const template=s.templates.find(x=>x.key===topic.key)
      if(template?.mode!=='常规'||topic.paused||s.jobs.some(j=>j.topicId===topic.id))continue
      const ad=s.report.groups[topic.key],view=measure(ad,platform,stage)
      const n=s.rows.filter(x=>x.key===topic.key&&measure(s.report.items[x.item],platform,stage).samples).length
      const advice=decision(ad,platform,stage,s.report,n)
      const original=s.rows.find(x=>x.id===topic.source)
      const ref=measure(s.report.items[original?.item],platform,stage)
      const rank=advice==='复核后扩量'?0:advice==='检查改版'&&ref.samples?1:ref.samples?2:view.samples?3:4
      pool.push({id:topic.id,key:topic.key,name:topic.name,advice,rank,readable:view.samples,sourceSamples:ref.samples,test:topic.test})
    }
    pool.sort((a,b)=>a.rank-b.rank||b.sourceSamples-a.sourceSamples||b.readable-a.readable||a.id.localeCompare(b.id))
    const seen=new Set(),first=[],rest=[]
    for(const x of pool){
      if(seen.has(x.key))rest.push(x)
      else {seen.add(x.key);first.push(x)}
    }
    return first.concat(rest).slice(0,count)
  }
  function brief(s,count=5){
    const r=s.report
    const clean=x=>String(x).replace(/[\n\r|]/g,' ')
    const label=(n,d)=>d?n+' / '+d:'—'
    const mean=a=>a.samples?a.mean.toFixed(2):'—'
    const lines=['# 爱给营销视频复盘草稿','',r.range.from+' 至 '+r.range.to+'（北京时间，排除内部测试）',
      '复检跟踪至 '+r.trackEnd+'。以初审通过近似站外发布。同一素材可有多个通过链接。'+(r.hasGap?'采集有缺口，请先核对覆盖。':''),'']
    const matched=s.rows.filter(x=>r.items[x.item])
    const overall=measure(r.total,'all','current')
    lines.push('## 生产与分发','',
      '按作品合并技术返工后，片库中代表版本制作时间落在本期的有 '+s.rows.filter(x=>x.date>=r.range.from&&x.date<r.range.to).length+' 部（含试片）。历史上线登记 '+r.total.units+' 条，不能据此计算本期新上线数。',
      '站内预览 '+r.total.preview+' 人，下载 '+r.total.download+' 人。站外提交 '+overall.submitted+' 条，初审通过 '+overall.approved+' 条，涉及 '+matched.filter(x=>measure(r.items[x.item],'all','current').approved).length+' 条素材、'+overall.authors+' 名通过用户。提交和通过各按事件时间统计。',
      '本报表未提供观看者回站、注册或付费归因。','','## 各平台同阶段表现','',
      '|平台|阶段|有读数 / 到期|待到期|确认公开 / 已确认|互动|条均互动|','|---|---|---:|---:|---:|---:|---:|')
    for(const p of [{code:'all',label:'全部'},...r.platforms]){
      for(const stage of ['D1','D3','D7']){
        const a=measure(r.total,p.code,stage)
        if(a.approved||p.code==='all')lines.push([p.label,stage,label(a.samples,a.eligible),a.pending,label(a.public,a.confirmed),a.interactions??'—',mean(a)].join(' | '))
      }
    }
    lines.push('','互动为可读的赞、评、藏、转之和。缺失不算零。各平台读数字段可能不同，不能据此推算播放。','','## 分形式复盘与代表作','')
    for(const [key,row] of Object.entries(r.groups)){
      const d3=measure(row,'all','D3'),d7=measure(row,'all','D7')
      if(!d3.approved)continue
      const samples=matched.filter(x=>x.key===key).map(x=>[x,measure(r.items[x.item],'all','D3')]).filter(([,v])=>v.samples).sort((a,b)=>b[1].interactions-a[1].interactions)
      const clip=samples[0]?.[0]
      lines.push('- '+clean(key)+' · 通过 '+d3.approved+'，D3 条均 '+mean(d3)+'（'+d3.samples+' 条），D7 条均 '+mean(d7)+'（'+d7.samples+' 条）。'+(clip?'D3 复核样本《'+clean(clip.name)+'》 #'+clip.item:'暂无 D3 可读样本。'))
    }
    lines.push('','## 下批候选（未排产）','','先核对单平台 D7 及原片差异，再决定投产。读数不足 '+r.threshold+' 条只建议探索。','')
    for(const a of suggest(s,'all','D3',count))lines.push('- '+a.id+' '+clean(a.name)+' · '+a.advice+'，原片 D3 有 '+a.sourceSamples+' 条读数。'+clean(a.test))
    return lines.join('\n')+'\n'
  }
  root.opsMetrics={measure,decision,stages,normalize,similarity,suggest,brief}
})(globalThis)
