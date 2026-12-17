import {T,pi,tau,sin,cos,sqrt,exp,pow,abs,max,min,V,clamp,mix,ease,setup} from './studio.js'
export function create(canvas,cfg){
 const {scene,cam,r,fx,loop,time,rnd,mat,lit,group,put,mesh,box,ball,cyl,ring,rod,line,grid,batch,point,lights,glow,shader,sky,target}=setup(canvas,cfg)
 const alt=cfg.variant==='alt'
 lights(0x839ed2,0x4164b6,.82,0xffebcf,3.3,[-32,21,-5],22)
 sky(`
 vec2 p=vec2(atan(D.x,-D.z),asin(D.y));
 float neb=fbm(p*vec2(7.,22.)+fbm(p*14.)*2.);
 float cloud=pow(max(0.,neb-.28),3.)*exp(-abs(D.x+.48*D.y+.18)*3.);
 vec3 c=vec3(.001,.002,.009)+cloud*vec3(.15,.24,.7);
 for(int i=0;i<3;i++){
 vec2 q=p*(110.+float(i)*130.);
 float f=noise2(floor(q)+.5);
 c+=smoothstep(.967,1.,f)*exp(-length(fract(q)-.5)*17.)*vec3(1.3,1.55,2.);}
 gl_FragColor=vec4(c,1.);`)
 const planet=group(scene,-39,-159,-151)
 const world=mesh(planet,new T.SphereGeometry(163,144,92),shader(`
 void main(){
 vec3 d=normalize(N),v=normalize(cameraPosition-P);
 float f=clamp(dot(d,v),0.,1.),a=pow(1.-f,1.85);
 vec2 p=vec2(atan(d.x,d.z),asin(d.y))*18.;
 float n=fbm(p*1.5+fbm(p*3.)*3.);
 vec2 uv=p+vec2(fbm(p*3.),fbm(p+12.))*1.3;
 float cloud=fbm(uv*vec2(6.,11.)+n*3.)*.58+fbm(uv*42.)*.16+n*.26;
 float land=smoothstep(.51,.56,fbm(p*1.4+3.)+.13*n);
 vec3 c=mix(vec3(.007,.06,.20),vec3(.085,.176,.21)*(.48+n),land);
 c=mix(c,vec3(.84,.9,1.),smoothstep(.493,.714,cloud));
 float L=smoothstep(-.27,.48,dot(d,normalize(vec3(-.91,.31,-.28))));
 c*=L*L;
 c+=pow(noise2(p*166.),14.)*land*(1.-L)*smoothstep(.54,.67,n)*vec3(.95,.49,.1);
 c=mix(c,vec3(.018,.31,1.),a*.9);
 c+=pow(1.-f,12.)*vec3(.44,1.02,1.57)+vec3(.001,.005,.022);
 gl_FragColor=vec4(c,1.);}`))
 const halo=mesh(planet,new T.SphereGeometry(166,144,92),shader(`void main(){float d=abs(dot(normalize(N),normalize(cameraPosition-P)));
 gl_FragColor=vec4(vec3(.06,.44,1.25),pow(max(0.,1.-abs(d-.183)*7.),3.)*.78);}`,{transparent:true,side:T.FrontSide,depthWrite:false,blending:T.AdditiveBlending}))
 halo.visible=false
 const silver=mat(0xadb7c6,52,0x8195b5),ceramic=mat(0xf0f1ec,45,0x6e7890),dark=mat(0x192539,64,0x263851),black=0x0b1221,metal=0x526273,accent=alt?0x1fbabc:0xf39b23,blue=lit(0x69dcff,3),warm=lit(0xffb550,2.7),white=lit(0xe2faff,3)
 const station=group();station.rotation.set(.21,-.47,-.28)
 const wheel=group(station),core=group(station)
 for(let i=0;i<48;i++){
  const u=i*tau/48,p=group(wheel);p.rotation.z=u
  const heavy=i%6===0,wide=heavy?1.45:1.04
  box(p,dark,0,8,0,1.04,wide,1.62)
  for(let s of [-1,1]){
    box(p,i%9===0?accent:i%3===0?silver:ceramic,0,8.05,.86*s,.947,wide,.19,.035)
    box(p,dark,0,7.97,.965*s,.946,.21,.023)
    for(let j=-3;j<=3;j++)box(p,rnd()>.34?blue:metal,j*.12,7.974,.982*s,.073,.083,.026)
    box(p,metal,.16,8.33,.98*s,.455,.164,.031)
    box(p,accent,-.309,8.32,.979*s,.12,.26,.035)
    box(p,dark,.029,7.66,.98*s,.752,.051,.036)
    box(p,heavy?accent:silver,0,8+wide*.5,s*.51,1.03,.132,.45)
    if(i%3===0)box(p,warm,0,8.18,.99*s,.23,.046,.058)
  }
  if(i%6===0){
   box(p,metal,0,4.29,0,.53,6.58,.52)
   box(p,ceramic,0,4.52,.21,.366,4.41,.25)
   for(let s of [-1,1]){
    rod(p,silver,[s*.35,1.26,0],[s*.93,7.33,0],.077)
    rod(p,dark,[s*.42,1.32,1.22],[s*.47,7.3,.29],.052)
    for(let j=0;j<7;j++)rod(p,metal,[0,1.34+j*.84,.055],[s*(.45+j*.075),2.06+j*.84,.05],.034)
   }
   box(p,accent,0,6.23,.374,.465,.53,.122)
   box(p,blue,0,3.66,.361,.078,2.37,.058)
   cyl(p,ceramic,0,8.96,0,.63,.65,.61,12)
   cyl(p,dark,0,9.31,0,.49,.51,.16,12)
   rod(p,silver,[0,9.31,0],[0,10.23,0],.028)
   ball(p,warm,0,10.23,0,.064)
   glow(p,0xff7140,0,10.23,.09,.88,1.3)
  }
 }
 for(let s of [-1,1])for(let a of [7.4,8.61])ring(wheel,silver,0,0,s*.62,a,.052,128)
 batch(wheel)
 function drum(p,m,z,r,l,n=32){let o=cyl(p,m,0,0,z,r,r,l,n);o.rotation.x=pi/2;return o}
 drum(core,metal,-1.1,1.14,9.43)
 for(let i=-6;i<4;i++){
   drum(core,i%4===0?accent:i%2?ceramic:silver,i+.09,1.365,.81,16)
   ring(core,dark,0,0,i+.32,1.368,.055)
   for(let j=0;j<16;j++){
     let p=group(core);p.rotation.z=tau*(j+.5)/16
     box(p,dark,0,1.368,i,.313,.053,.268)
     if(j%3===1)box(p,blue,0,1.41,i,.19,.043,.05)
   }
 }
 drum(core,black,3.61,1.32,.24)
 for(let [a,c] of [[1.264,silver],[1.1,blue],[.97,metal],[.74,dark],[.58,warm]])ring(core,c,0,0,3.743,a,.057)
 for(const s of [-1,1]){
  rod(core,silver,[0,0,-5.21],[s*16.85,0,-5.21],.138)
  for(let j=0;j<4;j++)for(let l of [-1,1]){
    let p=group(core,s*(4.51+3.42*j),l*2.6,-5.21);p.rotation.x=-.38;p.rotation.y=.18
    box(p,metal,0,0,0,3.23,4.8,.128)
    box(p,mat(0x112455,62,0x8b95f1),0,0,.072,3.12,4.67,.041)
    for(let k=-4;k<=4;k++)box(p,0x5578a5,k*.32,0,.096,.012,4.61,.013)
    for(let k=-8;k<=8;k++)box(p,k%4?0x3e619a:accent,0,k*.258,.103,3.12,.017,.011)
  }
 }
 batch(core)
 // twin ion courier, bow along local -Z
 const ship=group(),hull=group(ship),jets=[]
 const profile=[[-2.72,.08,.08],[-2.35,.34,.17],[-1.19,.596,.395],[.19,.789,.558],[1.234,.673,.51],[1.88,.52,.33]]
 grid(hull,ceramic,12,5,(u,v)=>{const [z,w,h]=profile[Math.round(v*5)];return [w*sin(u*tau),h*cos(u*tau),z]})
 ball(hull,mat(0x112743,82,0xb6eaff),0,.353,-.686,.456,.396,.989)
 for(let s of [-1,1]){
   line(hull,accent,[[.18*s,.141,-2.35],[.56*s,.125,-1.12],[.79*s,.144,.29],[.61*s,.196,1.57]],.059)
   const wing=group(hull);wing.scale.x=s
   grid(wing,silver,3,1,(u,v)=>[[[.36,.02,-1.41],[1.024,.012,-.48],[1.91,.03,.63],[2.23,.21,1.22]],[[.34,.01,1.52],[1,.025,1.27],[1.88,.056,1.39],[2.24,.23,1.45]]][v][Math.round(u*3)])
   rod(wing,accent,[.69,.045,-.88],[2.21,.24,1.32],.055)
   let pod=group(wing,1.11,0,.57);drum(pod,ceramic,0,.338,2.16,12)
   for(let z of [-.91,.42,.68,.91,1.12])drum(pod,z===.68?accent:dark,z,.356,.11,12)
   box(wing,dark,1.21,.453,.925,.14,1.46,.77,.06).rotation.x=.51
   box(wing,accent,1.21,1.05,1.24,.15,.18,.731).rotation.x=.51
   drum(pod,blue,1.206,.26,.085)
   const jet=group(pod,0,0,1.26)
   const flame=cyl(jet,blue,0,0,.59,0,.188,1.18);flame.rotation.x=pi/2
   glow(jet,0x198aff,0,0,.37,2.19,2.4);glow(jet,0x39cfff,0,0,.68,2.05,1.85,.075);jets.push(jet)
   glow(wing,0xff7335,2.23,.26,1.43,.57,2.1)
 }
 drum(hull,metal,1.782,.512,.42);drum(hull,dark,2,.48,.044);ring(hull,blue,0,0,2.04,.348,.044)
 for(let i=-2;i<=2;i++)box(hull,metal,0,.53,.57+i*.166,.657,.063,.072)
 const sun=group(scene,-7,14,-36);glow(sun,0xffb674,0,0,0,25,2.81);glow(sun,0xffdaa9,0,0,0,28,3,.013)
 ball(sun,lit(0xffefda,8),0,0,0,.746);fx.bloom.value=.47
 return loop(t=>{
   wheel.rotation.z=.106*t+.16
   planet.rotation.z=.016*t
   const u=ease(0,5,t),m=ease(4.28,8,t),eng=ease(1.38,1.86,t)
   ship.position.set(-1.18+2.27*sin(.68*t),-3.98+.975*t+8.58*m,19-.84*t-5.2*u-3.55*m)
   ship.rotation.set(.31+.49*ease(3,6,t)-.46*ease(6,8,t),.10-.39*cos(.72*t),.38*sin(t*1.4)-.92*m)
   for(let j of jets)j.scale.z=.08+eng*(.87+.11*sin(51*t))+.76*ease(4.2,5,t)
   const d=ease(0,4.2,t)
   cam.position.set(ship.position.x+3.4*(1-d)-2.7*d+8*m,ship.position.y+3.16+1.98*d-6.8*m,ship.position.z+12.44+6.6*d+20.4*m)
   cam.lookAt(ship.position.x*(1-m),ship.position.y+1.03+1.02*d-11.89*m,ship.position.z-1.05-3*d)
   cam.rotateZ(.106*sin(.89*t)-.081)
 })
}
