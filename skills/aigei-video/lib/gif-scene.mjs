import fs from 'node:fs';
import path from 'node:path';
import { loadImage } from '@napi-rs/canvas';

// 每片只解一次。调用方传入这一段从零开始的时间，前后对比复用同一序列。
export async function loadGifScene(dir) {
  const { frameCount, frameMs } = JSON.parse(fs.readFileSync(path.join(dir,'scene.json'),'utf8'));
  const frames = [];
  for (let i=0;i<frameCount;i++) {
    frames.push(await loadImage(path.join(dir,'frame-'+String(i).padStart(3,'0')+'.jpg')));
  }
  return function drawScene(ctx, seconds, x, y, w, h, radius=30, focusY=0.5) {
    const frame=frames[Math.floor(Math.max(0,seconds)*1000/frameMs)%frameCount];
    const scale=Math.max(w/frame.width,h/frame.height);
    const sw=w/scale, sh=h/scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,radius);
    ctx.clip();
    ctx.drawImage(frame,(frame.width-sw)/2,(frame.height-sh)*focusY,sw,sh,x,y,w,h);
    ctx.restore();
  };
}
