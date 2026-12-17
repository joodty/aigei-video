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

const walnut=0x5b331d,oak=0xb56a34,cream=0xffd49d,roof=0x8d2616,brass=0xe59e3c,ink=0x392728
box(0x7b6c59,0,.107,0,2.376,.214,1.887,.063)
box(walnut,0,.827,0,2.33,1.271,1.821)
for(let j=0;j<10;j++){
 let h=.241+j*.127
 box(j%2?oak:0xb37042,0,h,0,2.413,.124,1.876,.018)
}
let triangle=new T.Shape()
triangle.moveTo(-1.156,1.423);triangle.lineTo(0,2.246);triangle.lineTo(1.156,1.423);triangle.closePath()
m(oak,new T.ExtrudeGeometry(triangle,{depth:1.86,bevelEnabled:false}),0,0,-.93)
for(let s of [-1,1]){
 for(let z of [-.928,.929])box(walnut,1.149*s,.813,z,.131,1.321,.121)
 let pitch=.608
 box(walnut,.66*s,1.811,0,1.724,.178,2.312).rotation.z=-s*pitch
 box(roof,.666*s,1.879,0,1.692,.122,2.264).rotation.z=-s*pitch
 for(let i=0;i<12;i++)box(0xb44125,.675*s,1.93,i*.192-1.059,1.68,.037,.052).rotation.z=-s*pitch
 for(let z of [-1.173,1.173])box(cream,.67*s,1.842,z,1.743,.087,.078).rotation.z=-s*pitch
 box(walnut,.728*s,.858,.986,.576,.644,.079)
 box(0xffb237,.728*s,.858,1.032,.487,.561,.032)
 for(let j of [-1,1]){
  box(walnut,.728*s+j*.076,.863,1.052,.03,.575,.027)
  box(0x24534c,.728*s+j*.369,.868,1.039,.147,.646,.091)
 }
 box(walnut,.728*s,.913,1.061,.538,.041,.036)
 box(0x422613,.728*s,.528,1.09,.664,.136,.183)
 for(let i=0;i<7;i++){
  let x=.728*s+.091*(i-3),y=.671+.024*sin(5*i)
  cyl(0x3b6331,x,.625,1.117,.009,.111)
  for(let side of [-1,1])ball(0x487143,x+.029*side,.62+.016*cos(i*2),1.135,.049,.023,.026).rotation.z=.55*side
  for(let j=0;j<5;j++)ball(i%2?0xda3614:0xffead3,x+.032*sin(1.257*j),y+.032*cos(1.257*j),1.14,.024,.026,.016)
  ball(brass,x,y,1.155,.022)
 }
 box(ink,s*1.223,.843,0,.051,.68,.651)
 box(0xffc352,s*1.26,.843,0,.033,.57,.56)
 box(walnut,s*1.282,.843,0,.023,.549,.049)
 box(walnut,s*1.282,.89,0,.027,.041,.562)
}
box(walnut,0,1.399,.964,2.27,.156,.087)
box(walnut,0,.714,1.003,.729,1.207,.148)
box(0x305c57,0,.694,1.091,.572,1.077,.066)
for(let i=-2;i<=2;i++)box(0x41736e,i*.105,.68,1.13,.091,1.044,.023)
ball(brass,.171,.692,1.173,.048)
box(0x776453,0,.047,1.169,.856,.094,.547,.018)
box(0x76604b,0,.13,1.074,.854,.082,.332,.009)
for(let i=0;i<2;i++){
 box(0xb58a63,0,.084+.087*i,1.339-i*.223,.924,.044,.231,.012)
 for(let s of [-1,1])cyl(0x604636,s*.399,.106+.087*i,1.37-i*.223,.011,.003)
}
for(let i=0;i<4;i++)box(brass,-.269,.348+i*.223,1.145,.039,.045,.022,.004)
for(let s of [-1,1]){
 box(0x4b2b18,.728*s,.49,1.114,.697,.03,.195,.007)
 for(let j=0;j<10;j++)box(0x97522c,.728*s+.065*(j-4.5),.546,1.182,.055,.114,.028,.005)
 for(let j=0;j<5;j++)box(walnut,s*1.206,.68+.101*j,.348,.064,.041,.043)
}
for(let j=-2;j<=2;j++)box(walnut,j*.069,1.737,1.04,.02,.174-.019*j*j,.023,.005)
for(let i=0;i<3;i++)box(ink,.746,2.166+.113*i,-.53,.295,.016,.326)

cyl(walnut,0,1.737,.954,.169,.111).rotation.x=P/2
cyl(brass,0,1.737,1.017,.118,.034).rotation.x=P/2
box(0x76685a,.746,1.99,-.53,.286,.986,.316)
box(0x594538,.746,2.462,-.53,.338,.116,.36)
await save("chalet")
// A young ram with a double curled lock, tapered horns and a soft ruff.
const wool=0xffefd2,taupe=0x543733
function matte(o,r=.93){
 o.material=o.material.clone();o.material.metalness=.01;o.material.roughness=r;return o
}
function joint(label,x,y,z,fn){
 const start=g.children.length;fn()
 const parts=g.children.slice(start),p=new T.Group()
 p.name=label;p.position.set(x,y,z);g.add(p)
 for(const a of parts)p.attach(a)
}
function puff(x,y,z,r,b=r,d=r,c=wool){
 let o=matte(ball(c,x,y,z,r,b,d))
 o.rotation.set(sin(x*82)*.29,cos(y*39)*.29,sin(z*32)*.41)
 return o
}
let state=317
function rand(){state=(1664525*state+1013904223)>>>0;return state/4294967296}
for(let s of [-1,1])for(let j of [-1,1]){
 let z=j*.294+s*.048,X=.196*s
 matte(curve(taupe,[[X,.483,z-.025],[X,.268,z+.022*j],[X,.184,z+.011*j],[X,.089,z-.013]],.056))
 matte(ball(taupe,X,.225,z+.023*j,.067,.071,.063))
 matte(cyl(0x302127,X,.067,z-.014,.069,.109,.078))
 for(let n of [-1,1])matte(box(0x2d2020,X+.037*n,.043,z+.039,.069,.086,.114,.029)).rotation.y=.061*n
 puff(X,.476,z,.135,.184,.131)
 for(let i=0;i<6;i++)puff(X+.066*sin(i),.398+.014*cos(5*i),z+.074*cos(i),.066,.082,.073)
}
matte(ball(wool,0,.722,-.072,.394,.413,.586))
for(let i=0;i<116;i++){
 let f=i*2.39996+rand()*.36,y=-.927+(i+rand())*1.913/116,r=Math.sqrt(1-y*y)
 let x=.35*r*cos(f),h=.724+.352*y,z=-.061+.508*r*sin(f),w=.091+rand()*.055
 puff(x,h,z,w,w*(.75+rand()*.46),1.13*w,[0xffedce,0xffe8c4,0xfff1dc,0xf8e4c3][i%4])
 if(i%3===0)puff(x*1.185,.7+(h-.7)*1.171,z*1.137,.067,.076,.073)
}
joint('Tuft',0,.77,-.58,()=>{
 puff(0,.722,-.682,.104,.151,.118)
 puff(-.012,.64,-.702,.079)
})
puff(0,.829,.341,.304,.265,.317)
matte(cyl(0xb4391a,0,.786,.391,.308,.088,.307)).rotation.x=.418
for(let t of [-1,1])hoop(0xeb983c,0,.786+.04*t,.391+.018*t,.308,.006).rotation.x=P/2+.418
joint('Bell',0,.642,.689,()=>{
 hoop(brass,0,.64,.698,.033,.008)
 ball(brass,0,.538,.705,.081,.092,.077)
 cyl(0xd68819,0,.496,.705,.078,.062,.098)
 hoop(brass,0,.47,.705,.093,.011).rotation.x=P/2
 ball(0x614021,0,.461,.705,.033)
})
joint('Fawn',0,.949,.397,()=>{
 const face=matte(ball(taupe,0,1.052,.515,.269,.302,.253))
 const p=(face.geometry=face.geometry.clone()).attributes.position
 for(let i=0;i<p.count;i++){
  let t=(1-p.getY(i))*.5
  p.setX(i,p.getX(i)*(1.1-.434*t*t))
  p.setZ(i,p.getZ(i)+.482*t*t)
 }
 face.geometry.computeVertexNormals()
 matte(ball(0x976452,0,.923,.743,.135,.113,.083))
 matte(ball(0x291d23,0,.959,.818,.048,.031,.022))
 curve(ink,[[0,.949,.839],[0,.913,.827]],.006)
 for(let s of [-1,1]){
  curve(ink,[[0,.913,.827],[s*.041,.896,.82],[s*.077,.909,.809]],.006)
  ball(0x28191d,s*.115,1.087,.753,.053,.063,.041)
  ball(0x080b15,s*.115,1.086,.771,.043,.052,.031)
  ball(0xffffff,s*.102,1.109,.799,.013)
  ball(0xdaa175,s*.132,1.065,.798,.005)
  matte(ball(0xc47860,s*.161,1.011,.723,.032,.015,.016))
  joint('Ear'+s,s*.216,1.046,.498,()=>{
   matte(ball(taupe,s*.353,1.016,.508,.183,.071,.082)).rotation.z=-s*.338
   matte(ball(0xd48a74,s*.384,1.004,.563,.128,.038,.036)).rotation.z=-s*.338
  })
  const pts=Array.from({length:49},(_,j)=>{
   let t=j/48,a=t*5.37,r=.158-t*.105
   return new T.Vector3(s*(.218+.146*t),1.224+r*sin(a),.395+r*cos(a))
  })
  let path=new T.CatmullRomCurve3(pts),geo=new T.TubeGeometry(path,104,1,20)
  let v=geo.attributes.position,w=new T.Vector3()
  for(let i=0;i<v.count;i++){
   let t=Math.floor(i/21)/104,q=path.getPointAt(t)
   w.fromBufferAttribute(v,i).sub(q).multiplyScalar((.078-.062*t)*(1+.042*sin(26*P*t))).add(q)
   v.setXYZ(i,w.x,w.y,w.z)
  }
  geo.computeVertexNormals()
  matte(m(0xa66c3b,geo,0,0,0),.64)
  for(let i of [0,48])matte(ball(0xa66c3b,...pts[i].toArray(),i?.016:.078),.64)
 }
 for(let i=0;i<25;i++){
  let a=i*2.4,d=Math.sqrt(i/25)
  puff(.22*cos(a)*d,1.367-.126*d*d-.037*sin(a),.511+.203*sin(a)*d,.074+rand()*.025,.087,.091)
 }
 puff(-.026,1.251,.723,.091,.107,.079)
})
await save('sheep')
