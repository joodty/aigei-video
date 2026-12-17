import {verifyRights} from './lib/rights.mjs'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {loadEnv,SKILL_ROOT} from './lib/env.mjs'
import {manjuVoice,synthesizeDoubaoLine} from './lib/tts-doubao.mjs'
import {analyzeLoudness as loud,writeWav16Stereo} from './lib/audio-util.mjs'
import {renderMusic40} from './lib/music40-render.mjs'

const lines=['同一段画面，','换上爱给网的三首配乐，','感觉能有多不一样？']
const closing='去爱给网，搜索这三个词，找到你的配乐。'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const sample=t=>Math.round(t*48000)*2
const cfg=loadEnv()
function check(ok,reason){if(!ok)throw Error(reason)}
function ff(args){
  return execFileSync(cfg.ffmpegPath,['-nostdin','-v','error',...args],{maxBuffer:20*1024*1024})
}
function audio(ref){
  const b=ff(['-ss',String(ref.start),'-i',ref.audioPath,'-vn','-t','10','-ac','2','-ar','48000','-f','f32le','pipe:1'])
  check(b.length===sample(10)*4,ref.query+' 试听不足 10 秒，请前移起点或换曲')
  const pcm=new Float32Array(b.buffer,b.byteOffset,b.length/4)
  check(loud(pcm).activeRmsDb>-48,ref.query+' 音量异常')
  return pcm
}
function mix(tunes,voices){
  const dest=new Float32Array(sample(40))
  function add(a,t,db,fade=.12,attack=.04){
    const gain=10**((db-loud(a).activeRmsDb)/20),offset=sample(t)
    for(let j=0;j<a.length;j+=2){
      const g=gain*Math.sin(Math.PI/2*Math.min(1,j/sample(attack),(a.length-j)/sample(fade)))**2
      dest[offset+j]+=g*a[j];dest[offset+j+1]+=g*a[j+1]
    }
  }
  add(tunes[0].subarray(0,sample(5)),0,-27,.55,.25)
  tunes.forEach((a,i)=>add(a,5+i*10,-17.5))
  add(tunes[0].subarray(sample(5)),35,-26,.65,.3)
  voices.forEach((v,i)=>add(v.samples,i?35.55:.5,-15.5,.045,.008))
  for(let i=0;i<dest.length;i++){
    const q=Math.abs(dest[i])
    if(q>.6)dest[i]=Math.sign(dest[i])*(.6+.23*Math.tanh((q-.6)/.23))
  }
  return dest
}
async function main(){
  const [file,flag]=process.argv.slice(2)
  check(file&&(!flag||flag==='--preview'),'node music40.mjs <job.json> [--preview]')
  const job=read(file),dir=path.dirname(path.resolve(file)),resolve=p=>path.resolve(dir,p)
  const preview=flag==='--preview',out=resolve('render')
  check(typeof job.scene==='string'&&job.scene.trim()&&job.scene.length<=12,'请填写 1–12 字的 scene')
  check(Array.isArray(job.tracks)&&job.tracks.length===3,'每条恰好需要三首配乐')
  const metaPath=resolve(job.source),source=read(metaPath)
  const video=path.resolve(path.dirname(metaPath),source.video)
  check(source.url&&source.license&&fs.statSync(video).isFile(),'缺少画面来源、授权记录或视频文件')
  const {start=0,focus=.5,mode='square',intro=0}=job
  check([start,focus,intro].every(Number.isFinite)&&start>=0&&focus>=0&&focus<=1&&intro>=0&&intro<=5,'检查 start、focus 和 intro')
  check(['square','portrait','wide'].includes(mode),'mode 仅支持 square、portrait、wide')
  const refs=job.tracks.map(({capture,assetId,start})=>{
    const where=resolve(capture),asset=read(where).assets.find(a=>a.assetId===assetId&&a.kind==='music')
    check(asset?.title&&asset.query&&/^https?:\/\/(www\.)?aigei\.com\/item\//.test(asset.detailUrl),'找不到真实爱给配乐 '+assetId)
    const audioPath=path.resolve(path.dirname(where),asset.audioPath)
    check(hash(audioPath)===asset.sha256,'采集曲目校验失败 '+asset.query)
    check(Number.isFinite(start)&&start>=0,'配乐起点应为非负秒数')
    return {...asset,audioPath,start}
  })
  for(const key of ['query','sha256','detailUrl'])check(new Set(refs.map(a=>a[key])).size===3,'请选三个不同搜索词及三首不同曲目')
  const credit=verifyRights(file,[{file:video,url:source.url,license:source.license},
    ...refs.map(a=>({file:a.audioPath,url:a.detailUrl,sha256:a.sha256,audio:a}))])
  const tunes=refs.map(audio)
  fs.mkdirSync(out,{recursive:true})
  const tmp=fs.mkdtempSync(path.join(out,'stage-'))
  try{
    const target=mode==='portrait'?'720:1280':mode==='wide'?'1280:720':'720:720'
    const crop='scale='+target+':force_original_aspect_ratio=increase,crop='+target+':(iw-ow)*'+focus+':(ih-oh)*'+focus
    ff(['-ss',String(start),'-i',video,'-an','-vf','fps=30,'+crop,'-frames:v','300','-q:v','2','-start_number','0',path.join(tmp,'%03d.jpg')])
    check(fs.existsSync(path.join(tmp,'299.jpg')),'画面不足连续 10 秒，禁止循环补足')
    const voices=[]
    for(const [segment,text] of [[1,lines.join('')],[4,closing]]){
      const v=await synthesizeDoubaoLine({text,...manjuVoice(segment),apiKey:cfg.doubaoApiKey,modelId:cfg.doubaoModelId,
        cacheDir:path.resolve(SKILL_ROOT,'../aigei-manju/work/music40-tts'),ffmpegPath:cfg.ffmpegPath})
      check(v.durationMs<=(segment===1?4400:4300),'旁白超时，停止合成')
      voices.push({...v,text})
    }
    const samples=mix(tunes,voices)
    writeWav16Stereo(path.join(tmp,'mix.wav'),samples)
    await renderMusic40({tmp,scene:job.scene,mode,lines,refs,preview,ffmpeg:cfg.ffmpegPath,intro:Math.round(intro*30)})
    const outputs=['sheet.jpg']
    if(!preview){
      const mp4=path.join(tmp,'final.mp4')
      const frames=ff(['-i',mp4,'-map','0:v:0','-vf','scale=16:16,format=gray','-f','rawvideo','pipe:1']).length/256
      const bytes=ff(['-i',mp4,'-map','0:a:0','-ar','48000','-ac','1','-f','s16le','pipe:1'])
      check(frames===1200&&Math.abs(bytes.length/96000-40)<.05,'实际解码未满 1200 帧或音频时长异常')
      const tracks=refs.map(({query,title,author,detailUrl,assetId,sha256,start},i)=>({query,title,author,detailUrl,assetId,sha256,start,at:5+10*i}))
      const result={scene:job.scene,job,source,frames,tracks,voice:voices.map(v=>({text:v.text,ms:v.durationMs})),
        createdAt:new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'}),sha256:hash(mp4),
        copy:job.scene+'，同一个镜头配三首音乐，你会选哪首？ #爱给集萃 #配乐 #视频剪辑'+credit}
      fs.writeFileSync(path.join(tmp,'result.json'),JSON.stringify(result,null,2))
      outputs.push('cover.jpg','final.mp4','result.json')
    }
    for(const name of outputs)fs.renameSync(path.join(tmp,name),path.join(out,name))
    console.log(JSON.stringify({out,outputs}))
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e.message);process.exitCode=e.exitCode||1})
