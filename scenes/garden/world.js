import {T,V,pi,tau,sin,cos} from './studio.js'
import {Reflector} from './vendor/Reflector.js'
export function build(a){
 const {group,scene,root,box,ball,cyl,ring,rod,mat,lit,mesh,grid,line,point,glow,rnd:R,surface:S,sky,noise,time,occlude,motes}=a
 sky(`float h=D.y;vec3 col=mix(vec3(1.5,1.28,.73),vec3(.31,.69,.97),smoothstep(.07,.56,h));
 for(int j=0;j<4;j++){float x=float(j);float peak=.253-.04*x+.264*(fbm(vec2(5.*D.x+x*24.,x*2.))-.44);
 col=mix(col,mix(vec3(.04,.16,.16),vec3(.77,.84,.66),clamp(.81-.185*x+1.7*(peak-h),0.,1.)),smoothstep(-.001,.001,peak-h));}
 gl_FragColor=vec4(col,1.);`)
 const sh=Reflector.ReflectorShader
 const water=new Reflector(new T.PlaneGeometry(54,54),{textureWidth:640,textureHeight:1024,multisample:0,clipBias:.00006,shader:{...sh,
 vertexShader:'varying vec3 W;'+sh.vertexShader.replace('vUv =','W=(modelMatrix*vec4(position,1.)).xyz;vUv ='),
 fragmentShader:`uniform float sec;uniform vec4 drake;uniform sampler2D rip; varying vec3 W;
 float n(vec2 p){return texture2D(rip,p/512.).r;}
 `+sh.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
 vec2 q=W.xz*vec2(5.,24.);
 float k=n(q+vec2(.72,1.5)*sec)+.46*n(2.1*q-sec)+.24*n(q*5.+sec)-.85;
 float w=sin(44.*length(W.xz-vec2(.72,.72))-4.*sec)*exp(-2.6*length(W.xz-vec2(.72,.72)));
 vec2 D=W.xz-drake.xy;
 float aft=-dot(D,drake.zw);
 float side=abs(dot(D,vec2(drake.w,-drake.z)));
 float dist=length(vec2(side,max(0.,-aft)*.62))-.125-.36*aft;
 float bow=cos(92.*dist-1.7*sec)*exp(-15.*abs(dist)-4.*max(0.,aft))*smoothstep(-.235,-.125,aft);
 w+=bow*.91;
 vec2 duv=vec2(n(q*.61-sec)-.5,k+.48*w)*vec2(.009,.014);
 vec3 refl=texture2D(tDiffuse,vUv.xy/vUv.w+duv).rgb;
 float f=pow(1.-abs(normalize(cameraPosition-W).y),3.);
 vec3 waterCol=mix(vec3(.006,.089,.097),vec3(.026,.345,.264),.3+.7*n(W.xz*2.+k*.065));
 waterCol=mix(waterCol,refl*vec3(.79,.93,.91),.36+.53*f)+smoothstep(.59,.78,k)*vec3(.94,1.2,1.18)+max(w,0.)*.18;
 `).replace('blendOverlay( base.rgb, color )','waterCol')}})
 water.material.uniforms.rip={value:noise};water.material.uniforms.sec=time
 scene.userData.wake=new T.Vector4(99,99,0,1)
 water.material.uniforms.drake={value:scene.userData.wake}
 water.rotation.x=-pi/2;scene.add(water)
 const moss=[0x61852e,0x91a331,0x385c22,0x9bac42],rockG=new T.IcosahedronGeometry(1,1)
 function rock(x,y,z,r,h,d,m){
   let o=mesh(root,rockG,S(m,0,1.7),x,y,z);o.scale.set(r,h,d);o.rotation.set(R()*.4,R()*3,R()*.39)
 }
 const pick=v=>v[Math.floor(R()*v.length)],st=[0x536360,0x5d5d4e,0x7b7867,0x434f4b]
 function slab(x,y,z,w,d){
  const p=new T.Shape()
  for(let i=0;i<=16;i++){
    const t=i*pi/8,r=1+.055*sin(3*t+x)+.045*cos(7*t-z)
    p[i?'lineTo':'moveTo'](cos(t)*w*r,sin(t)*d*r)
  }
  const o=mesh(root,new T.ExtrudeGeometry(p,{depth:y+.09,bevelSegments:3,bevelSize:.053,bevelThickness:.047}),S(0xa49679,0,1.67),x,-.137,z)
  o.rotation.x=-pi/2
 }
 slab(0,.245,0,.87,.54)
 for(let i=0;i<6;i++)slab(-.9-.31*i,.28+.045*i,-.94-.84*i,.58,.394)
 const leafG=new T.SphereGeometry(1,7,4)
 function leaf(p,m,x,y,z,w,h,d){
  const o=mesh(p,leafG,m,x,y,z);o.scale.set(w,h,d);return o
 }
 function bank(x,z,size=1){
  rock(x,-.19,z,1.04*size,.58*size,1.06*size,pick(st))
  for(let i=0;i<12;i++){
   let u=R()*tau,b=R()*.85*size,k=(.14+R()*.38)*size,X=x+b*cos(u),Z=z+b*sin(u)
   rock(X,.03,Z,k,k*.77,k,pick(st))
   if(R()<.8)rock(X,k*.48,Z,k*.94,k*.5,k,pick(moss))
  }
  for(let i=0;i<152;i++){
   let u=R()*tau,b=R()*size,k=(.12+R()*.32)*size
   let o=leaf(root,pick(moss),x+b*cos(u),.25*size,z+b*sin(u),.017,k*.76,.009)
   o.rotation.set(R()*1.4,u,R()*1.5)
  }
 }
 for(let s of [-1,1])for(let j=0;j<13;j++)bank(s*(2.69+.45*sin(j*1.7)),2-j*.85,.87+R()*.56)
 for(let i=0;i<14;i++)bank(-7+i,-6-R(),1.25)
 bank(-1.34,-.21,.69);bank(.98,-.64,.52)
 for(let i=0;i<21;i++){
  let x=R()*32-16
  rock(x,-1,-10-6*R(),3+R()*4,1.3+1.5*R(),3,0x336556)
 }
 function bush(x,y,z,r){
  for(let j=0;j<34;j++){
    let u=R()*tau,f=R()*r
    leaf(root,pick([0x395f2b,0x426929,0x224f33,0x497632,0x719637]),x+cos(u)*f,y+(r-f)*.91+R()*.29,z+sin(u)*f,r*.34,r*.27,r*.36)
  }
 }
 for(let i=0;i<40;i++)bush(R()*15-7,1+R()*.36,-8-R()*3,.89)
 const wood=S(0x4a2d21,1,1.25)
 const maple=[0xf6a522,0xb53b12,0xd33c0f,0xe16c17,0xaf260f]
 function tree(x,y,z,s,colors){
  const g=group(root,x,y,z);g.scale.setScalar(s)
  function branch(x,y,z,r,dir,l,n){
    const X=x+cos(dir)*l,Y=y+(.45+R())*l,Z=z+sin(dir)*l
    rod(g,wood,[x,y,z],[X,Y,Z],r,r*.64)
    if(n>0){for(let j=-1;j<=1;j++)branch(X,Y,Z,r*.66,dir+j*1.5+R()-.5,l*(.5+R()*.36),n-1)}
    else{
     for(let i=0;i<75;i++){
      const u=R()*tau,b=R()**.5*.47
      let o=leaf(g,pick(colors),X+cos(u)*b,Y+R()*.28-b*.47,Z+sin(u)*b,.105,.015,.059)
      o.rotation.set(R()-.5,R()*pi,R()-.5)
     }
    }
  }
  line(g,wood,[[0,0,0],[.1,.54,0],[-.086,1.26,-.1],[0,1.62,0]],.119)
  for(let i=0;i<4;i++)branch(0,1.44,0,.12,i*pi*.5+.19,.95,2)
 }
 tree(-1.89,.06,-1.84,.725,maple);tree(2.79,0,-2.69,1.12,moss);tree(1.5,.42,-6.7,.8,maple)
 // Vermilion footbridge
 const arch=x=>.53+.42*cos(x*.69)
 for(let j=-17;j<=17;j++){
  let x=j*.168
  box(root,wood,x,arch(x),-4.56,.171,.11,1.21).rotation.z=-.35*sin(.69*x)
  if(j%3===0)for(let z of [-4.03,-5.09]){
    box(root,0x9f2611,x,arch(x)+.324,z,.082,.74,.082)
    cyl(root,0x2a2521,x,arch(x)+.732,z,.064,.06,.094)
    ball(root,0xba8631,x,arch(x)+.803,z,.058)
  }
 }
 for(let z of [-4.03,-5.09])for(let h of [.34,.61,-.093])
 line(root,0xb83212,Array.from({length:16},(_,i)=>[i*.36-2.7,arch(i*.36-2.7)+h,z]),h<0?.072:.046)
 for(let x of [-1.74,1.74])box(root,wood,x,.48,-4.56,.28,1.15,1.24)
 // Lantern with a sloped stone roof
 function lantern(x,y,z){
  let p=group(root,x,y,z),m=S(0x857b63,0,1.9)
  for(let [h,r,b,l] of [[.1,.24,.32,.2],[.48,.11,.15,.64],[.81,.32,.19,.12],[.9,.3,.31,.07],[1.34,.1,.46,.19],[1.46,.075,.14,.09]])cyl(p,m,0,h,0,r,b,l,8)
  for(let x of [-1,1])for(let z of [-1,1])box(p,m,x*.145,1.09,z*.145,.061,.36,.061)
  for(let j of [-1,1]){box(p,0x60492f,0,1.103,.138,.028,.35,.014);box(p,0x60492f,.138,1.103,0,.014,.35,.028);box(p,0x60492f,0,1.1+.094*j,0,.3,.016,.3)}
  ball(p,m,0,1.563,0,.089,.125,.089)
  box(p,lit(0xffb42e,3),0,1.09,0,.25,.34,.25);glow(p,0xffb333,0,1.09,.19,1.32,.73)
 }
 lantern(-1.44,.29,-1.77);lantern(2.21,.41,-3.43)
 for(let s of [-1,1])for(let i=0;i<5;i++)bush(s*(1.63+R()),.35,-1-i, .41+.31*R())
 for(let i=0;i<96;i++){
   const x=(i%2?-1:1)*(1.03+R()*.45),z=R()*2-1.92,y=.37+R()*.32
   rod(root,0x497526,[x,.05,z],[x,y,z],.006)
   for(let j=0;j<5;j++)leaf(root,i%3?0xffdc7c:0xff7555,x+.031*cos(j*1.257),y,z+.031*sin(j*1.257),.04,.02,.032)
   leaf(root,0xff9c00,x,y+.018,z,.025,.02,.025)
 }
 for(let i=0;i<23;i++){
   let x=(i%2?-1:1)*(.74+R()*.71),z=R()*2.5+.32,r=.06+R()*.117
   const pad=group(root,x,.012+R()*.012,z)
   pad.rotation.y=i*2.382
   mesh(pad,new T.CylinderGeometry(r,r,.016,32,1,false,.2,5.94),S(pick([0x417931,0x69a046,0x618b28])))
   for(let j=0;j<11;j++){
     let a=.22+j*.584
     rod(pad,0x94aa4e,[0,.009,0],[.9*r*sin(a),.009,.9*r*cos(a)],.0017,.00025,4)
   }
   if(i%7===0)for(let j=0;j<12;j++)leaf(root,j%2?0xf38277:0xffc7b6,x+.046*cos(j*2.4),.057,z+.046*sin(j*2.4),.024,.063,.02).rotation.set(.64*sin(j*2.4),0,-.64*cos(j*2.4))
 }
 const fall=Array.from({length:64},()=>[leaf(scene,pick(maple),0,0,0,.042,.004,.021),R()*6-3,R()*4,R()*6-5])
 const dust=motes(600,[0,1.54,-1],[8,4,6],.049,0xffffa6)
 return t=>{dust(t);for(let [o,x,y,z] of fall){
    const h=(y+8-.43*t)%4;o.visible=!(Math.abs(x)<1.12&&Math.abs(z)<1.1)&&h>(Math.abs(x)<.88&&Math.abs(z)<.58?.255:0)
    o.position.set(x+.35*sin(t+y)+.2*cos(2.8*t+x),h,z+.3*sin(t+x))
    o.rotation.set(h*3,x+t*3,t+y)
 }}
}
