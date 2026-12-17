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
 cache[key]??=new T.MeshStandardMaterial({color:c,roughness:.57,metalness:metal})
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

// Ring sections sampled with monotone spacing. Outward winding is axis-dependent.
const vec=(...a)=>new T.Vector3(...a),C=v=>new T.Color(v),mix=(a,b,t)=>a+(b-a)*t,cl=t=>Math.min(1,Math.max(0,t))
function sculpt(name,n,k,f,color,rough=.74,metal=.02,flip=false){
 const pts=[],cs=[],idx=[]
 for(let j=0;j<=k;j++)for(let i=0;i<n;i++){
  const t=j/k,a=i*P*2/n,p=f(a,t)
  pts.push(...p)
  cs.push(...(typeof color==='function'?color(...p,t,a):C(color)).toArray())
  let x=j*n+i,y=j*n+(i+1)%n
  if(j>0)idx.push(x-n,y-n,x,y-n,y,x)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cs,3))
 geo.setIndex(flip?idx.reverse():idx);geo.computeVertexNormals()
 const o=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:metal,side:T.DoubleSide}))
 o.name=name;g.add(o);return o
}
function profile(rows,t){
 let p=t*(rows.length-1),i=Math.min(Math.floor(p),rows.length-2),s=p-i
 return rows[i].map((b,j)=>{
  const a=rows[Math.max(i-1,0)][j],c=rows[i+1][j],d=rows[Math.min(rows.length-1,i+2)][j]
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
 })
}
function node(name,x,y,z,fn){
 let b=g.children.length;fn()
 const kids=g.children.slice(b),r=new T.Group()
 r.position.set(x,y,z);r.name=name;g.add(r)
 for(let m of kids)r.attach(m)
 return r
}
function taper(col,p,r,depth=1,rough=.61){
 const path=new T.CatmullRomCurve3(p.map(v=>vec(...v))),axis=path.computeFrenetFrames(28,false)
 return sculpt('quill',12,28,(a,t)=>{
  let pt=path.getPointAt(t),i=Math.round(t*28)
  return pt.addScaledVector(axis.normals[i],cos(a)*r(t)).addScaledVector(axis.binormals[i],sin(a)*r(t)*depth).toArray()
 },col,rough)
}

const ink=0x1b1825,orange=0xea7019,gold=0xffbd24,ivory=0xfff6d9
const ringMesh=(name,row,paint,r=.79,metal=0)=>sculpt(name,80,76,(a,t)=>{
 let [y,x,b,f]=profile(row,t)
 return [sin(a)*x,y,(b+f)/2+(f-b)*cos(a)*.5]
},paint,r,metal)
const belly=[[.183,0,-.05,-.05],[.21,.131,-.29,.16],[.293,.242,-.467,.321],[.423,.306,-.594,.431],[.527,.301,-.659,.458],[.601,.277,-.608,.442],[.668,.231,-.344,.413],[.699,.194,-.115,.392],[.734,.156,.068,.381],[.78,.132,.119,.386],[.831,.114,.144,.377],[.854,0,.26,.26]]
ringMesh('breast',belly,(x,y,z,t,a)=>{
 const c=C(0xd1c9b6).lerp(C(0x57504a),cl((y-.39)*3.3))
 c.lerp(C(0x3a3340),cl((-z-.35)*5)).lerp(C(0xf4eeda),cl((.339-y)*8))
 const bib=cl((z+.47*(y-.57)-.105-.28*Math.abs(x))/.063)
 return c.lerp(C(0x78321c).lerp(C(0xaf532e),cl((.75-y)*3.1)),bib).multiplyScalar(.965+.048*cos(92*y+9*sin(a*4))+.012*sin(25*a))
})
ringMesh('linen ring',[[.723,0,.238,.238],[.724,.164,.036,.389],[.748,.157,.067,.39],[.769,.139,.102,.389],[.775,0,.25,.25]],ivory)
node('Crown',0,.768,.25,()=>{
 ringMesh('emerald velvet',[[.731,0,.248,.248],[.752,.129,.091,.381],[.817,.135,.114,.415],[.887,.169,.113,.508],[.965,.207,.097,.556],[1.053,.214,.111,.56],[1.138,.184,.152,.535],[1.196,.122,.23,.462],[1.224,.068,.297,.402],[1.232,0,.348,.348]],(x,y,z,t,a)=>{
   const c=C(0x053740).lerp(C(0x00815a),cl(.28+1.77*(z-.21)+.89*(y-.942)-.11*cos(a*3)))
   return c.lerp(C(0x065164),cl(.5+2.4*(y-1.18)-.67*cos(a*2))).multiplyScalar(.973+.025*sin(91*y+4*cos(6*a)))
 },.46,.19)
 // Upper and lower mandibles, seam, nail
 for(const [num,dy,thick,col] of [[0,0,1,0xffbd1a],[1,-.014,.395,0x58301d],[2,-.03,.61,0xe48c14]]){
  sculpt('bill'+num,42,44,(a,t)=>{
    let [z,w,h,Y]=profile([[.469,.07,.062,.96],[.535,.096,.059,.965],[.593,.094,.037,.956],[.688,.112,.024,.951],[.741,.085,.019,.954],[.765,0,0,.957]],t)
    return [sin(a)*w*(1-num*.019),Y+dy+h*thick*(cos(a)>0?cos(a)*(num===0?1.46:.16):cos(a)*(num===0?.245:.81)),z-.007*num]
   },(x,y,z)=>C(col).lerp(C(0x483125),cl((z-.744)*56)*cl(2.1-Math.abs(x)*43)),.43,.055,true)
 }
 for(let s of [-1,1]){
   ball(0x81521d,s*.047,.996,.606,.014,.006,.023).rotation.x=.224
   let px=.161*s,py=1.053,pz=.47
   node('Eye'+(s>0?'R':'L'),px,py,pz,()=>{
     for(let [c,z,w,h,d] of [[0x07372a,-.002,.059,.058,.018],[0xbc8d43,.003,.05,.05,.019],[0x201925,.011,.046,.046,.02],[0x100f18,.019,.035,.04,.017]]){
      ball(c,px,py,pz+z,w,h,d)
     }
     ball(0xffffff,px-.012,py+.017,pz+.034,.011)
     ball(0xb1cfde,px+.017,py-.015,pz+.031,.0048)
     taper(0x075442,[[px-.061,py+.016,pz-.002],[px-.031,py+.052,pz+.002],[px+.023,py+.054,pz+.002],[px+.059,py+.014,pz-.003]],t=>.001+.012*sin(t*P))
   }).rotation.y=s*.895
 }
})
// Folded remiges. Curved sections taper into a single pointed rear wing.
for(let s of [-1,1]){
 function feather(name,p,w,h,paint){
  const path=new T.CatmullRomCurve3(p.map(([x,y,z])=>vec(x*s,y,z)))
  return sculpt(name,18,23,(a,t)=>{
   const v=path.getPoint(t),u=Math.pow(Math.max(0,sin(t*P)),.59)*(1.19-.56*t)
   return [v.x+s*w*u*cos(a),v.y+h*u*sin(a),v.z]
  },(x,y,z,t,a)=>(typeof paint==='function'?paint(t):C(paint)).multiplyScalar(.87+.119*cos(a)+.067*cos(3*a)+.083*t),.72,.034,s>0)
 }
 feather('mantle',[[.133,.518,.232],[.237,.508,-.054],[.169,.539,-.406],[.074,.595,-.674]],.107,.178,0x776252)
 for(let j=0;j<5;j++){
   let y=.375+.044*j
   feather('primaries',[[.27,y+.031,-.126],[.294-.005*j,y,-.287],[.222,y+.028,-.476],[.121-.013*j,.533+.026*j,-.723-.013*j]],.037,.05,j%2?0x413a36:0x564d48)
 }
 for(let j=0;j<5;j++){
   let y=.372+j*.033
   feather('speculum',[[.28,y,.01],[.328+.003*j,y,-.155],[.277,y+.032,-.342],[.214,y+.058,-.478]],.029,.036,t=>C(t<.266?0x514a43:t<.351||t>.828&&t<.91?0xfff4df:t<.404||t>.751?0x29273c:j<2?0x38308b:0x2756aa))
 }
 for(let j=0;j<6;j++){
  const y=.415+.038*j,x=.291-.006*j
  feather('coverts',[[.128,.527,.244],[x,y+.01,.072],[x+.044,y,-.082],[x-.042,y+.021,-.152-.059*j]],.041,.059,j%2?0x99877a:0xb1a495)
 }
 for(let j=0;j<5;j++){
  let x=.242-.042*j
  feather('scapulars',[[.071,.629,.138],[x,.595+j*.017,-.055],[x,.587+j*.015,-.306],[x*.56,.598+j*.009,-.56-.03*j]],.057,.058,j%2?0x78675a:0x61524b)
 }
}
node('Fan',0,.502,-.499,()=>{
 for(let j=-4;j<=4;j++)sculpt('tail feather',14,21,(a,t)=>{
  let w=sin(P*t)**.55
  return [j*(.016+.029*t)+.061*w*cos(a),.448+.159*t+.037*t*t+.032*w*sin(a),-.416-.431*t+.021*Math.abs(j)*t]
 },(x,y,z,t)=>C(t>.792?0xeee2c8:0x242733),.77,.026,true)
 for(let s of [-1,1])taper(0x192b2e,[[.057*s,.578,-.546],[.043*s,.63,-.733],[.039*s,.699,-.729],[.037*s,.693,-.651],[.035*s,.661,-.652]],t=>.034*(1-t)+.002)
})
for(let s of [-1,1]){
 node('Paddle'+s,s*.133,.206,-.054,()=>{
  taper(orange,[[s*.143,.247,-.08],[s*.146,.141,-.106],[s*.153,.048,-.057]],t=>.029+.016*t)
  sculpt('web',56,14,(a,t)=>{
   let r=(1-cos(a))*.5
   let u=cl(Math.sin(t*P)*2.6)
   let x=Math.sin(a)*(.032+.106*r)
   return [s*(.165+(.035*r-.012)*u)+x*u,.017+.015*(1-r)*u+.017*cos(t*P),.025+u*(-.138+r*.305-.037*Math.abs(sin(x*32))*r)]
  },0xed7414,.51)
  for(let j=-1;j<=1;j++)taper(0xfa821d,[[.153*s,.043,-.049],[.167*s+.059*j,.027,.061],[.185*s+.111*j,.022,.18-.027*Math.abs(j)],[.185*s+.113*j,.019,.193-.027*Math.abs(j)]],t=>.022*(1-t*.76))
 })
}
await save('duck')
