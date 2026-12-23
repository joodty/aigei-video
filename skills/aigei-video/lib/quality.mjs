import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {check,inspectVideo,local,read} from './delivery.mjs'

export const qualityVersion=2
const version=qualityVersion
const ocrScript=fileURLToPath(new URL('quality-ocr.ps1',import.meta.url))
const round=n=>Math.round(n*100)/100

// 只提示需复听、复看的位置。对比演示可能故意留白。
export function audioVideo(log,seconds){
  const issues=[]
  let silence
  for(const line of log.split(/[\r\n]/)){
    const start=line.match(/silence_start:\s*([-\d.e+]+)/)
    if(start)silence=Math.max(0,+start[1])
    const end=line.match(/silence_end:\s*([-\d.e+]+)/)
    if(end&&silence!==undefined){
      issues.push({code:'长静音',from:round(silence),to:round(+end[1])})
      silence=undefined
    }
    const black=line.match(/black_start:([\d.e+-]+)\s+black_end:([\d.e+-]+)/)
    if(black)issues.push({code:'连续黑屏',from:round(+black[1]),to:round(+black[2])})
  }
  if(silence!==undefined)issues.push({code:'长静音',from:round(silence),to:round(seconds)})
  const mean=Number(log.match(/mean_volume:\s*([-\d.]+) dB/)?.[1])
  const peak=Number(log.match(/max_volume:\s*([-\d.]+) dB/)?.[1])
  check(Number.isFinite(mean)&&Number.isFinite(peak),'音量分析未完成')
  if(mean < -32 || mean > -12)issues.push({code:mean < -32?'整体音量偏低':'整体音量偏高',db:mean})
  if(peak>=-0.1)issues.push({code:'峰值接近满幅',db:peak})
  return {meanDb:mean,peakDb:peak,issues}
}

function textScan(dir,issues){
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',ocrScript,'-Directory',dir],
    {windowsHide:true,encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024})
  let samples=[]
  if(result.status===0){
    try{samples=JSON.parse(result.stdout.replace(/^\uFEFF/,''))}catch{}
  }
  const count=fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).length
  if(!Array.isArray(samples)||!count||samples.length!==count){
    issues.push({code:'字幕 OCR 未完成，需人工核对'})
    return {frames:count,complete:false}
  }
  const detected=samples.filter(s=>s.count>0)
  if(!detected.length)issues.push({code:'未识别到文字，需人工核对'})
  for(const s of detected){
    if(s.edges.length)issues.push({code:'疑似文字贴边或溢出',at:s.second,boxes:s.edges})
  }
  return {frames:count,complete:true,withText:detected.length}
}

export function qualityPlan(rel){
  const manifest=local('work',rel)
  const j=read(manifest)
  check(/^[a-zA-Z0-9_-]{1,50}$/.test(j.id)&&/^[a-f0-9]{64}$/.test(j.sha256),'交付单编号或成片哈希格式不正确')
  const dir=local('work',path.posix.join(path.posix.dirname(rel),'self-review',j.id,j.sha256.slice(0,16)))
  const file=path.join(dir,'quality.json')
  const old=fs.existsSync(file)?read(file):null
  const reuse=old?.version===version&&old.sha256===j.sha256&&old.ocr?.complete
  let plan, report
  if(reuse){
    plan=inspectVideo(manifest)
    report=old
  }else{
    fs.mkdirSync(dir,{recursive:true})
    const temp=fs.mkdtempSync(path.join(dir,'ocr-'))
    try{
      const scan={filters:['-vf','blackdetect=d=0.35:pic_th=0.98:pix_th=0.07','-af','silencedetect=n=-50dB:d=2,volumedetect'],
        extra:['-map','0:v:0','-an','-vf','fps=1,scale=450:800','-q:v','3','-threads','1',path.join(temp,'%04d.jpg')]}
      plan=inspectVideo(manifest,scan)
      const {seconds,frames,sha256}=plan.movie
      const av=audioVideo(scan.log,frames/30)
      const ocr=textScan(temp,av.issues)
      report={version,id:j.id,sha256,seconds,frames,createdAt:new Date(),ocr,...av}
      const tmp=file+'.'+randomUUID()+'.tmp'
      fs.writeFileSync(tmp,JSON.stringify(report,null,2))
      fs.renameSync(tmp,file)
    }finally{fs.rmSync(temp,{recursive:true,force:true})}
  }
  const hints=report.issues.map(x=>x.code+(x.from!=null?' '+x.from+'–'+x.to+'s':x.at!=null?' '+x.at+'s':x.db!=null?' '+x.db+'dB':''))
  console.log(j.id,report.meanDb+' dB 平均 / '+report.peakDb+' dB 峰值',hints.length?hints.join('，'):'未发现所检异常，仍需视听复核',file)
  return plan
}
