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

const jet=0x1b232c,rubber=0x111519,steel=0x596c76,zinc=0xabbac3,gold=0xf3a720,light=0x83f6fa
// Autonomous transfer robot
box(jet,0,.328,0,1.611,.454,1.951,.136)
box(gold,0,.583,0,1.691,.38,1.99,.114)
box(jet,0,.792,0,1.622,.085,1.892,.042)
box(steel,0,.871,-.021,1.508,.113,1.782,.044,.58)
for(let i=-4;i<=4;i++)box(jet,i*.153,.941,0,.074,.046,1.648,.019)
for(let s of [-1,1]){
 for(let z of [-.63,.63]){
  const start=g.children.length
  for(let [x,r,l,c] of [[.744,.268,.194,rubber],[.852,.173,.038,steel],[.872,.124,.03,jet],[.892,.057,.028,zinc]])cyl(c,s*x,.268,z,r,l).rotation.z=P/2
  for(let i=0;i<6;i++)cyl(zinc,s*.896,.268+.092*cos(i*P/3),z+.092*sin(i*P/3),.013,.028).rotation.z=P/2
  const parts=g.children.slice(start),wheel=new T.Group()
  wheel.name='tire'+start;wheel.position.set(.77*s,.268,z)
  g.add(wheel)
  for(const part of parts)wheel.attach(part)
 }
 box(jet,.519*s,.557,.965,.421,.174,.116,.05)
 box(light,.519*s,.571,1.026,.34,.042,.02,.01)
 box(jet,.831*s,.593,.026,.051,.156,.57,.021)
 for(let i=-3;i<=3;i++)box(steel,.86*s,.59,.071*i,.016,.112,.032,.003).rotation.x=-.39
 box(zinc,.625*s,.987,.187,.065,.056,1.306,.014)
}
box(jet,0,.58,1.006,.414,.259,.059,.039)
for(let x of [-.098,.098]){
 cyl(steel,x,.612,1.041,.071,.061).rotation.x=P/2
 ball(0x244559,x,.612,1.093,.052)
 ball(light,x+.011,.631,1.143,.014)
}
box(gold,0,1.121,-.622,1.182,.383,.361,.056)
box(jet,0,1.173,-.435,1.041,.125,.02,.01)
for(let x of [-.41,.41])box(light,x,1.168,-.419,.119,.04,.021,.01)
for(let [y,r,l,c] of [[1.327,.247,.07,jet],[1.399,.17,.097,steel],[1.492,.204,.112,0x183a49],[1.558,.201,.039,gold]])cyl(c,0,y,-.631,r,l)
for(let j=0;j<14;j++)ball(light,.199*cos(j*P/7),1.489,.199*sin(j*P/7)-.631,.015)
await save('carrier')
// Reinforced aluminium equipment trunk
box(0x9a3818,0,.499,0,1.663,.889,1.117,.086)
box(jet,0,.888,0,1.71,.097,1.173,.033)
box(0xcf4e13,0,1.016,0,1.687,.197,1.143,.043)
for(let x of [-.737,.737]){
 for(let z of [-.476,.476]){
  box(jet,x,.137,z,.282,.274,.277,.034)
  box(jet,x,1.055,z,.28,.217,.275,.032)
  box(steel,x,.588,z,.233,.774,.241,.029,.62)
  for(let h of [.119,.23,1.05])ball(zinc,x,h,z*1.3,.027)
 }
 for(let z of [-.184,.184])box(jet,x*1.125,.608,z,.143,.141,.094,.018)
 box(zinc,x*1.197,.601,0,.061,.074,.473,.024)
}
for(let i=-2;i<=2;i++){
 box(0xf1722c,i*.22,1.115,0,.111,.068,1.07,.022)
 for(let j of [-1,1])box(0xd94f19,i*.224,.476,j*.555,.139,.596,.066,.026)
}
for(let x of [-.43,.43]){
 box(jet,x,.819,.604,.197,.377,.086,.018)
 box(zinc,x,.816,.667,.142,.257,.06,.018,.73)
 box(steel,x,.855,.708,.17,.07,.045)
 for(let y of [.733,.927])ball(jet,x,y,.698,.017)
}
box(jet,0,.487,.604,.376,.222,.059)
for(let i=-1;i<=1;i++)box(gold,i*.093,.486,.641,.049,.152,.01,.002).rotation.z=-.45
await save('case')
