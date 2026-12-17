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

const navy=0x154b60,white=0xfff4dc,red=0xe94629,wood=0xc48343,teal=0x00878d
function panel(c,n,h,F){
 const pos=[],idx=[]
 for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
  let k=i+j*(n+1);pos.push(...F(i/n,j/h))
  if(i*j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals()
 let a=m(c,geo,0,0,0);a.material.side=T.DoubleSide;return a
}
cyl(wood,0,.936,0,.025,1.872)
cyl(white,0,1.939,0,.053,.114)
ball(wood,0,2.007,0,.064)
for(let j=0;j<12;j++){
 let slice=(u,v,hem=0)=>{
  let t=(j+u)*P/6,r=1.184*v*(1-.037*sin(P*u))
  return [r*cos(t),1.944-.406*v**1.74+.039*sin(P*u)*v-hem*(.058+.103*sin(P*u)),r*sin(t)]
 }
 panel(j%2?red:white,12,14,slice.bind(null))
 panel(j%2?red:white,12,3,(u,v)=>slice(u,1,v))
 curve(wood,[slice(0,0),slice(0,.5),slice(0,1)],.008)
 curve(wood,[[0,1.31,0],slice(0,.526)],.009)
}
box(0x118d99,0,.012,0,1.573,.024,1.189,.012)
for(let i=-4;i<=4;i++)box(white,i*.172,.026,0,.07,.008,1.183,.003)
box(0x11849e,-.462,.201,-.087,.475,.352,.382,.055)
box(white,-.462,.406,-.087,.494,.093,.394,.042)
box(navy,-.462,.357,.119,.121,.081,.021,.009)
curve(white,[[-.711,.292,-.097],[-.682,.516,-.097],[-.455,.552,-.097],[-.237,.516,-.097],[-.206,.292,-.097]],.016)
for(let i=0;i<8;i++)panel([white,red,white,0xfabd16][i%4],6,24,(u,v)=>{
 let t=(u+i)*P/4,r=.298*sin(v*P)
 return [.406+r*cos(t),.328+.298*cos(v*P),.217+r*sin(t)]
})
await save('shade')
// Keel and planking
const hull=(u,v,s=1)=>{
 let t=2*u-1,r=Math.pow(Math.max(0,1-t*t),.68)
 return [t*(.984+.21*v)+.132*(1-v),.069+.112*t*t+.436*v+.061*t**6,.407*s*r*(1-(1-v)**2)]
}
for(let s of [-1,1]){
 panel(navy,66,12,(u,v)=>hull(u,.64*v,s))
 panel(white,66,5,(u,v)=>hull(u,.64+.312*v,s))
 panel(red,66,2,(u,v)=>hull(u,.952+.048*v,s))
}
panel(wood,66,4,(u,v)=>hull(u,1,v*2-1))
box(white,.092,.621,0,.961,.234,.486,.045)
box(0xbb6a34,.1,.756,0,1.024,.068,.52)
for(let i=-1;i<=1;i++)for(let s of [-1,1])ball(navy,.1+i*.281,.64,s*.241,.069,.054,.016)
cyl(wood,-.153,1.708,0,.023,2.394)
curve(wood,[[-.166,.862,0],[.3,.86,0],[1.001,.811,0]],.021)
for(let x of [-1.134,1.146])curve(white,[[-.153,2.76,0],[x,.678,0]],.006)
const sail=(u,v)=>[-.118+u*(1-v)*1.115,.901+1.82*v-.056*u*(1-v),.031+.185*sin(P*u)*(1-v)]
for(let [y,h,c] of [[0,.134,red],[.134,.035,navy],[.169,.442,white],[.611,.064,red],[.675,.325,white]])panel(c,16,12,(u,v)=>sail(u,y+h*v))
panel(0xffd58e,16,16,(u,v)=>[-.234-.839*u*(1-v),.779+1.721*v-.076*u*(1-v),.026+.131*sin(P*u)*(1-v)])
panel(red,8,2,(u,v)=>[-.153+.439*u,2.881-.19*v*(1-u),.067*sin(u*6)])
await save('sloop')
