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
let idx=0
function wheel(s,x,z,r,w,color){
 const start=g.children.length,X=x*s
 const rubber=0x252628
 for(let [off,R,l,c] of [[0,.938*r,w,rubber],[w*.47,.819*r,w*.14,0x1a1e21],[w*.52,.655*r,.045,color],[w*.59,r*.49,.047,0x434648],[w*.66,r*.22,.052,color]])cyl(c,X+s*off,r,z,R,l).rotation.z=P/2
 for(let [R,t,c] of [[.68,.028,rubber],[.564,.023,color],[.768,.012,0x373837],[.255,.02,0x151c1f]])hoop(c,X+s*w*.601,r,z,r*R,r*t).rotation.y=P/2
 for(let i=0;i<8;i++){
  let a=i*P/4
  cyl(0xcfc5aa,X+w*.685*s,r+.33*r*cos(a),z+.33*r*sin(a),.015,.036).rotation.z=P/2
 }
 // Split chevron tread with a crown on the rolling circle.
 for(let i=0;i<25;i++)for(let k of [-1,1]){
  let a=i*2*P/25+.025*k
  let lug=box(0x323132,X+k*w*.255,r+.957*r*cos(a),z+.957*r*sin(a),w*.58,.072*r,.119*r,.009)
  lug.rotation.set(a,k*.366,0,'XYZ')
 }
 box(0xc99550,X+s*w*.623,r+r*.556,z,.024,.042,.063,.006)
 const parts=g.children.slice(start),p=new T.Group()
 p.name='tire'+idx++;p.position.set(X,r,z)
 g.add(p);for(let o of parts)p.attach(o)
}
function pane(o){
 const p=o.geometry.attributes.position,v=[]
 let b=new T.Box3().setFromObject(o),h=b.getSize(new T.Vector3()).y
 for(let i=0;i<p.count;i++){
  let k=p.getY(i)/h+.5
  v.push(...new T.Color(0x112e38).lerp(new T.Color(0x568699),k**1.3).toArray())
 }
 o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.31})
 o.geometry.setAttribute('color',new T.Float32BufferAttribute(v,3))
}
const red=0xc02e16,rust=0x963621,steel=0x242b35,gold=0xffb823,cream=0xffe6b0
for(let s of [-1,1])wheel(s,.656,-.676,.483,.322,cream)
for(let s of [-1,1])wheel(s,.624,.852,.34,.251,cream)
box(steel,0,.471,.026,.935,.293,2.12,.063)
box(red,0,.846,.522,.917,.568,1.366,.086)
box(rust,0,1.127,.47,.52,.06,1.149)
box(steel,0,.827,1.204,.647,.407,.061)
for(let j=-4;j<=4;j++)box(0xb4a99b,j*.062,.816,1.245,.019,.349,.025)
box(steel,0,.436,1.181,1.158,.149,.203)
box(red,0,1.218,-.554,1.058,.814,.894,.067)
for(let s of [-1,1]){
 pane(box(0x274457,s*.524,1.368,-.554,.03,.431,.725))
 box(red,s*.533,1.383,-.51,.036,.47,.037)
 box(red,s*.643,1.021,-.67,.493,.098,1.01,.035)
 box(cream,s*.39,1.038,1.2,.153,.132,.075,.032)
 box(0x945b32,s*.464,.851,.594,.041,.119,1.02)
 box(steel,s*.598,.58,.053,.33,.041,.32)
}
pane(box(0x304e5d,0,1.39,-.102,.944,.401,.042,.02))
box(cream,0,1.674,-.516,1.173,.115,1.139,.044)
cyl(steel,.345,1.415,.353,.052,.662)
cyl(0x535059,.345,1.69,.353,.066,.17)
cyl(gold,-.35,1.804,-.707,.091,.148)

pane(box(steel,0,1.383,-1.004,.939,.411,.04))
for(let side of [-1,1]){
 let X=side*.646
 box(steel,X,1.024,-1.181,.274,.114,.058)
 box(0xf33b17,X,1.025,-1.216,.171,.073,.019,.006)
 box(0xffb937,X+.101*side,1.025,-1.218,.045,.073,.019)
 box(steel,X,.825,-1.175,.338,.32,.036)
 box(rust,X,.686,-1.197,.309,.041,.012)
 box(steel,.222*side,.486,-1.188,.081,.103,.417).rotation.x=-.169
 cyl(0xa69b83,side*.221,.442,-1.355,.043,.15)
 curve(steel,[[side*.52,1.53,-.153],[side*.725,1.53,-.121],[side*.746,1.41,-.113]],.015)
 box(steel,.749*side,1.408,-.106,.133,.212,.057,.026)
 pane(box(steel,.749*side,1.408,-.144,.108,.182,.014))
 box(steel,side*.543,1.106,-.725,.039,.029,.137)
 for(let j=0;j<8;j++)box(steel,.466*side,.987,.71+.048*j,.017,.107,.022,.007).rotation.x=-.21
 for(let j=0;j<5;j++)box(0x93846b,side*.65,.602,-.042+.049*j,.204,.012,.012,.004)
 box(0xff8d14,side*.486,.942,1.175,.048,.062,.085)
 cyl(steel,side*.433,.332,.854,.084,.27).rotation.z=P/2
}
cyl(steel,0,.336,.854,.091,1.13).rotation.z=P/2
ball(0x4e5353,0,.326,.851,.153,.127,.138)
cyl(0x424347,0,.73,-1.075,.108,.204).rotation.x=P/2
cyl(gold,0,.73,-1.19,.067,.047).rotation.x=P/2
box(steel,0,.594,-1.209,.108,.095,.39)
hoop(0x6a6d6b,0,.593,-1.437,.081,.029).rotation.x=P/2
for(let z of [.06,-1.087])for(let i of [-1,1]){
 box(steel,i*.402,1.679,z,.197,.098,.068)
 box(0xffecba,i*.402,1.679,z+.039*Math.sign(z),.164,.069,.032)
}
curve(steel,[[-.342,1.205,-.073],[-.097,1.291,-.073],[.206,1.44,-.073]],.011)
cyl(steel,-.35,1.749,-.707,.104,.063)

await save('tractor')
const straw=0xdda553
cyl(0x814a25,0,.803,0,.063,1.606)
box(0x663326,0,1.184,0,1.638,.095,.115)
cyl(0x346477,0,.958,0,.21,.594,.303)
for(let s of [-1,1]){
 cyl(0x416d81,s*.425,1.184,0,.141,.521,.15).rotation.z=P*.5
 cyl(rust,s*.625,1.184,0,.153,.081).rotation.z=P*.5
 for(let j=-4;j<=4;j++)box(straw,s*.749,1.179+j*.021,.011,.225,.024,.051).rotation.z=s*j*.052
 for(let j=0;j<6;j++)box(straw,s*(j+.55)*.044,.63,.006,.036,.21,.062).rotation.z=s*j*.058
}
ball(cream,0,1.589,0,.304,.287,.274)
cyl(straw,0,1.918,0,.143,.323,.289)
cyl(0xaa4619,0,1.819,0,.259,.069,.277)
cyl(straw,0,1.768,0,.438,.061,.453)
for(let s of [-1,1]){
 ball(steel,.111*s,1.605,.257,.029,.036,.018)
 ball(0xe77942,.174*s,1.536,.218,.046,.024,.016)
}
ball(0xe27123,0,1.561,.281,.04,.032,.052)
curve(steel,[[-.084,1.51,.255],[0,1.485,.254],[.084,1.51,.255]],.009)
for(let j=0;j<3;j++)ball(gold,0,.818+.132*j,.271-.023*j,.028)
cyl(red,0,1.292,0,.238,.138,.249)
box(red,.218,1.153,.185,.132,.36,.049).rotation.z=.534
await save('scarecrow')
