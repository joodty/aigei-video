import {execFileSync, spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {randomUUID} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {androidHome,setting,loadEnv} from './env.mjs'

export const serial=setting('AIGEI_ADB_SERIAL')||'emulator-5560'
const adb=setting('AIGEI_ADB')||path.join(androidHome,'sdk/platform-tools/adb.exe')
const pkg='com.gei.app'
const options={windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,timeout:32000}
const run=(...args)=>execFileSync(adb,['-s',serial,...args],options).trim()
const shell=cmd=>run('shell',cmd)
const decode=s=>s.replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&amp;','&')
export class LoginRequired extends Error {
  constructor(){super('APP 需要本人登录，已暂停批次')}
}
export function parse(xml){
  if(/获取验证码|请输入手机号|登录后，开始编辑/.test(xml))throw new LoginRequired()
  const nodes=[]
  for(const [tag] of xml.matchAll(/<node\b[^>]*>/g)){
    const attrs=Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,decode(v)]))
    if(attrs.package!==pkg||attrs.enabled==='false')continue
    const b=attrs.bounds?.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
    if(!b)continue
    const [l,t,r,bottom]=b.slice(1).map(Number)
    if(r<=l||bottom<=t||r>720||bottom>1280)continue
    const text=(attrs.text||attrs['content-desc']||'').trim()
    const edit=attrs.class==='android.widget.EditText'
    if(text||edit||attrs.clickable==='true')nodes.push({text,edit,focused:attrs.focused==='true',x:Math.floor((l+r)/2),y:Math.floor((t+bottom)/2),l,t,r,b:bottom,click:attrs.clickable==='true'})
  }
  return nodes
}
export function guard(){
  if(!shell('dumpsys window | grep mCurrentFocus').includes(pkg+'/'))throw Error('前台不是爱给 APP，停止操作')
}
export function preflight(){
  if(run('get-state')!=='device'||!shell('wm size').endsWith('720x1280'))throw Error('需要已连接的 720×1280 模拟器')
  guard()
  if(!shell('settings get secure default_input_method').includes('fcitx'))throw Error('需要已安装的 Fcitx 输入法')
  if(shell('pidof screenrecord || true'))throw Error('已有录屏在运行')
}
let fast=false
export async function startReader(){
  const jar=path.join(androidHome,'bin/ag-reader.jar')
  if(!fs.existsSync(jar))return async()=>{}
  const dir='/data/local/tmp/aigei'
  shell('mkdir '+dir)
  let child,closed=false
  async function stop(){
    fast=false
    if(child&&!closed){
      shell('touch '+dir+'/stop')
      for(let i=0;i<180&&!closed;i++)await delay(150)
      if(!closed)throw Error('读取器仍在退出，已保留设备临时目录')
    }
    shell('cd /data/local/tmp/aigei && rm -f done stop read ready view.xml page reader.jar && cd .. && rmdir aigei; rmdir /data/local/tmp/local/tmp/aigei 2>/dev/null || true')
  }
  try{
    run('push',jar,dir+'/reader.jar')
    child=spawn(adb,['-s',serial,'shell','uiautomator runtest /data/local/tmp/aigei/reader.jar /system/framework/android.test.runner.jar /system/framework/android.test.base.jar -c aigei.ScreenReader'],{windowsHide:true,stdio:'ignore'})
    child.on('close',()=>{closed=true})
    child.on('error',()=>{closed=true})
    const end=Date.now()+32000
    while(!closed&&Date.now()<end){
      if(shell('test -f '+dir+'/ready && echo ready || true')==='ready'){
        fast=true
        return stop
      }
      await delay(450)
    }
    throw Error('设备页面读取器未启动')
  }catch(e){await stop();throw e}
}
const tmp='/sdcard/ag-ui-'+randomUUID()+'.xml'
export function ui(){
  if(fast){
    const xml=run('exec-out','cd /data/local/tmp/aigei && touch read; i=0; while [ ! -e page ] && [ "$i" -lt 160 ]; do sleep 0.08; i=$((i+1)); done; cat page; rm -f page')
    if(!xml.includes('<hierarchy')){guard();return []}
    return parse(xml)
  }
  guard()
  const xml=run('exec-out','uiautomator dump '+tmp+' >/dev/null && cat '+tmp+'; rm -f '+tmp)
  if(!xml.includes('<hierarchy'))return []
  return parse(xml)
}
export async function wait(test,label,ms=12000){
  const end=Date.now()+ms
  do{
    const n=ui(),v=test(n)
    if(v)return v
    await delay(240)
  }while(Date.now()<end)
  throw Error('等待超时：'+label)
}
export async function tap(n,ms=350){
  if(!n||!(n.x>=0&&n.x<720&&n.y>44&&n.y<1184))throw Error('未定位可操作控件')
  guard()
  shell('input tap '+n.x+' '+n.y)
  await delay(ms)
}
export async function back(){
  guard()
  shell('input keyevent 4')
  await delay(380)
}
export async function scroll(up=false,short=false){
  guard()
  shell(short?'input swipe 360 900 360 490 820':up?'input swipe 355 420 355 990 380':'input swipe 355 1010 355 490 380')
  await delay(420)
}
export async function enter(words,clear=false){
  guard()
  if(clear)shell('input keyevent 123; input keycombination 113 29; input keyevent 67')
  for(const token of words){
    if(!/^[a-z0-9]{1,48}$/.test(token))throw Error('拼音请拆成小写音节或词')
    guard()
    shell('input text '+token)
    await delay(600)
    shell('input keyevent 62')
    await delay(220)
  }
}
export function inspect(file){
  const ff=loadEnv().ffmpegPath
  const out=execFileSync(ff,['-v','error','-xerror','-i',file,'-map','0:v:0','-vf','fps=15','-progress','pipe:1','-f','null','-'],{...options,timeout:90000})
  const times=[...out.matchAll(/out_time_ms=(\d+)/g)]
  const seconds=Number(times.at(-1)?.[1])/1e6
  if(!out.includes('progress=end')||!(seconds>1))throw Error('录屏解码失败或过短')
  return seconds
}
// 通过同一个 shell 的 exec 获得本次录屏 PID，不向其它录屏发信号。
export async function record(dir,perform){
  guard()
  if(shell('pidof screenrecord || true'))throw Error('录屏设备正在被使用')
  const remote='/sdcard/ag-'+randomUUID()+'.mp4'
  const child=spawn(adb,['-s',serial,'shell','echo $$; exec screenrecord --size 720x1280 --bit-rate 5000000 --time-limit 150 '+remote],{windowsHide:true})
  let pid,closed=false,stderr='',discard=false
  child.stderr.on('data',d=>{stderr+=d})
  child.stdout.on('data',d=>{if(/^\d+$/.test(String(d).trim()))pid=Number(String(d).trim())})
  child.on('error',e=>{stderr=e.message;closed=true})
  child.on('close',()=>{closed=true})
  const start=Date.now(),events=[]
  const mark=label=>{
    if(closed||Date.now()-start>143000)throw Error('录屏提前中止或已接近上限，需补录')
    events.push({label,ms:Date.now()-start})
  }
  try{
    await delay(950)
    for(let i=0;!pid&&!closed&&i<30;i++)await delay(100)
    if(!pid||closed)throw Error('录屏启动失败 '+stderr.slice(0,100))
    mark('start')
    await perform(mark)
    await delay(1200)
    guard()
    mark('end')
  }catch(e){
    discard=e instanceof LoginRequired
    throw e
  }finally{
    if(pid&&!closed&&shell('cat /proc/'+pid+'/cmdline 2>/dev/null || true').includes(remote)){
      shell('kill -2 '+pid+' 2>/dev/null || true')
    }
    for(let i=0;i<180&&!closed;i++)await delay(100)
    fs.writeFileSync(path.join(dir,'events.json'),JSON.stringify(events,null,2))
    if(closed){
      if(!discard)run('pull',remote,path.join(dir,'raw.mp4'))
      shell('rm -f '+remote)
    }else throw Error('录屏未正常退出，请核对设备状态')
  }
  const duration=inspect(path.join(dir,'raw.mp4'))
  if(duration*1000 < events.at(-2).ms-1800)throw Error('录屏未覆盖结果画面，需复核')
  return {duration,events}
}

export function readPanel(dir){
  guard()
  const file=path.join(dir,'panel.png')
  const script=fileURLToPath(new URL('./app-ui/read.ps1',import.meta.url))
  const data=execFileSync(adb,['-s',serial,'exec-out','screencap','-p'],{...options,encoding:'buffer'})
  fs.writeFileSync(file,data)
  try{
    const lines=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script,'-ImagePath',file],options))
    return lines.map(n=>({...n,text:n.text.normalize('NFKC'),x:Math.round((n.l+n.r)/2),y:Math.round((n.t+n.b)/2)}))
  }finally{fs.rmSync(file,{force:true})}
}

export async function switchToPinyin(){
  guard()
  shell('input keycombination 113 62')
  await delay(380)
}
// Android 的静止画面可能只在末尾写入一帧。复制最终实录帧，留下阅读时间。
export function holdPreview(dir){
  const ff=loadEnv().ffmpegPath,raw=path.join(dir,'raw.mp4'),last=path.join(dir,'result.jpg')
  const output=path.join(dir,'preview.mp4')
  const render=args=>execFileSync(ff,['-v','error','-y',...args],{...options,timeout:120000})
  render(['-i',raw,'-vf','settb=1/30,setpts=N','-r','30','-q:v','2','-update','1',last])
  render(['-i',raw,'-loop','1','-framerate','30','-t','2.4','-i',last,
    '-filter_complex','[0:v]fps=30,setsar=1,format=yuv420p[a];[1:v]setsar=1,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[out]',
    '-map','[out]','-r','30','-c:v','libx264','-preset','veryfast','-crf','17','-movflags','+faststart',output])
  return inspect(output)
}
