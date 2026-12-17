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

const charcoal=0x181e23,silver=0xbcac91,brass=0xc98d40,teal=0x1e4649
box(charcoal,0,.378,0,1.246,.731,.381,.077)
box(teal,0,.327,0,1.255,.522,.398,.054)
box(silver,0,.668,0,1.266,.178,.407,.041,.54)
box(silver,0,.047,0,1.245,.094,.403,.039,.55)
box(charcoal,-.492,.361,.17,.226,.573,.174,.058)
box(charcoal,.088,.794,0,.394,.145,.344,.042)
box(silver,.088,.839,0,.34,.067,.347,.018)
for(let x of [-.432,.434]){
 cyl(charcoal,x,.792,0,.13,.085)
 for(let i=0;i<34;i++)cyl(silver,x+.128*cos(i*P/17),.799,.128*sin(i*P/17),.008,.052)
 cyl(silver,x,.836,0,.118,.022)
}
cyl(charcoal,-.296,.794,.111,.058,.067)
cyl(0xbe3222,-.296,.842,.111,.051,.038)
for(let [z,r,l,c] of [[.221,.311,.091,silver],[.316,.281,.16,charcoal],[.402,.268,.034,brass],[.458,.254,.088,charcoal],[.513,.225,.044,silver],[.543,.211,.033,charcoal],[.56,.164,.014,0x082632]])cyl(c,.072,.373,z,r,l,r,.52).rotation.x=P/2
for(let i=0;i<48;i++)cyl(charcoal,.072+.279*cos(i*P/24),.373+.279*sin(i*P/24),.323,.009,.107).rotation.x=P/2
for(let r of [.139,.171,.196])hoop(0x314148,.072,.373,.565,r,.006)
ball(0x12465e,.072,.373,.566,.12,.12,.029)
ball(0x65afc5,.126,.42,.593,.031,.019,.004)
box(charcoal,.464,.672,.207,.187,.098,.022)
box(0x75a3a2,.465,.672,.222,.135,.061,.012)
ball(0xcd4627,-.265,.655,.223,.036)
for(let i=0;i<8;i++)box(0x253338,-.49,.136+i*.058,.253,.179,.011,.012,.005)
await save('camera')
const leather=0xb85a2e,trim=0xeaa064,wood=0x59301d
function stool(o,rough=.74){o.material=o.material.clone();o.material.roughness=rough;o.material.metalness=.02;return o}
for(let s of [-1,1])for(let j of [-1,1]){
 let leg=stool(cyl(wood,.32*s,.252,.301*j,.04,.418,.022))
 leg.rotation.set(-j*.148,0,s*.154)
 cyl(brass,s*.351,.029,j*.331,.032,.058,.029,.58)
 cyl(0x3a2118,s*.351,.059,j*.331,.032,.009)
}
stool(box(wood,0,.45,0,.801,.078,.741,.03),.45)
function welt(parent,pts,width=.004,c=trim){
 const geo=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),true),128,width,8,true)
 const seam=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.65}))
 parent.add(seam)
}
function pad(c,x,y,z,w,h,d,r,axis){
 const o=stool(m(c,new T.SphereGeometry(1,128,92),x,y,z)),q=o.geometry.attributes.position
 const press=(x,y)=>{let v=0;for(let i=-1;i<=1;i++)for(let j of [-1,1]){
  let a=x-i*.18,b=y-j*.093
  v+=.033*Math.exp(-(a*a+b*b)/.0025)*(1+.11*cos(4*Math.atan2(a,b)))
 }return v}
 for(let i=0;i<q.count;i++){
  const pow=x=>Math.sign(x)*Math.abs(x)**.465
  let u=w/2*pow(q.getX(i)),v=h/2*pow(q.getY(i)),a=d/2*pow(q.getZ(i))
  if(axis==='back'&&a>0)a+=Math.min(1,a*14)*(.034*(1-(2*u/w)**2)*(1-(2*v/h)**2)-press(u,v))
  else if(v>0&&axis!=="back")v+=.026*(1-(2*u/w)**2)*(1-(2*a/d)**2)
  q.setXYZ(i,u,v,a)
 }
 o.geometry.computeVertexNormals()
 const b=axis==='back'
 const edge=Array.from({length:144},(_,i)=>{
  const t=i*P/72,k=x=>Math.sign(x)*Math.abs(x)**.465
  let X=(w/2+.0006)*k(sin(t)),Y=((b?h:d)/2+.0006)*k(cos(t))
  return b?[X,Y,0]:[X,0,Y]
 })
 welt(o,edge,.0045)
 if(b)for(let i=-1;i<=1;i++)for(let j of [-1,1]){
  let X=.18*i,Y=j*.093,Z=d*.5+.034*(1-(2*X/w)**2)*(1-(2*Y/h)**2)-.018
  const stud=stool(ball(0x773719,X,Y,Z,.019,.019,.009));o.add(stud)
 }
 return o
}
stool(box(0x803916,0,.812,-.319,.799,.685,.144,.071)).rotation.x=-.156
pad(leather,0,.573,.055,.717,.186,.696,.087,'seat')
pad(0xc86b39,0,.871,-.215,.738,.517,.189,.088,'back').rotation.x=-.161
for(let s of [-1,1]){
 stool(box(wood,s*.39,.647,-.015,.097,.39,.478,.031))
 pad(leather,s*.427,.756,-.01,.159,.329,.757,.079,'arm')
 for(let j of [-1,1])stool(box(0x774427,s*.433,.599,.225*j,.062,.242,.049,.019))
 for(let j=0;j<8;j++)ball(brass,s*.427,.667+.022*j,.367,.006)
}
await save('chair')
