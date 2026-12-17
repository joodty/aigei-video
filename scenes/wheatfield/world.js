import {T,V,pi,tau,sin,cos,clamp,ease,mix} from './studio.js'
import {tools} from './land.js'
export function build(a){
 const {scene,group,root,box,ball,cyl,ring,rod,grid,mesh,line,lit,mat,point,glow,occlude,surface:S,motes,shader,time,noise,rnd:R,data}=a
 const {air,land,stone,bush,grains,pick,fence}=tools(a)

 air(.48,[-.246,.202,-1],.38)
 const earth=(x,z)=>ease(1.88,8,Math.abs(x))*(.49+.33*sin(x*.43+z*.42))+.67*ease(7,18,-z)
 const lane=z=>1.84+.137*sin(z*1.7)+.116*cos(z*2.66)-.58*ease(0,4,z)
 const palette=[0x74832a,0x7d942e,0x58692b,0x425d28]
 land(0,-5,35,38,178,earth,(x,z)=>{
   if(Math.abs(x)>lane(z))return 0xb37f25
   if(Math.abs(Math.abs(x)-.64)<.183)return 0x996331
   return pick([0xb48043,0xc09150,0xd0a15a,0xbb8c43])
 },1.42)
 for(let j=0;j<3;j++)land(0,-25-12*j,89,19,39,(x,z)=>-2.1+ease(.0,5,-z-15.5-12*j)*(4.94+j*1.51+sin(.31*x+j*4)+1.16*cos(.21*x+.22*z)),()=>[0x859647,0x558060,0x526c82][j])
 const wheat=[]
 for(let i=0;i<52000;i++){
  let x=(R()-.5)*21,z=8-24*R()
  if(Math.abs(x)<lane(z))continue
  let h=.929+R()*.248+.085*sin(3*x+z)+.06*cos(3*z)
  wheat.push({x,y:earth(x,z)-.04,z,h,w:.026+R()*.011})
 }
 grains(wheat,[0xd88521,0xe59f26,0xe7a431,0xffc141,0xe9b238,0xffcd50,0xf9be39],true)
 const stubble=[]
 for(let i=0;i<8200;i++){
  let x=(R()-.5)*4,z=R()*17-11
  if(Math.abs(Math.abs(x)-.64)<.185&&R()>.11)continue
  let edge=ease(1.27,1.88,Math.abs(x))
  stubble.push({x,y:-.012,z,h:R()*.077+.033+edge*R()*.46,w:.011})
 }
 grains(stubble,[0xc18c29,0xcaa055,0xbc832e,0xc2aa4d])
 for(let j=0;j<780;j++){
   let x=R()*3.32-1.66,z=R()*11-6
   let o=box(root,pick([0xc89541,0xeece7f,0xd4ab53]),x,.006,z,.011,.008,.06+.18*R());o.rotation.y=R()*3
   if(!(j%4))stone(x,.011,z,.045,.02,.029,pick([0xb99977,0x935e31,0x87663e]))
 }
 const tree=(x,z,r)=>{
   let y=earth(x,z)
   cyl(root,0x422c1d,x,y+r,z,.1*r,.18*r,r*2)
   bush(x,y+r*2,z,r,palette)
 }
 for(let i=0;i<29;i++)tree(R()*32-16,-13-R()*4,.47+R()*.84)
 for(let i=0;i<6;i++)tree(-6-R()*1.4,-9+R()*5,1.19+R()*.6)
 for(let s of [-1,1])for(let i=0;i<92;i++){
  let x=s*(1.41+R()*.49-.27*ease(57,90,i)),z=R()*9-4.8,y=.28+R()*.71
  rod(root,0x647326,[x,0,z],[x+.045,y,z],.006)
  let c=pick([0xff5421,0xbe200d,0xfff2cc,0xffce42])
  for(let j=0;j<5;j++)ball(root,c,x+.045+.038*cos(j*1.257),y,z+.038*sin(j*1.257),.039,.028,.036,8)
  ball(root,0x582417,x+.045,y+.02,z,.026,.019,.026,8)
 }
 fence(-3.16,7,.055,-1.67,10,earth)
 fence(3.24,-3,.09,-1.84,6,earth)
 const wood=S(0x593425,1),cream=S(0xf5daaa),tile=S(0x95331c)
 const tower=group(root,-1.42,.19,-10.71)
 cyl(tower,cream,0,1.78,0,.77,1.26,3.95,28)
 cyl(tower,tile,0,4.21,0,.077,1.15,1.21,28)
 ball(tower,wood,0,4.88,0,.119)
 for(let j=0;j<12;j++){
   let b=tau*j/12
   const p=group(tower,0,0,0);p.rotation.y=b
   box(p,wood,0,1.98,1.41,.069,.71,.081)
   box(p,cream,0,1.693,1.119,.19,.14,.676)
   if(j%3===0){
    box(p,wood,0,2.41,.984,.33,.52,.091)
    box(p,0xffbc49,0,2.41,1.032,.25,.421,.012)
    box(p,wood,0,2.41,1.043,.039,.46,.022)
   }
 }
 for(let y of [1.642,2.302])ring(tower,wood,0,y,0,1.416,.046,36).rotation.x=pi/2
 box(tower,wood,0,.669,1.193,.62,1.838,.171);for(let j=0;j<4;j++)box(tower,0x905230,.153*j-.23,.69,1.289,.128,1.69,.024);ball(tower,0xd0aa47,.2,.72,1.333,.05)
 const rotor=group(scene,-1.42,3.63,-9.09)
 ball(rotor,tile,0,0,.058,.227)
 for(let i=0;i<4;i++){
  const p=group(rotor);p.rotation.z=i*pi/2
  box(p,wood,0,1.371,0,.089,2.745,.089)
  box(p,cream,.258,1.83,0,.449,1.675,.048)
  for(let j=0;j<=6;j++)box(p,wood,.25,.987+j*.279,.043,.514,.028,.028)
  box(p,wood,.482,1.834,.035,.041,1.741,.021)
 }
 for(let j=0;j<4;j++){
  const p=group(root,3.45+R()*4,.74,-7.5+R()*3)
  p.rotation.y=R()
  let bale=S(0xdf9a2e,1,1.41)
  cyl(p,bale,0,.4,0,.584,.584,1.31,32).rotation.z=pi/2
  for(let x of [-.46,.46])ring(p,wood,x,.4,0,.588,.015).rotation.y=pi/2
 }
 for(let i=0;i<35;i++)bush(R()*23-11,1.23,-16-R()*1.6,1.07,palette)
 const dust=motes(1060,[0,1.83,-3],[9,4,15],.043,0xffe598)
 return t=>{rotor.rotation.z=.26-.27*t*data.wind;dust(t)}
}
