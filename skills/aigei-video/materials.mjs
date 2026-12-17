import {addMaterials,catalog,find,verifySelection} from './lib/materials.mjs'
import {check} from './lib/delivery.mjs'
const [cmd,...args]=process.argv.slice(2)
const print=data=>console.log(JSON.stringify(data,null,2))
try{
  if(cmd==='add'&&args.length){
    let count=0,skipped=0
    for(const arg of args){
      try{
        const result=addMaterials(arg)
        count+=result.count
        if(result.rejected.length){skipped+=result.rejected.length;console.error(arg,result.rejected)}
      }catch(e){skipped++;console.error(arg,e.message)}
    }
    print({manifests:args.length,references:count,skipped})
    if(skipped)process.exitCode=1
  }else if(cmd==='stats'){
    const items=catalog(),groups=[...items.values()]
    const counts={}
    for(const rows of groups){
      const k=rows[0].kind
      counts[k]=(counts[k]||0)+1
    }
    print({unique:items.size,references:groups.flat().length,pendingOnly:groups.filter(rows=>rows.every(r=>r.pending)).length,counts})
  }else if(cmd==='find'){
    const kind=args.find(s=>s.startsWith('--kind='))?.slice(7)
    const limit=Number(args.find(s=>s.startsWith('--limit='))?.slice(8)||10)
    check(Number.isInteger(limit)&&limit>0&&limit<=100,'limit 取 1～100')
    const rows=find(catalog(),args.filter(s=>!s.startsWith('--')).join(' '),kind)
    print({total:rows.length,items:rows.slice(0,limit)})
  }else if(cmd==='verify'&&args.length===1){
    const records=verifySelection(catalog(),args[0])
    print(records)
    if(!records.some(r=>r.integrity==='一致'&&!r.pending))process.exitCode=2
  }else throw Error('用法 materials.mjs add work/.../delivery.json ... | stats | find 关键词 [--kind=音效] [--limit=10] | verify 哈希前缀')
}catch(e){console.error(e.message);process.exitCode=1}
