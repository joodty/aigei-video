import {T,pi,tau,sin,cos} from './studio.js'
export function build(a){
 const {root,scene,group,box,ball,ring,line,rod,lit,mat,point,glow,sky,mesh,surface:S,motes,occlude,rnd:R}=a
 const cyl=(p,c,x,y,z,r,h,b=r)=>a.cyl(p,c,x,y,z,r,b,h,48)
 const oak=S(0xbe8757,1,.98),walnut=S(0x865235,1,1.26),cream=S(0xf4e3bf,0,.73),dark=0x243531,teal=S(0x285554,0,.65),gold=mat(0xb17734,47,0x996031)
 sky('gl_FragColor=vec4(2.8,3.4,4.2,1.);')
 for(let i=0;i<31;i++)for(let j=-1;j<3;j++){
  box(root,S([0xb58964,0xb07850,0xc38754,0xbe9269][Math.floor(R()*4)],1),j*2.13+(i%2)*.91-1.8,-.043,-2.1+i*.235,2.128,.086,.233,.002)
 }
 box(root,cream,.63,1.76,-2.17,4.8,3.52,.12)
 box(root,cream,3.01,1.76,.4,.1,3.52,5.2)
 box(root,cream,.71,3.53,.48,4.65,.09,5.3)
 for(let y of [.09,.203])box(root,oak,.66,y,-2.067,4.8,.104,.075)
 // Occluding window frames are actual shadow casters.
 for(let [y,h] of [[.32,.64],[3.21,.61]])box(root,cream,-1.6,y,.48,.14,h,5.5)
 for(let i=0;i<10;i++)box(root,cream,-1.575,1.76,-2.07+i*.555,.084,2.35,.041,.005)
 for(let i=0;i<5;i++)box(root,cream,-1.57,.64+i*.571,.093,.079,.038,4.47)
 box(root,oak,-1.47,.64,0,.32,.063,4.4,.009)
 for(let j=0;j<7;j++)box(root,oak,-1.45,2.41+j*.083,.2,.092,.012,4.54).rotation.z=-.3
 for(let i=0;i<100;i++){
   const o=ball(root,[0x77973c,0xbac659,0x548440][i%3],-2.33-R(),1.19+R()*2,-2.8+R()*2,.11,.08,.19,9)
   o.rotation.z=R()*1.85
 }
 // Rounded worktop and brass inlay
 box(root,oak,0,.76,0,1.88,.086,1.143,.023)
 box(root,walnut,0,.703,0,1.68,.064,.993,.016)
 box(root,gold,0,.727,0,1.714,.008,1.024,.003)
 for(let x of [-.758,.758])for(let z of [-.42,.42]){
  cyl(root,walnut,x,.358,z,.062,.692,.04);cyl(root,gold,x,.04,z,.043,.08)
  occlude(root,x,.001,z,.54,.43)
 }
 occlude(root,0,.001,0,3.87,2.45)
 // Teal display alcove and recessed lit oak shelves.
 box(root,teal,1.36,1.555,-2.065,2.26,3.11,.086,.012)
 for(let i=0;i<45;i++)box(root,teal,.236+.051*i,1.83,-2.012,.028,2.45,.035,.01)
 for(let x of [.23,1.362,2.487])box(root,walnut,x,1.478,-1.85,.043,2.956,.48,.005)
 for(let j=0;j<5;j++){
   let y=.647+.486*j
   box(root,oak,1.36,y,-1.832,2.29,.044,.47,.007)
   box(root,lit(0xffb852,2.75),1.36,y-.027,-1.663,2.202,.011,.042)
   if(j<4)for(let x of [.802,1.928])point(scene,0xffb263,x,y+.377,-1.84,.17,.68)
 }
 for(let j=0;j<4;j++){
   let x=.52+.561*j
   box(root,teal,x,.349,-1.835,.555,.591,.48,.011)
   ball(root,gold,x,.532,-1.582,.021)
 }
 const bookColors=[0xbf512d,0xd1ad6a,0x325065,0xe9d5ac,0x7e8865]
 function books(x,y,z,n){
   for(let i=0;i<n;i++){
    const h=.223+.116*R(),w=.034+.037*R(),c=bookColors[Math.floor(R()*5)]
    box(root,c,x+w*.5,y+h/2,z,w,h,.172,.004)
    for(let k of [.03,.051,h-.039])box(root,gold,x+w*.5,y+k,z+.088,w*.78,.006,.003)
    x+=w+.003
   }
 }
 books(.31,.669,-1.736,10);books(1.69,1.155,-1.74,11);books(.83,1.641,-1.72,7)
 for(let i=0;i<3;i++){
  box(root,i%2?cream:walnut,1.735+i*.02,.751+i*.137,-1.796,.56,.132,.302,.01)
  box(root,dark,1.735+i*.02,.751+i*.137,-1.638,.12,.021,.006)
 }
 function pot(x,y,z,h,c,leaves){
   const p=group(root,x,y,z);p.scale.setScalar(h)
   cyl(p,c,0,.485,0,.617,.97,.46);cyl(p,c,0,.923,0,.674,.153)
   cyl(p,0x382218,0,1.003,0,.586,.01)
   ring(p,gold,0,.21,0,.5,.019).rotation.x=pi/2
   occlude(root,x,y+.001,z,h*2.8,h*2.8)
   if(!leaves)return
   for(let i=0;i<17;i++){
    const t=i*2.39,f=.29+R()*1.04,k=1.53+2.17*R()-f*.45,X=cos(t)*f,Z=sin(t)*f
    const col=[0x49633b,0x476f58,0x779350,0x345946][i%4]
    line(p,col,[[0,1,0],[.33*X,k*.54+.45,.33*Z],[X,k,Z]],.017,9)
    let o=ball(p,col,X,k,Z,.27,.57,.049,14);o.rotation.order='YXZ';o.rotation.set(.86+R()*.72,t,.26)
    rod(p,0x849951,[X-.32*cos(t),k-.16,Z-.32*sin(t)],[X+.29*cos(t),k+.158,Z+.29*sin(t)],.009)
   }
 }
 pot(-1.215,0,-1.48,.32,0xb9633f,true)
 pot(2.17,1.641,-1.807,.164,cream,true)
 pot(-.523,.803,-.315,.12,cream,true)
 pot(.48,1.641,-1.77,.208,0xc76b3c,true)
 for(let i=0;i<2;i++){
   const x=.66+i*.19,r=i?.106:.091,h=1.155
   ball(root,i?cream:0xbc512b,x,h+r,-1.758,r)
   cyl(root,i?cream:0xbc512b,x,h+r*2,-1.758,.038,r*1.35,.054)
 }
 function print(x,y,z,w){
  const p=group(root,x,y,z);p.scale.setScalar(w)
  box(p,walnut,0,0,0,1,1.285,.061,.016)
  box(p,0xfff0cd,0,0,.031,.948,1.23,.009)
  ball(p,0xe67748,.07,.109,.042,.321,.321,.004)
  for(let j=0;j<4;j++){
   const col=[0xe9b063,0xad5835,0x397071,0x1f4348][j]
   a.grid(p,col,38,1,(u,v)=>[(u-.5)*.775,-.51+v*(.48-.116*j+.052*sin(6*u+2.14*j)),.051+.005*j])
  }
 }
 print(-.602,1.656,-2.051,1.0)
 print(1.73,1.858,-1.957,.354)
 // Suspended brass lamp and porcelain shade
 line(root,dark,[[-.82,3.5,-.88],[-.82,2.64,-.88],[-.82,2.103,-.88]],.008)
 cyl(root,gold,-.82,2.181,-.88,.056,.165)
 cyl(root,teal,-.82,2.04,-.88,.082,.178,.263)
 cyl(root,gold,-.82,1.943,-.88,.264,.017)
 ball(root,lit(0xffdb95,3.2),-.82,1.93,-.88,.221,.057,.221)
 glow(root,0xffb663,-.82,1.84,-.88,.77,.29)
 // Stacked blank journals and pencil
 for(let j=0;j<2;j++){
  const p=group(root,.516,.827+j*.043,-.255)
  p.rotation.y=.14+j*.2
  box(p,cream,0,0,0,.271,.031,.32,.004)
  for(let s of [-1,1])box(p,j?0xc97b41:0x384e51,0,s*.018,0,.279,.006,.327,.002)
  box(p,j?0xc97b41:0x384e51,-.138,0,0,.009,.038,.327)
 }
 rod(root,gold,[.434,.896,-.325],[.572,.896,-.167],.009)
 point(scene,0xffedd4,-.61,1.86,.773,1.66,2.65)
 return motes(550,[0,1.55,-.31],[3.18,2,3.25],.015,0xffdf9a)
}
