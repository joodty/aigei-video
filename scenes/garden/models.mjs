import * as T from './vendor/three.module.min.js'
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js'
import {GLTFExporter} from './vendor/GLTFExporter.js'
import fs from 'node:fs'
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}}
const {sin,cos,PI:P}=Math
let g=new T.Group()
const cache={}
function m(c,geo,x,y,z,a=1,b=1,d=1,metal=.13){
 const key=[c,metal].join()
 cache[key]??=new T.MeshStandardMaterial({color:c,roughness:.39,metalness:metal})
 const o=new T.Mesh(geo,cache[key])
 g.add(o);o.position.set(x,y,z);o.scale.set(a,b,d);return o
}
const sphere=new T.SphereGeometry(1,32,20)
const ball=(c,x,y,z,a,b=a,d=a)=>m(c,sphere,x,y,z,a,b,d)
const box=(c,x,y,z,a,b,d,r=.018,metal=.18)=>m(c,new RoundedBoxGeometry(a,b,d,3,r),x,y,z,1,1,1,metal)
const cyl=(c,x,y,z,r,l,b=r,met=.23)=>m(c,new T.CylinderGeometry(r,b,l,48),x,y,z,1,1,1,met)
const hoop=(c,x,y,z,r,w)=>m(c,new T.TorusGeometry(r,w,10,64),x,y,z,1,1,1,.47)
const curve=(c,pts,r)=>m(c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),40,r,10),0,0,0)
async function save(name){
 const bytes=await new GLTFExporter().parseAsync(g,{binary:true})
 fs.writeFileSync('models/'+name+'.glb',Buffer.from(bytes));g=new T.Group()
}

await import('./mallard.mjs')
const jade=0x13645f,gold=0xe8a449
m(jade,new T.LatheGeometry([[0,0],[.324,0],[.32,.095],[.23,.15],[.18,.34],[.253,.49],[.52,.54],[.574,.666],[.55,.712],[.49,.71],[.46,.635],[.25,.59],[0,.58]].map(p=>new T.Vector2(...p)),80),0,0,0)
for(let [r,y] of [[.323,.06],[.209,.24],[.242,.47],[.569,.68]])hoop(gold,0,y,0,r,.014).rotation.x=P/2
for(let i=0;i<32;i++){
 let t=i*P/16;ball(0x3b9285,.52*sin(t),.595,.52*cos(t),.041,.069,.041)
}

// Glazed pool with a dark centre under the rosette
cyl(0x479c90,0,.673,0,.48,.011,.48,.31).material.roughness=.13
for(let [z,x,r] of [[.02,-.066,.215],[-.053,.183,.15]]) {
 ball(0x30694c,x,.682,z,r,.012,r*.88)
 for(let j=0;j<11;j++){
  let a=j*.57
  curve(0x739f56,[[x,.695,z],[x+r*sin(a)*.45,.694,z+r*cos(a)*.4],[x+r*sin(a)*.9,.689,z+r*cos(a)*.8]],.0018)
 }
}
for(let [x,z,r] of [[-.235,.196,.094],[.267,-.18,.118],[-.31,-.151,.111],[0,0,.383]]){
 let a=hoop(0x89dacc,x,.681,z,r,.0028);a.rotation.x=P/2
}
for(let [count,L,H,W] of [[11,.307,.075,.086],[9,.24,.147,.084],[7,.145,.21,.063]]){
 for(let i=0;i<count;i++){
  let angle=(i+.26*count)*2*P/count
  const geo=new T.SphereGeometry(1,28,26),pos=geo.attributes.position,colors=[]
  for(let k=0;k<pos.count;k++){
   let t=(1+pos.getY(k))/2,x=pos.getX(k),y=pos.getZ(k)
   pos.setXYZ(k,x*W*(1.26-.72*t),.701+H*(t*t*.77+.23*t)+.031*x*x-.013*y+.007*t*sin(i*4),.015+L*t)
   colors.push(...new T.Color(0xffc279).lerp(new T.Color(0xffede0),Math.min(1,t*3)).lerp(new T.Color(0xe04470),t*t*.93+.025*cos(x*16)).toArray())
  }
  geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const petal=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.67}))
  petal.rotation.y=angle;g.add(petal)
 }
}
cyl(0xebb042,0,.794,0,.072,.091,.04)
for(let i=0;i<27;i++){
 let x=.083*sin(i*2*P/27),z=.083*cos(i*2*P/27)
 curve(gold,[[x*.6,.721,z*.6],[x,.803,z],[x*1.12,.83,z*1.12]],.0037)
 ball(0xffc338,x*1.12,.834,z*1.12,.009,.018,.009)
}
for(let i=0;i<10;i++)ball(0xa87926,.048*sin(i*2.4)*Math.sqrt(i/9),.839,.048*cos(i*2.4)*Math.sqrt(i/9),.008,.005,.008)
await save('basin')
