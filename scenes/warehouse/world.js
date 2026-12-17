import {T,pi,tau,sin,cos} from './studio.js'
import {Reflector} from './vendor/Reflector.js'
export function build(a){
 const {group,root,scene,rod,line,cyl,ring,mesh,ball,box,sky,glow,point,lit,mat,surface:S,rnd:R,noise,motes,occlude}=a
 const steel=S(0x314555,0,.77),jet=mat(0x121c26,39,0x3b454c),blue=S(0x166077),zinc=S(0x80929b),brass=S(0xe79018,0,1.54),red=S(0xb84016),led=lit(0xe1faff,3.9),amber=lit(0xff8621,3.7)
 const slab=S(0x667179,0,1.76,0x5b5351)
 sky('gl_FragColor=vec4(1.65,2.26,2.55,1.);')
 box(root,slab,0,-.16,-2,17,.32,32)
 for(let x=-7.5;x<8;x+=3)box(root,jet,x,.001,0,.009,.002,32)
 for(let z=-12;z<=12;z+=3)box(root,jet,0,.001,z,16,.002,.009)
 for(let s of [-1,1]){
  box(root,brass,s*2.09,.003,0,.108,.005,30)
  box(root,0xe7dfc6,s*2.202,.003,0,.027,.005,30)
  for(let i=-16;i<16;i++){
   box(root,0xe1dec3,s*1.88,.003,i*.91,.096,.004,.33)
   box(root,jet,s*2.39,.003,i*.91,.28,.006,.76)
   for(let j=0;j<11;j++)box(root,steel,s*2.39,.008,i*.91-.35+j*.069,.261,.01,.033)
  }
  for(let i=-6;i<=4;i++){
    let z=2.1*i
    box(root,steel,s*7.61,2.02,z,.16,4.04,2.1)
    box(root,blue,s*7.48,.78,z,.14,1.56,2.1)
    for(let j=0;j<10;j++)box(root,steel,s*7.494,2.75,z+j*.21-1,.12,2.4,.03)
    for(let j=0;j<3;j++)box(root,steel,s*7.52,4.12+1.45*j,z,.165,.102,2.1)
    for(let j=0;j<3;j++)box(root,steel,s*7.5,5.55,z+j*.69-1,.08,3.1,.084)
    for(let y of [7.12,7.48,7.88])rod(root,y>7.8?red:zinc,[s*6.98,y,z-1.05],[s*6.98,y,z+1.05],.109)
    box(root,zinc,s*7.54,7.89,z,.12,1.85,2.11)
  }
 }
 // Traffic markings
 for(let s of [-1,1])for(let i=0;i<18;i++)box(root,brass,s*1.89,.006,-10.49+i*.189,.235,.009,.083).rotation.y=.69*s
 for(let s of [-1,1])for(let j=0;j<3;j++)box(root,0xe2cc9d,.284*s,.003,-5.43+j*.594,.73,.005,.118).rotation.y=-.574*s
 for(let s of [-1,1])for(let z of [-6.93,-4.29,1.31,3.89])box(root,brass,s*3.797,.003,z,3.15,.006,.104)
 // Slightly broken reflections on sealed concrete
 const shader=Reflector.ReflectorShader
 const finish=new Reflector(new T.PlaneGeometry(16,28),{textureWidth:416,textureHeight:720,clipBias:.0001,multisample:0,shader:{...shader,vertexShader:'varying vec3 W;'+shader.vertexShader.replace('vUv =','W=(modelMatrix*vec4(position,1.)).xyz;vUv ='),fragmentShader:`uniform sampler2D grain;varying vec3 W;`+shader.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
 vec2 p=W.xz; vec2 off=vec2(texture2D(grain,p*.062).r,texture2D(grain,p*.14).r)-.5;
 vec3 col=vec3(0.);
 for(int j=0;j<19;j++){
 float a=float(j)*2.4;
 col+=min(vec3(2.),texture2D(tDiffuse,vUv.xy/vUv.w+off*vec2(.005,.027)+vec2(.0019*cos(a),.006*sin(a))*sqrt(float(j))).rgb);
 }
 float f=1.-abs(normalize(cameraPosition-W).y);
 `).replace('blendOverlay( base.rgb, color ), 1.0','col/19.,(.045+.225*pow(f,3.))*smoothstep(-9.,-3.6,p.y)*(1.-smoothstep(4.7,6.6,abs(p.x)))')}})
 finish.rotation.x=-pi/2;finish.position.y=.006
 finish.material.uniforms.grain={value:noise};finish.material.transparent=true;finish.material.depthWrite=false;finish.renderOrder=-2
 scene.add(finish)
 box(root,steel,0,8.92,-1,16,.22,28)
 for(let i=-6;i<7;i++)box(root,zinc,i*1.25,8.76,-1,.091,.15,28)
 for(let z=-12.5;z<10;z+=4.2){
   for(let s of [-1,1]){
     const x=6.79*s
     for(let dz of [-.161,.161])box(root,steel,x,4.39,z+dz,.47,8.78,.054)
     box(root,steel,x,4.39,z,.083,8.78,.34)
     box(root,brass,x,.591,z,.58,1.182,.481,.05)
     for(let y of [.36,.66,1])box(root,jet,x,y,z,.591,.132,.49)
     if(s===1)for(let y of [7.66,8.49])box(root,jet,0,y,z,15,.15,.23)
     for(let i=0;i<7;i++)rod(root,steel,[i*s,7.7,z],[(i+.5)*s,8.46,z],.066)
     const X=2.62*s
     rod(root,jet,[X,8.41,z],[X,6.76,z],.025)
     cyl(root,jet,X,6.82,z,.16,.436,.288)
     cyl(root,led,X,6.662,z,.41,.41,.032)
     glow(root,0xa6e7ff,X,6.599,z,2.65,.54)
   }
   box(root,jet,0,7.5,z,2.29,.092,.35)
   box(root,led,0,7.44,z,2.13,.037,.29)
 }
 // Rear loading bay. Roll-up panels, side buffers and protective rails
 box(root,steel,0,4.4,-13.12,15.6,8.8,.22)
 for(let j=-1;j<=1;j++){
  let x=j*4.98
  box(root,jet,x,2.49,-12.96,4.75,4.99,.14)
  for(let k=0;k<24;k++){
   box(root,k===1?brass:S(j===0?0x465967:0x334351),x,k*.182+.094,-12.726,4.17,.163,.12,.008)
  }
  for(let s of [-1,1]){
   box(root,jet,x+2.14*s,2.24,-12.656,.123,4.48,.24)
   box(root,brass,x+2.146*s,1.13,-12.5,.109,2.18,.09)
   box(root,amber,x+2.14*s,3.82,-12.48,.084,.42,.087)
   cyl(root,brass,x+2.01*s,.518,-11.72,.134,.134,1.036)
   for(let h of [.513,.787])cyl(root,jet,x+2.01*s,h,-11.72,.139,.139,.116)
  }
  for(let i=-1;i<2;i++){
   box(root,jet,x+i*1.12,2.31,-12.64,1.018,.486,.106,.05)
   box(root,lit(0x83c5de,1.31),x+i*1.12,2.31,-12.563,.912,.392,.056,.036)
  }
  box(root,jet,x,4.62,-12.55,4.74,.52,.34)
  box(root,led,x,4.67,-12.337,2.04,.111,.107)
  glow(root,0x74d7ff,x,4.67,-12.118,3.12,.64,.53)
  for(let i=-3;i<=3;i++){
   box(root,zinc,x+i*.705,6.648,-12.92,.641,2.02,.15)
   for(let y of [6.22,7.1])box(root,lit(0x9ad8f7,1.43),x+i*.705,y,-12.811,.622,.81,.079)
  }
 }
 // Overhead travelling crane with cable drum and hook
 const crane=group(root,0,5.61,-5.83)
 for(let z of [-.48,.48]){
  box(crane,brass,0,0,z,14.64,.582,.34,.037)
  for(let x=-6;x<=6;x+=1.02)box(crane,brass,x,0,z+.173,.05,.62,.062)
  for(let h of [-.316,.316])box(crane,jet,0,h,z,14.7,.055,.423)
 }
 for(let x=-6;x<=6;x++)box(crane,jet,x,.711,.535,.037,.85,.038)
 for(let h of [.696,1.099])box(crane,brass,0,h,.535,13.86,.042,.047)
 box(crane,brass,2.068,-.395,0,1.36,.283,1.386)
 for(let i=-3;i<=3;i++)box(crane,jet,2.068+i*.174,-.399,.697,.093,.267,.012).rotation.z=-.49
 for(let s of [-1,1])rod(crane,jet,[2.068+s*.234,-.51,0],[2.068+s*.103,-1.393,0],.024)
 box(crane,brass,2.068,-1.442,0,.319,.291,.198,.04)
 line(crane,jet,[[2.068,-1.56,0],[2.068,-1.676,0],[1.986,-1.844,0],[2.13,-1.912,0],[2.217,-1.776,0]],.042)
 // Cargo racks
 function packageBox(p,x,y,z,w,h,d,c){
  box(p,c,x,y+h/2,z,w,h,d,.021)
  for(let s of [-1,1])box(p,0x303b3d,x+s*w*.326,y+h/2,z,.038,h+.013,d+.016)
  box(p,0xebe0ba,x,y+h*.63,z+d*.505,.225,.134,.01)
  for(let i=-4;i<=4;i++)box(p,jet,x+i*.019,y+h*.628,z+d*.505+.009,.003+(i%3+1)*.002,.071,.006)
 }
 for(let s of [-1,1]){
   for(let i=0;i<5;i++){
    const p=group(root,4.55*s,0,-9.1+i*3.12)
    if(i===3&&s<0)continue
    p.rotation.y=-s*pi/2
    for(let x of [-1.49,1.49])for(let z of [-.67,.67]){
      box(p,blue,x,2.152,z,.113,4.29,.12)
      box(p,brass,x,.23,z,.206,.46,.226,.024)
      for(let j=0;j<4;j++)rod(p,steel,[x,j,z],[x,j+1,-z],.026)
    }
    for(let j=0;j<3;j++){
     let y=j*1.353+.22
     box(p,zinc,0,y-.083,0,3.09,.155,1.34)
     for(let z of [-.677,.677])box(p,red,0,y-.093,z,3.017,.176,.091)
     for(let x of [-.71,.71])if(R()<.86){
       for(let k=-2;k<=2;k++)box(p,0x967447,x+k*.253,y+.068,0,.182,.123,1.24)
       let c=[0xa37c52,0x90755a,0x446679,0x9c5623][Math.floor(R()*4)]
       packageBox(p,x,y+.13,0,1.21,.54+R()*.49,1.09,c)
     }
    }
    occlude(root,s*4.55,.013,p.position.z,4.71,5.93)
   }
 }
 for(let x of [-6.35,6.35])box(root,brass,x,5.18,0,.3,.26,26)
 // Work cell at left
 box(root,blue,-6.25,.575,-.28,1.04,1.15,2.86,.04)
 box(root,zinc,-6.24,1.21,-.28,1.27,.12,3.07)
 box(root,steel,-6.656,1.919,-.28,.19,1.34,3.03)
 for(let i=0;i<11;i++)box(root,i%2?red:zinc,-6.49,1.9,-1.51+.26*i,.12,.59+R()*.4,.12,.025)
 box(root,led,-6.28,2.62,-.28,.63,.06,3)
 for(let s of [-1,1]){
   for(let z of [-8.35,-3.81,2.19]){
    let x=s*3.11
    cyl(root,jet,x,.07,z,.21,.21,.14)
    cyl(root,brass,x,.67,z,.107,.107,1.26)
    for(let y of [.49,.91])cyl(root,jet,x,y,z,.108,.108,.189)
    cyl(root,amber,x,1.31,z,.093,.099,.078)
    glow(root,0xff9523,x,1.35,z,.94,.64)
   }
   point(scene,0x87d9ff,s*2.55,4.21,-1,11.8,8.4)
   point(scene,0xff8519,s*3.31,2.71,-7.11,5.16,5.02)
 }
 point(scene,0xcde8ff,0,4.03,3.09,16.7,7.9)
 return motes(2340,[0,3,-2],[11,7,13],.049,0xffeaaf)
}
