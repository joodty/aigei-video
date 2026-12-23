// 统计主键遵从运营报表的「大类 + 形式」。同一拍法可以服务多个统计分组。
export const keyOf = (category,format)=>category+' / '+format
const guides = {
  'model-find':['model3d','实搜模型 → 在线查看 → 细节验货','模型品类、用途、要看的细节'],
  'model-application':['model-tools','展示缺口 → 搜索 → 放入项目 → 看成效','工程、缺失部件、应用效果'],
  'model-tutorial':['model3d','找到模型 → 拆出部件 → 演示操作','模型、具体操作、成品'],
  'mcp-game':['mcp','游戏回放 → 需求指令 → 匹配素材 → 试听','游戏动作、指令、检索对象'],
  'mcp-manju':['mcp','展示分镜 → 给出指令 → 匹配音效 → 回放','情节、声音线索、指令'],
  'content-tutorial':['content-tutorial','问题 → 演示技巧 → 实搜素材 → 应用 → 结果','制作难题、技巧、素材'],
  'music40':['music40','同一镜头 → 三首配乐 → 比较情绪','动作、场景、三种情绪'],
  'manju25':['manju25','四格情节 → 分层加声 → 完整回放','分镜、音效、情绪'],
  'before-after':['../templates/before-after/guide','原效果 → 搜索试听 → 加声对比','游戏动作、声音层次、节奏'],
  'app-record':['app-record','完整界面 → 实操 → 核对结果','手机使用需求、关键词、素材'],
  'pilot':['creative-backlog','指定试拍后按对应拍法拆镜','题材、声音、悬念和揭晓'],
  'legacy':['delivery','保留历史归类，选用前核实可用拍法','按原片复核']
}
const pilots=['声音讲故事','搜索词讲故事','一声反转','万物皆可配音','声音接力','一句话找氛围','带着条件验货','成品拆成素材清单','限量素材挑战']
function recipe(c,f){
  if(pilots.includes(f))return 'pilot'
  if(f==='试片')return 'legacy'
  if(c==='3D 模型')return ({模型库介绍:'model-find',项目应用:'model-application',素材教程:'model-tutorial'})[f]||'legacy'
  if(c==='MCP')return f.includes('漫剧')?'mcp-manju':f.includes('游戏')?'mcp-game':'legacy'
  if(c==='游戏'&&f==='效果前后对比')return 'before-after'
  if(['游戏声音教程','内容教程'].includes(f))return 'content-tutorial'
  if(c==='配乐'&&/三首|三曲/.test(f))return 'music40'
  if(c==='AI 漫剧'&&f==='站内搜索+分层试听')return 'manju25'
  if(c==='爱给网 APP')return 'app-record'
  return 'legacy'
}
export function describe(category,format){
  const route=recipe(category,format)
  const [ref,structure,variables]=guides[route]
  const guide='skills/aigei-video/'+(ref.startsWith('../')?ref.slice(3):'references/'+ref)+'.md'
  const mode=route==='pilot'?'指定试拍':route==='legacy'?'仅供参考':'常规'
  const template=route==='pilot'?'creative-0'+(pilots.indexOf(format)+1):route
  return {category,format,key:keyOf(category,format),mode,template,guide,structure,variables}
}
