import {setting} from './env.mjs'
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
GlobalFonts.registerFromPath(setting('AIGEI_FONT_BOLD')||'C:/Windows/Fonts/msyhbd.ttc','Heavy')
GlobalFonts.registerFromPath(setting('AIGEI_FONT')||'C:/Windows/Fonts/msyh.ttc','Light')

export async function renderMusic40({tmp,scene,mode,lines,refs,preview,ffmpeg,intro}){
const snd=fs.readFileSync(path.join(tmp,'mix.wav'))
let c=createCanvas(720,1280),x=c.getContext('2d'),dark='#081816',mint='#c9f5bc',white='#fffdf4'
function box(l,t,w,h,color,r=0){x.fillStyle=color;x.beginPath();x.roundRect(l,t,w,h,r);x.fill()}
function grad(y,h,a,b){let g=x.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function text(s,l,t,h,color=white,w=610,align='center',font='Heavy'){x.font=h+'px '+font+', "Microsoft YaHei"';x.textBaseline='middle';x.textAlign=align;x.fillStyle=color;x.fillText(s,l,t,w)}
let lim=t=>Math.max(0,Math.min(1,t)),ease=t=>1-(1-lim(t))**3
function wave(f,y,w,h,l,n=61){
for(let i=0;i<n;i++){
let a=0,k=44+6400*Math.max(0,Math.min(1199,f+i-Math.floor(n/2)))
for(let m=k;m<k+6330;m+=80)a+=Math.abs(snd.readInt16LE(m))
let size=4+h*lim(a/235000)
box(l+w*i/n,y-size/2,w/n*.54,size,i<=n/2?mint:'#75988c',6)}}

const sceneFrame=f=>f<150?intro+f:f<1050?(f-150)%300:299
const phAt=[.3,1.38,3.02]
async function draw(f){
let i=sceneFrame(f),t=f/30,intro=f<150,listen=f>=150&&f<1050,cta=f>=1050
let j=listen?Math.floor((f-150)/300):0,u=listen?((f-150)%300)/30:0
let pic=await loadImage(path.join(tmp,String(i).padStart(3,'0')+'.jpg'))
box(0,0,720,1280,dark)
if(mode==='wide'){
  x.drawImage(pic,0,300,720,405)
}else if(mode==='portrait'){
  x.drawImage(pic,0,0,720,1280)
  box(0,0,720,262,grad(0,262,dark,'#08181600'))
  box(0,660,720,620,grad(660,350,'#08181600',dark))
}else x.drawImage(pic,0,150,720,720)
if(mode==='square')box(0,150,720,190,grad(150,190,dark,'#08181600'));box(0,682,720,187,grad(682,187,'#08181600',dark))
if(cta)box(0,147,720,729,grad(350,420,'#0716120d','#081816fc'))
box(47,59,133,50,mint,25);text('爱给网',113,83,28,dark,115)
text(listen?'配乐试听     0'+(j+1)+'   /   03':'配乐对比     /     '+scene,670,85,24,white,405,'right','Light')
if(intro){
wave(f,892,196,44,262,23)
text('同一段画面，三首配乐',360,988,56,white,640)
for(let k=0;k<3;k++){
let a=ease((t-phAt[k])/.28);if(a<=0)continue
let cur=t>=phAt[k]&&(k===2||t<phAt[k+1])
x.save();x.globalAlpha=a;text(lines[k],360,1058+k*60+10*(1-a),40,cur?mint:white,640);x.restore()}
}else if(listen){
let rv=ease((u-4)/.5)
wave(f,900,452,68,134,57)
x.save();x.globalAlpha=1-rv
text('第 '+(j+1)+' 首',360,1038,50,white)
x.restore();x.save();x.globalAlpha=rv
text('第 '+(j+1)+' 首  /  配乐',360,976,31,mint,620,'center','Light')
text('配乐搜「'+refs[j].query+'」',360,1054+16*(1-rv),50,white,640)
x.restore()
for(let k=0;k<3;k++){box(95+k*181,1143,168,5,'#38554b',3);if(k<j)box(95+k*181,1143,168,5,mint,3);if(k===j)box(95+k*181,1143,Math.max(4,168*u/10),5,mint,3)}
}else{
let v=t-35
let a0=ease((v-.1)/.45);x.save();x.globalAlpha=a0;text('爱给网  /  配乐',360,716,36,mint);x.restore()
let a1=ease((v-.25)/.5);x.save();x.globalAlpha=a1;text('去爱给网搜配乐',360,792+20*(1-a1),68,white,650);x.restore()
let a2=ease((v-.45)/.5);x.save();x.globalAlpha=a2;text('三个词，找到三种情绪',360,856,30,mint,620,'center','Light');x.restore()
for(let k=0;k<3;k++){
let ak=ease((v-.58-.16*k)/.45);if(ak<=0)continue
let y=892+k*86+14*(1-ak)
x.save();x.globalAlpha=ak
box(66,y,588,76,'#173a31',16)
text('0'+(k+1),98,y+39,24,mint,60,'left')
text(refs[k].query,380,y+39,46,white,360)
text('→',620,y+38,34,mint,50,'right','Light')
x.restore()}
let a3=ease((v-.95)/.5);x.save();x.globalAlpha=a3;text('去爱给网，搜索这三个词',360,1192,31,mint,620,'center','Light');x.restore()
}}
let m=createCanvas(1200,704),z=m.getContext('2d')
for(let [k,f] of [45,105,138,167,237,324,418,510,665,846,984,1125].entries()){await draw(f);z.drawImage(c,k%6*200,Math.floor(k/6)*352,198,352)}
fs.writeFileSync(path.join(tmp,'sheet.jpg'),m.toBuffer('image/jpeg',96))

if(preview)return
const proc=spawn(ffmpeg,['-v','error','-nostdin','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30',
  '-i','pipe:0','-i',path.join(tmp,'mix.wav'),'-c:v','libx264','-threads','4','-crf','16','-preset','veryfast',
  '-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-t','40','-movflags','+faststart',path.join(tmp,'final.mp4')],
  {windowsHide:true,stdio:['pipe','ignore','inherit']})
const end=once(proc,'close')
let pipeError
proc.stdin.on('error',err=>{pipeError=err})
try{
  for(let f=0;f<1200;f++){
    await draw(f)
    if(f===114)fs.writeFileSync(path.join(tmp,'cover.jpg'),c.toBuffer('image/jpeg',96))
    if(pipeError)throw pipeError
    if(!proc.stdin.write(Buffer.from(c.data())))await once(proc.stdin,'drain')
  }
}finally{proc.stdin.end()}
const [status]=await end
if(status!==0)throw Error('ffmpeg 编码失败 '+status)
}
