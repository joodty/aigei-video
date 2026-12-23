import {ffmpeg} from './env.mjs'
import fs from 'node:fs'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {check} from './delivery.mjs'
import {drawEditor} from './tutorial-editor.mjs'
const cream='#f7f9fc',sub='#c2cbda'
function lines(text,n){
 const chunks=[]
 for(let line of text.split('\n')){
  while(line.length>n){
   const p=Math.max(...['，','。','？','：','、','！',' '].map(c=>line.lastIndexOf(c,n-1)))
   const cut=p>=n*.28?p+1:n
   chunks.push(line.slice(0,cut));line=line.slice(cut)
  }
  if(line)chunks.push(line)
 }
 return chunks
}
function art(ctx){
 const {take,shots,j,mcp,frame,bars}=ctx
 const canvas=createCanvas(720,1280),c=canvas.getContext('2d'),cache=new Map()
 const font='Title'+j.delivery.id
 check(GlobalFonts.registerFromPath(take(j.font).source,font),'字体读取失败')
 const accent=j.accent??'#8ee4d4'
 check(/^#[a-f0-9]{6}$/i.test(accent),'主题色应为六位十六进制')
 function box(x,y,w,h,r,col){
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()
 }
 function text(str,y,size,color=cream,x=360,max=635,align='center'){
   c.font=size+'px "'+font+'"';c.textBaseline='middle';c.textAlign=align;c.fillStyle=color
   check(c.measureText(str).width<max*1.65,'字幕过长请拆分 '+str)
   c.fillText(str,x,y,max)
 }
 const shade=c.createLinearGradient(0,0,460,1280)
 shade.addColorStop(0,'#111921');shade.addColorStop(.48,'#1c242d');shade.addColorStop(1,'#090d14')
 function cursor(x,y,u){
   c.save();c.translate(x+65*(1-u)**3,y+44*(1-u)**3)
   if(u>.6){c.beginPath();c.arc(0,0,(u-.6)*95+8,0,Math.PI*2);c.strokeStyle='#2b99ff';c.lineWidth=5;c.stroke()}
   c.beginPath();for(const [a,b] of [[0,0],[6,45],[16,33],[28,54],[38,48],[26,28],[42,27],[0,0]])c.lineTo(a,b)
   c.fillStyle='#12223b';c.strokeStyle='white';c.lineWidth=4;c.stroke();c.fill();c.restore()
 }
 async function shot(p,progress){
   const asset=take(p.key)
   const src=asset.frames?asset.frames[p.from+Math.round((p.to-p.from)*progress)]:asset.source
   if(cache.size>16)cache.delete(cache.keys().next().value)
   if(!cache.has(src))cache.set(src,await loadImage(src))
   const img=cache.get(src)
   const [sx,initialY,w,h]=p.crop??[0,0,img.width,img.height]
   const scroll=p.scrollTo!=null
   if(scroll)check(Number.isFinite(p.scrollTo)&&p.scrollTo>=0&&p.scrollTo+h<=img.height,'滚动目标超出整页 '+p.key)
   const delta=Math.min(1,Math.max(0,(progress-.25)/.42))
   const sy=scroll?initialY+(p.scrollTo-initialY)*delta*delta*(3-2*delta):initialY
   check(sx+w<=img.width&&sy+h<=img.height,'裁区超出源图 '+p.key)
   const [x,y,mw,mh]=p.box??[26,227,668,775]
   const scale=Math.min(mw/w,mh/h)
   const ww=w*scale,hh=h*scale,left=x+(mw-ww)/2,top=y+(mh-hh)/2
   c.save();c.beginPath();c.roundRect(left,top,ww,hh,Math.min(22,ww/4,hh/4));c.clip()
   c.drawImage(img,sx,sy,w,h,left,top,ww,hh);c.restore()
   if(p.focus){
     const [fx,fy]=p.focus
     check([fx,fy].every(v=>v>=0&&v<=1),'标注点应位于可见画面内')
     const x=left+ww*fx,y=top+hh*fy
     c.save()
     for(const [colour,width] of [['#152034be',9],[accent,4]]){
       c.strokeStyle=colour;c.lineWidth=width
       for(let i=0;i<4;i++){
         c.beginPath();c.arc(x,y,51+18*(1-Math.min(1,progress*4))**2,i*Math.PI/2+.18,(i+1)*Math.PI/2-.18);c.stroke()
       }
     }
     c.restore()
   }
   if(p.click&&(!scroll||progress>=.67))cursor(left+p.click[0]*ww,top+p.click[1]*hh,scroll?(progress-.67)/.33:progress)
   if(p.note)text(p.note,913,30,accent)
 }
 function prompt(s,portion){
   const list=lines(s.text,13),gap=Math.min(77,520/list.length)
   check(list.length<=10,'指令太长，精简表达')
   box(42,308,636,626,38,'#263545')
   text('给 AI 的指令',390,27,accent,88,450,'left')
   let pos=0
   for(const [i,line] of list.entries()){
    text(line,472+i*gap,40,portion*s.text.length>=pos?cream:'#a8b5c3',88,552,'left')
    pos+=line.length
   }
 }
 function cards(s,u){
   const h=Math.min(170,700/s.cards.length)
   for(const [i,k] of s.cards.entries()){
     const a=take(k),y=605+(i-s.cards.length/2)*h
     box(45,y,630,h-14,22,'#253140')
     text(String(i+1).padStart(2,'0'),y+(h-14)/2,31,u>i/s.cards.length?accent:sub,97)
     text(a.title,y+h*.31,33,cream,150,486,'left')
     text(a.author+(a.role?'   /   '+a.role:''),y+h*.66,23,sub,150,483,'left')
   }
 }
 async function draw(f){
   const s=shots.findLast(s=>s.frame<=f),k=f-s.frame,u=k/s.n
   c.fillStyle=shade;c.fillRect(0,0,720,1280)
   if(j.template==='content-tutorial'){
     const p=s.show.find(v=>k>=v.start&&k<v.end)
     const action=take(p.key).frames&&!p.box&&!s.editor
     const view=s.editor?[32,238,656,393]:action?[0,-40,720,1280]:[32,263,656,610]
     await shot({...p,box:p.box??view},(k-p.start)/Math.max(1,p.end-p.start-1))
     if(action){
       const mask=c.createLinearGradient(0,0,0,1280)
       for(const [y,a] of [[0,.9],[.14,.65],[.25,0],[.65,0],[.75,.86],[.96,1],[1,1]])mask.addColorStop(y,'rgba(8,13,29,'+a+')')
       c.fillStyle=mask;c.fillRect(0,0,720,1280)
     }
     text('爱给网',66,33,cream,39,132,'left')
     text('AI 配音',66,21,sub,664,120,'right')
     const titleSize=Math.min(62,Math.floor(620/Math.max(1,s.title.length)))
     text(s.title,168,Math.max(37,titleSize),cream,351,628)
     const caption=lines(s.line,15)
     check(caption.length<=2,'教程字幕请拆成短句 '+s.line)
     if(s.editor)drawEditor(s,k/30,{c,text,box,accent})
     caption.forEach((l,i)=>text(l,(s.editor?1005:966)+(i-(caption.length-1)/2)*49,38,accent,331,582))
     if(s.note||j.credit)text(s.note||j.credit,1050,26,cream,332,581)
     if(s.note&&j.credit)text(j.credit,1095,22,sub,332,581)
     const level=bars[f]||0
     if(level>0&&!s.editor&&!s.voice){
       for(let i=0;i<47;i++){
         const a=bars[Math.max(s.frame,f-46+i)]||0
         const h=3+Math.min(35,a*41)
         box(173+i*7,1140-h/2,4,h,2,accent)
       }
     }
     return canvas
   }
   text('爱给网',68,34,accent,43,128,'left')
   box(170,53,2,27,1,'#526273')
   const creative=j.template.startsWith('creative-')
   text(creative?j.delivery.product:mcp?'MCP':'3D 模型',68,25,sub,193,148,'left')
   text(j.delivery.format,68,23,sub,676,295,'right')
   text(s.title,161,49)
   if(s.role==='prompt')prompt(s,u)
   else if(s.role==='selection')cards(s,u)
   else{
    const p=s.show.find(v=>k>=v.start&&k<v.end)
    await shot(p,(k-p.start)/Math.max(1,p.end-p.start-1))
   }
   if(s.role==='demo'){
     box(151,926,418,68,34,'#0a1018eb')
     text(k<s.dry*30?'原画面 · 无声':'加声后 · 纯试听',961,25,accent,290,230)
     for(let i=0;i<18;i++){
       const h=Math.max(3,(bars[Math.max(s.frame,f-17+i)]||0)*43)
       box(419+i*6,960-h/2,4,h,2,accent)
     }
   }
   if(creative){
     const captions=lines(s.line,16)
     check(captions.length<=2,'本句字幕需精简或拆镜头 '+s.line)
     captions.forEach((line,i)=>text(line,1060+(i-(captions.length-1)/2)*50,37,accent))
   }else text(s.line,1062,37,accent)
   text(s.note||j.credit||'',creative?1148:1128,24,sub)
   if(mcp)text('流程示意  ·  MCP 提供素材，AI 助手剪辑',1195,22,sub)
   else text(j.delivery.topic,1195,23,sub)
   box(43,1241,634,5,2,'#364252');box(43,1241,Math.max(3,634*(f+1)/frame),5,2,accent)
   return canvas
 }
 return draw
}
export async function preview(ctx,dir){
 const draw=art(ctx),list=ctx.shots.flatMap(s=>s.show.length?s.show.map(p=>s.frame+Math.floor((p.start+p.end-1)/2)):[s.frame+Math.floor(s.n/2)])
 const cols=list.length===6?3:Math.min(5,list.length),sheet=createCanvas(202*cols,356*Math.ceil(list.length/cols)),pen=sheet.getContext('2d')
 pen.fillStyle='#000';pen.fillRect(0,0,sheet.width,sheet.height)
 for(const [i,f] of list.entries())pen.drawImage(await draw(f),i%cols*202,Math.floor(i/cols)*356,198,352)
 fs.writeFileSync(dir+'/preview.jpg',sheet.toBuffer('image/jpeg',93))
 fs.writeFileSync(dir+'/cover.jpg',(await draw(Math.floor(ctx.shots[0].n*.5))).toBuffer('image/jpeg',96))
 return draw
}
export async function encode(ctx,draw,dir){
 const file=dir+'/final.mp4'
 const p=spawn(ffmpeg,['-v','error','-nostdin','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30','-i','pipe:0','-i',dir+'/mix.wav','-c:v','libx264','-threads','5','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
 const done=once(p,'close')
 try{
  for(let f=0;f<ctx.frame;f++){
   const canvas=await draw(f)
   if(!p.stdin.write(Buffer.from(canvas.data())))await once(p.stdin,'drain')
  }
  p.stdin.end();check((await done)[0]===0,'编码失败')
 }finally{if(p.exitCode===null)p.kill()}
 return file
}
