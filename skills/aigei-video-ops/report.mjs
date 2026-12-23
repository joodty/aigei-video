import {keyOf} from './templates.mjs'
import {check} from '../aigei-video/lib/delivery.mjs'

async function readApi(path){
  const response=await fetch('http://127.0.0.1:8768/api/'+path,{signal:AbortSignal.timeout(30000),redirect:'error'})
  check(response.ok,'本机运营报表返回 '+response.status)
  return response.json()
}
export async function pull(from,to){
  const status=await readApi('status')
  const end=status.sourceThrough?.slice(0,16).replace(' ','T')
  check(end,'报表未提供采集截止时间')
  from=from||'2026-12-14'
  to=to||end
  if(from.length===10)from+='T00:00'
  if(to.length===10)to+='T00:00'
  check([from,to].every(t=>/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t))&&from<to&&to<=end,'时间范围须在报表采集截止时间内，结束时间不含在内')
  const result=await readApi('spread?'+new URLSearchParams({from,to,scope:'exclude',device:'all',ads:'1'}))
  check(!result.info?.unavailable&&!result.info?.unreadable&&!result.info?.duplicates&&result.matched?.children?.length,'制片库数据缺失或重复，保留上次快照')
  const items={},groups={}
  for(const cat of result.matched.children)for(const form of cat.children){
    const key=keyOf(cat.label,form.label)
    groups[key]=metrics(form)
    for(const leaf of form.children){
      const id=String(leaf.meta.unitId)
      check(/^\d+$/.test(id)&&!items[id],'素材 ID 无效或重复 '+id)
      items[id]={...metrics(leaf),category:cat.label,format:form.label,id:leaf.meta.id}
    }
  }
  check(Object.keys(items).length===result.matched.units,'报表明细未完整返回')
  return {range:result.range,trackEnd:result.trackEnd,threshold:result.lowSampleThreshold,hasGap:result.hasGap,
    platforms:result.platforms,total:metrics(result.matched),groups,items}
}
function metrics(row){
  const {preview,download,external,units,previewedUnits}=row
  return {preview,download,external,units,previewedUnits}
}
