// 制作独立的无声场景素材。只在显式 --generate 时请求缺失的 GIF。
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { loadEnv } from './lib/env.mjs';
import { gifRequest, requestGif } from './lib/image-openai.mjs';

const sha = b => createHash('sha256').update(b).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const saveJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data,null,2)+'\n');
const check = (ok, message) => { if (!ok) throw new Error(message); };
const style = 'Square seamless animated GIF. Original photorealistic editorial footage. Large unmistakable subject from frame one. Fixed camera and stable objects, continuous visible natural motion, constant lighting. Keep the action centered. No people, characters, text, brand marks, UI or watermarks. ';
const layout = 'Four simultaneous independent animated shots in a permanent 2 by 2 grid. Every frame has exactly four equal squares meeting at the precise center without gutters or borders. All quadrants in motion throughout. ';

function plan(job, dir) {
  const { mode='single', prompt, shots, panels=mode==='mixed'?[2]:[1,2,3,4], singleGif, quadGif } = job;
  check(['single','mixed','quad'].includes(mode),'mode 使用 single、mixed 或 quad');
  const sources = [];
  const filled = s => typeof s==='string' && !!s.trim();
  function add(key, file, text) {
    if (file !== undefined) {
      check(filled(file),'请填写已有 GIF 文件名');
      const source = path.resolve(dir,file);
      check(fs.existsSync(source),'指定的 GIF 不存在，拒绝自动付费替换 '+source);
      sources.push({key,source});
    } else {
      const request = gifRequest(style+text);
      const hash = sha(JSON.stringify(request)).slice(0,24);
      sources.push({key,request,source:path.join(dir,'gif-cache',hash+'.gif')});
    }
  }
  if (mode!=='quad') {
    check(singleGif!==undefined || filled(prompt),'生成单张需要 prompt');
    add('single',singleGif,'One full-frame shot. '+prompt);
  }
  if (mode!=='single') {
    check(Array.isArray(panels) && panels.length>=1 && panels.length<=4 &&
      panels.every(p=>Number.isInteger(p)&&p>=1&&p<=4),'panels 需要 1 到 4 个格号，每个格号为 1～4');
    check(quadGif!==undefined || (Array.isArray(shots)&&shots.length===4&&shots.every(filled)), '生成四格需要四段 shots');
    const positions=['Top left','Top right','Bottom left','Bottom right'];
    add('quad',quadGif,layout+(quadGif===undefined?shots.map((s,i)=>positions[i]+': '+s).join('. '):''));
  }
  return {mode,sources,order:mode==='single'?['single','close']:mode==='mixed'?['single',...panels]:panels};
}

async function acquire(item) {
  const { source, request }=item;
  if (request && !fs.existsSync(source)) {
    fs.mkdirSync(path.dirname(source),{recursive:true});
    const lock=source+'.pending';
    check(!fs.existsSync(lock),'发现未确认的生成请求，先核对状态，勿重复扣费 '+lock);
    fs.writeFileSync(lock,JSON.stringify({requestedAt:new Date(),request}),{flag:'wx'});
    const { bytes, requestId, usage }=await requestGif(request.prompt);
    const tmp=source+'.'+randomUUID();
    fs.writeFileSync(tmp,bytes,{flag:'wx'});
    saveJson(source+'.json',{request,requestId,usage,createdAt:new Date(),sha256:sha(bytes)});
    fs.renameSync(tmp,source);
    fs.unlinkSync(lock);
  }
  const b=fs.readFileSync(source);
  check(b.length>13 && /^GIF8[79]a$/.test(b.toString('ascii',0,6)) &&
    b.readUInt16LE(6)===512 && b.readUInt16LE(8)===512 && b.at(-1)===59,'需要完整的 512×512 GIF '+source);
  item.sha256=sha(b);
  if(request) {
    const info=readJson(source+'.json');
    check(info.sha256===item.sha256,'缓存与生成记录不符 '+source);
    item.requestId=info.requestId;
  }
}

async function main() {
  const [jobPath,flag,...rest]=process.argv.slice(2);
  check(jobPath && (!flag || flag==='--generate') && !rest.length,'用法 node skills/aigei-video/gif-scene.mjs <job.json> [--generate]');
  const dir=path.dirname(path.resolve(jobPath));
  const {mode,sources,order}=plan(readJson(jobPath),dir);
  const {ffmpegPath}=loadEnv();
  const run=args=>execFileSync(ffmpegPath,['-v','error','-nostdin',...args],{windowsHide:true,maxBuffer:20*1024*1024});
  run(['-version']);
  const missing=sources.filter(s=>s.request&&!fs.existsSync(s.source));
  check(!missing.length || flag==='--generate','离线模式，缺少 '+missing.length+' 张动图。授权范围内才可加 --generate。');
  const decoded={};
  for(const item of [...sources].sort((a,b)=>Number(missing.includes(a))-Number(missing.includes(b)))) {
    await acquire(item);
    const data=run(['-i',item.source,'-frames:v','17','-vsync','0','-pix_fmt','rgba','-f','rawvideo','pipe:1']);
    check(data.length===16*512*512*4,'需要 16 帧且可完整解码 '+item.source);
    decoded[item.key]=data;
  }
  // 相同画面可能来自不同资料包，保留各自的来源凭证。
  const key=sha(JSON.stringify([mode,order,sources])).slice(0,16);
  const dest=path.join(dir,'gif-scene-'+key);
  if (fs.existsSync(dest)) {
    const saved=readJson(path.join(dest,'scene.json'));
    const intact=saved.sha256===sha(fs.readFileSync(path.join(dest,'scene.mp4'))) &&
      saved.files.every(({name,hash})=>hash===sha(fs.readFileSync(path.join(dest,name))));
    check(intact,'已有目录内容发生变化，未覆盖，请核对 '+dest);
    console.log(JSON.stringify({dest,mode,requests:missing.length,seconds:saved.seconds,checks:saved.checks}));
    return;
  }
  const out=fs.mkdtempSync(path.join(dir,'.gif-build-'));
  const input=createCanvas(512,512), frame=createCanvas(512,512), g=frame.getContext('2d');
  const sheet=createCanvas(4*208,order.length*208);
  const samples=[0,5,10,15], checks=[];
  for(const [row,shot] of order.entries()) {
    const grid=typeof shot==='number';
    const bytes=decoded[grid?'quad':'single'];
    const rect=grid?[2+(shot-1)%2*256,2+Math.floor((shot-1)/2)*256,252,252]:
      shot==='close'?[64,64,384,384]:[0,0,512,512];
    const unique=new Set();
    for(let i=0;i<16;i++) {
      const pixels=new Uint8ClampedArray(bytes.buffer,bytes.byteOffset+i*1048576,1048576);
      input.getContext('2d').putImageData(new ImageData(pixels,512,512),0,0);
      g.fillStyle='#141414';g.fillRect(0,0,512,512);
      g.drawImage(input,...rect,0,0,512,512);
      const jpg=frame.toBuffer('image/jpeg',96);
      unique.add(sha(jpg));
      fs.writeFileSync(path.join(out,'frame-'+String(row*16+i).padStart(3,'0')+'.jpg'),jpg);
      const col=samples.indexOf(i);
      if(col>=0) sheet.getContext('2d').drawImage(frame,col*208,row*208,208,208);
    }
    checks.push({shot,rect,uniqueFrames:unique.size});
  }
  fs.writeFileSync(path.join(out,'contact.jpg'),sheet.toBuffer('image/jpeg',94));
  check(checks.every(c=>c.uniqueFrames>1),'发现静止镜头，检查 '+out);
  const movie=path.join(out,'scene.mp4');
  run(['-framerate','20/3','-start_number','0','-i',path.join(out,'frame-%03d.jpg'),'-vf','fps=30',
    '-an','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',movie]);
  const files=fs.readdirSync(out).filter(f=>f.endsWith('.jpg')).map(name=>({name,hash:sha(fs.readFileSync(path.join(out,name)))}));
  const manifest={mode,sources,checks,files,frameMs:150,frameCount:order.length*16,
    seconds:order.length*2.4,sha256:sha(fs.readFileSync(movie)),review:'待看画面、核权和检查声音同步'};
  saveJson(path.join(out,'scene.json'),manifest);
  fs.renameSync(out,dest);
  console.log(JSON.stringify({dest,mode,requests:missing.length,seconds:manifest.seconds,checks}));
}

main().catch(e=>{console.error(e.message,e.detail||'');process.exitCode=1;});
