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
const ink=0x192527,cream=0xffefcf,sand=0xffb22e,copper=0xcc4e14,green=0x116456
// Pitched tent with separate fly, anchored poles and rolled flaps
box(ink,0,.049,0,2.15,.095,1.929,.041)
for(let s of [-1,1]){
 box(sand,s*.562,.759,0,1.871,.055,2.064).rotation.z=-s*.93
 box(copper,s*1.055,.104,0,.189,.111,2.063).rotation.z=-s*.93
 for(let z of [-.983,.983]){
  curve(ink,[[s*1.131,.0,z],[s*.551,.77,z],[0,1.548,z]],.026)
  curve(cream,[[s*.583,.795,z],[s*1.328,.0,z*1.14]],.007)
 }
 let q=new T.Shape();q.moveTo(0,1.46);q.lineTo(s*1.061,.092);q.lineTo(s*.58,.092);q.lineTo(0,1.13);q.closePath()
 m(copper,new T.ExtrudeGeometry(q,{depth:.013,bevelEnabled:false}),0,0,.93)
 curve(sand,[[.03*s,1.14],[s*.34,.5],[.66*s,.127]].map(([x,y])=>[x,y,.971]),.052)
 for(let j=0;j<3;j++)ball(0xefa734,s*(.104+.194*j),.954-.373*j,.985,.065)
}
const end=new T.Shape();end.moveTo(-1.074,0);end.lineTo(0,1.498);end.lineTo(1.074,0);end.closePath()
m(0x8a451e,new T.ExtrudeGeometry(end,{depth:.014,bevelEnabled:false}),0,0,-.935)
box(ink,0,1.496,0,.14,.091,2.184)
box(green,0,.138,-.119,1.491,.11,1.531,.051)
box(cream,0,.258,-.569,1.025,.17,.361,.066)
curve(ink,[[-.21,1.38,.992],[0,1.125,1.045],[.21,1.38,.992]],.009)
cyl(ink,0,1.128,1.048,.054,.067,.113)
cyl(0xffe58a,0,1.024,1.048,.078,.137)
cyl(ink,0,.93,1.048,.09,.041)
await save("tent")
for(let z of [-.836,.9])for(let s of [-1,1])wheel(s,.783,z,.394,.301,cream)
box(ink,0,.49,0,1.24,.312,2.773,.111)
box(green,0,.992,0,1.568,.391,2.69,.119)
box(ink,0,1.378,-.364,1.434,.623,1.746,.101)
pane(box(0x285455,0,1.412,.51,1.248,.414,.039))
box(cream,0,1.711,-.378,1.571,.129,1.864,.072)
box(ink,0,.512,1.394,1.782,.183,.211)
box(ink,0,.889,1.336,.833,.403,.061)
for(let i=-3;i<=3;i++)box(0x586564,i*.111,.881,1.377,.049,.324,.027)
for(let s of [-1,1]){
 for(let z of [-.76,.067])pane(box(0x2c464b,s*.717,1.39,z,.026,.39,.63,.012))
 for(let z of [-.836,.9])box(ink,s*.77,.878,z,.359,.132,.949,.046)
 for(let [c,r,z] of [[ink,.166,1.339],[cream,.123,1.387]])cyl(c,s*.56,.948,z,r,.064).rotation.x=P/2
 box(ink,s*.814,1.296,.426,.157,.188,.112,.043)
 box(ink,s*.544,1.806,-.397,.068,.069,1.722)
}
for(let j=-1;j<=1;j++)box(ink,0,1.874,-.429+j*.615,1.328,.072,.086)
box(copper,0,2.011,-.382,1.025,.228,1.019,.086)
for(let x of [-.327,.327])box(ink,x,2.019,-.382,.064,.231,1.022)

pane(box(ink,0,1.402,-1.242,1.278,.399,.03))
box(ink,0,.528,-1.391,1.742,.192,.233,.053)
for(let s of [-1,1]){
 box(green,s*.651,.717,.019,.287,.511,.752,.045)
 box(ink,s*.798,.456,.021,.226,.104,.758,.03)
 for(let z of [-.836,.9]){
   const arch=Array.from({length:19},(_,j)=>[s*.907,.394+.469*sin(j*P/18),z+.474*cos(j*P/18)])
   curve(ink,arch,.049)
 }
 for(let z of [-.67,.055]){
   box(0x0a4437,s*.79,.993,z,.034,.378,.694,.014)
   box(0x24775e,s*.808,.985,z,.018,.346,.671,.012)
   box(ink,s*.826,1.088,z-.169,.03,.05,.181)
   box(0xa79e81,s*.843,1.101,z-.169,.021,.022,.141)
 }
 box(ink,s*.635,.94,-1.333,.155,.364,.092)
 for(let [y,c] of [[1.046,0xff9f24],[.94,0xff3415],[.834,cream]])box(c,s*.635,y,-1.395,.128,.088,.037)
 box(0xde5815,s*.74,.723,1.35,.102,.059,.033)
 box(0xf09521,s*.495,.423,1.492,.144,.121,.044)
 hoop(0xa49678,s*.56,.948,1.412,.122,.014)
 ball(0xfff4c7,s*.56,.948,1.42,.111,.111,.037)
 curve(ink,[[s*.034,1.242,.536],[s*.248,1.306,.536],[s*.507,1.43,.536]],.009)
 for(let i=0;i<3;i++)box(ink,s*.414,1.20,.883+i*.085,.203,.02,.045,.01)
 for(let y of [1.984,2.043])box(0x94411c,0,y,-.388,1.039,.025,1.037,.011)
}
for(let [r,z,c] of [[.37,-1.485,ink],[.246,-1.604,cream],[.173,-1.663,ink]])cyl(c,0,.994,z,r,.197).rotation.x=P/2
for(let i=0;i<24;i++)box(0x273133,.362*sin(i*P/12),.994+.362*cos(i*P/12),-1.48,.067,.034,.198).rotation.z=-i*P/12
for(let i=0;i<6;i++)cyl(cream,.103*sin(i*P/3),.994+.103*cos(i*P/3),-1.77,.019,.028).rotation.x=P/2
box(ink,0,1.835,.545,1.015,.141,.144,.03)
for(let j=-4;j<=4;j++)box(cream,j*.107,1.835,.624,.087,.093,.021,.012)

await save('ranger')
