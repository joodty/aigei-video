import {T,pi,tau,sin,cos,sqrt,exp,pow,abs,max,min,V,clamp,mix,ease,setup} from './studio.js'
export function create(canvas,cfg){
 const {scene,cam,r,fx,loop,time,rnd,mat,lit,group,put,mesh,box,ball,cyl,ring,rod,line,grid,batch,point,lights,glow,shader,sky,target}=setup(canvas,cfg)
 const alt=cfg.variant==='alt'
 lights(0x88c4ff,0x9c6652,.93,0xffbd87,1.57,[14,25,-18],0)
 scene.fog=new T.FogExp2(0x637cac,.021)
 sky(`
 float f=fbm(D.xz*vec2(3.,9.)/(max(0.,D.y)+.08));
 vec3 c=mix(vec3(1.,.316,.186),vec3(.089,.184,.412),smoothstep(.015,.23,D.y));
 c=mix(c,vec3(.007,.016,.095),smoothstep(.2,.54,D.y));
 c+=smoothstep(.531,.72,f)*vec3(.4,.16,.19)*exp(-D.y*3.);
 vec2 q=D.xy*371.; c+=vec3(.97,.86,.58)*smoothstep(.983,1.,noise2(floor(q)+.5))*exp(-12.*length(fract(q)-.5));
 float m=length(D-normalize(vec3(-.129,.234,-1.)));
 c+=vec3(1.,.564,.244)*(.458*exp(-m*11.)+2.*(1.-smoothstep(.047,.048,m)));
 gl_FragColor=vec4(c,1.);`)
 const wood=0x592923,deep=0x271822,beam=0x853426,wall=0xeee2cf,slate=0x1e2d43,tile=0x344961,stone=0x828896,trim=0xc5b49b
 const lamps=lit(alt?0xffbc44:0xff3614,1.92),fire=lit(0xff9625,2.59),windows=[lit(0xffb64f,1.21),lit(0xff8e33,.95),lit(0xffd98b,.96)],gilt=0xed9d2c
 const bg=group(),lanterns=[]
 function lantern(p,x,y,z,s,detail=true){
   const l=group(p,x,y,z)
   l.scale.setScalar(s)
   ball(l,lamps,0,0,0,.287,.367,.287,16)
   for(let a of [-1,1]){
    cyl(l,wood,0,.345*a,0,.153,.153,.081,12)
    cyl(l,fire,0,.294*a,0,.186,.186,.036,12)
   }
   if(detail){
    for(let k=0;k<7;k++){
     let a=tau*k/7
     line(l,beam,[[.123*sin(a),.335,.123*cos(a)],[.29*sin(a),0,.29*cos(a)],[.123*sin(a),-.335,.123*cos(a)]],.011,8)
    }
    cyl(l,beam,0,-.586,0,.034,.084,.33,8)
    ball(l,fire,0,-.441,0,.068)
   }
   glow(l,0xff5d19,0,0,.1,2.39,1.33);return l
 }
 function roof(p,x,h,z,width,depth,rise){
   let g=group(p,x,h,z),w=width/2,l=depth/2
   // curved tiled flanks and raised corners
   for(let side of [-1,1]){
     let v=(u,k)=>[side*u*w,rise*(1-u)**1.7+.459*u*u*k**6,k*l]
     grid(g,slate,9,28,(u,k)=>v(u,2*k-1))
     for(let i=-1;i<1.001;i+=2/Math.ceil(depth/.21)){
       const path=[v(0,i),v(.31,i),v(.69,i),v(1,i)]
       line(g,tile,path,.043,8)
     }
     line(g,slate,[-1,-.78,-.33,0,.33,.78,1].map(k=>v(1,k)),.123,16)
     for(let k of [-1,1]){
       line(g,tile,[v(0,k),v(.51,k),v(1,k),[side*(w+.27),.749,l*k]],.106,14)
       line(g,deep,[v(0,k),v(.61,k),v(1,k)].map(([a,b,c])=>[a,b-.146,c]),.109,12)
     }
   }
   rod(g,slate,[0,rise,-l-.18],[0,rise,l+.18],.142)
 }
 function windowFrame(p,x,h,z,side,b){
   box(p,b,x,h,z,.055,1.46,1.31)
   for(let n=-3;n<=3;n++)box(p,deep,x+.061*side,h,z+n*.211,.085,1.57,n%3?.037:.098)
   for(let n of [-.744,-.486,.142,.522,.753])box(p,wood,x+.071*side,h+n,z,.11,.058,1.397)
 }
 for(let s of [-1,1]){
   for(let j=-6;j<=3;j++){
     if(j===0)continue
     let z=j*6.26,side=-s,x=(6.83+rnd()*.43)*s,floors=j===-3?1:rnd()>.72?3:2
     let p=group(bg,x,0,z),h=1+floors*2.53
     box(p,stone,0,.23,0,5.28,1.28,6.167)
     box(p,wall,0,(h+.8)*.5,0,4.89,h-.8,6.009)
     for(let f=0;f<floors;f++){
       const y=2.13+2.53*f
       box(p,wood,side*2.509,y-1.17,0,.336,.208,6.08)
       box(p,deep,side*2.565,y+1.06,0,.383,.159,6.23)
       for(let n=-2;n<=2;n++)box(p,wood,side*2.52,y,n*1.476,.176,2.49,.133)
       for(let n of [-1.5,-.5,.5,1.5]){
         if(rnd()>.17)windowFrame(p,side*2.46,y,n*1.476,side,rnd()<.16?deep:windows[Math.floor(rnd()*3)])
       }
       if(f===1){
         box(p,wood,side*2.86,y-1.23,0,.959,.166,6.22)
         for(let i=-10;i<=10;i++)box(p,beam,side*3.29,y-.812,i*.299,.073,.796,.074)
         box(p,wood,side*3.29,y-.455,0,.116,.104,6.157)
         box(p,gilt,side*3.29,y-.567,0,.082,.031,6.136)
       }
       for(let n of [-1,1]){
         let u=side*3.37
         box(p,wood,side*2.92,y+1.03,n*2.36,1.28,.108,.11)
         cyl(p,wood,u,y+.91,n*2.36,.028,.029,.45)
         lantern(p,u,y+.416,n*2.36,f?.82:1.04,abs(j)<4)
       }
     }
     for(let end of [-1,1]){
       box(p,wood,0,1.16,end*3.034,5.06,.22,.151)
       box(p,trim,0,h-.15,end*3.034,5.143,.23,.184)
       box(p,wall,0,h+.24,end*3,3.22,.673,.138)
     }
     roof(p,0,h,0,7.25,6.31,1.59)
     if(floors>1){
       const awning=group(p,side*2.98,3.48,0)
       box(awning,slate,0,0,0,1.27,.097,6.29).rotation.z=-.22*side
       for(let i=-12;i<=12;i++)rod(awning,tile,[-.59*side,.166,i*.25],[.64*side,-.104,i*.25],.047)
     }
     for(let i=-2;i<=2;i++)box(p,stone,2.71*side,.355,i*1.23,.393,.702,1.21)
     if(j%2){
       box(p,wood,side*3.14,.624,0,1.26,.125,3.01)
       for(let n of [-1,1])cyl(p,wood,3.69*side,.401,n*1.36,.092,.092,1.34)
     }
   }
 }
 // seven-storey pavilion on the far bank
 for(let j=0;j<5;j++){
  const x=j*3.47-6.96
  box(bg,stone,x,.19,-39,3.455,1.34,9.77)
  box(bg,trim,x,.914,-34.06,3.464,.153,.28)
  for(let i=-2;i<=2;i++)box(bg,wood,x+i*.66,1.246,-34.09,.087,.838,.085)
  box(bg,beam,x,1.653,-34.09,3.49,.14,.147)
 }
 for(let k=0;k<4;k++)for(let j=0;j<16;j++){
   const x=j*3.57-28.52
   ball(bg,k%2?0x294368:0x425585,x,-2,-44-k*6,5.4,4+3.22*k+2*sin(j*1.51+k),3,14)
 }
 const tower=group(bg,1.75,.99,-38)
 for(let i=0;i<7;i++){
   const y=2.06*i,w=3.66-i*.26
   cyl(tower,wood,0,y+.93,0,w*.71,w*.742,2.07,8)
   for(let j=0;j<8;j++){
     let p=group(tower,0,y,0);p.rotation.y=(j+.5)*pi/4
     box(p,windows[0],0,1.17,w*.681,w*.372,.799,.084)
     for(let k=-2;k<=2;k++)box(p,deep,k*w*.09,1.107,w*.698,.059,1.47,.067)
     box(p,beam,0,.447,w*.701,w*.58,.18,.19)
     let width=w*.94
     grid(p,slate,8,8,(u,v)=>[(u-.5)*.828*width*v,3.51-1.53*v*(2-v)+.48*v*v*(2*u-1)**4,v*width])
     rod(p,beam,[-.407*width,2.091,width],[.407*width,2.091,width],.103)
     ball(p,fire,.391*width,2.32,width,.105)
   }
 }
 cyl(tower,gilt,0,16.7,0,.014,.234,3.46)
 for(let i=0;i<6;i++)ball(tower,gilt,0,15.47+.384*i,0,.281-i*.023,.081,.281-i*.023)
 // masonry footbridge
 const bridge=group(bg)
 function arch(a){return [4.5*sin(a),.028+3.62*cos(a)]}
 for(let j=0;j<46;j++){
   let a=(j/46-.5)*pi,b=((j+1)/46-.5)*pi,[x,y]=arch((a+b)*.5),h=4.53-.048*x*x
   const tilt=Math.atan2(-3.62*sin(a),4.5*cos(a))
   box(bridge,j%2?stone:trim,x,y+.232,0,.316,.528,2.59,.023).rotation.z=tilt
   box(bridge,stone,x,(y+h+.27)/2,0,.327,h-y-.27,2.34)
 }
 for(let i=-15;i<=15;i++){
   let x=i*.328,y=4.56-.048*x*x
   box(bridge,trim,x,y,0,.362,.169,2.69).rotation.z=-.096*x
   for(let s of [-1,1]){
     if(i%3===0){
       box(bridge,stone,x,y+.54,s*1.204,.191,1.131,.209)
       ball(bridge,trim,x,y+1.15,s*1.204,.175)
     }
     for(let h of [.46,.946])box(bridge,stone,x,y+h,s*1.204,.361,.129,.155).rotation.z=-.096*x
   }
 }
 for(let s of [-1,1]){
    for(let j=-1;j<=1;j++){
      const x=s*(3.12+j*.834),y=4.32-.152*j
      rod(bridge,wood,[x,y+.24,1.39],[x,y-.378,1.39],.029)
      lantern(bridge,x,y-.79,1.39,.91)
    }
    for(let j=0;j<13;j++)box(bridge,stone,4.46*s,.158+.276*j,0,1.14,.27,2.562)
 }
 for(const z of [-23,-11,8,17]){
   line(bg,deep,[[-4,6.03,z],[0,4.97,z],[4,6.03,z]],.023)
   for(let i=-3;i<=3;i++)lantern(bg,i,4.712+.066*i*i,z,.648,false)
 }
 // trailing willow branches and foliage
 for(let j=0;j<9;j++){
   let z=-30+j*5.1,s=j%2===0?-1:1,p=group(bg,3.83*s,0,z)
   if(abs(z)<2.15)continue
   line(p,wood,[[0,.2,0],[0,2,0],[-.211*s,3.3,0],[-1.38*s,4.58,.32]],.104)
   for(let i=0;i<17;i++){
     const a=rnd()*tau,w=rnd()*.883,x=(-.671+w*cos(a))*s,k=w*sin(a),h=4.45+.4*rnd()
     ball(p,i%2?0x26654e:0x488252,x,h,k,.54,.429,.536,9)
     const length=.42+1.72*rnd()
     for(let l=0;l<8;l++)ball(p,l%3?0x428043:0x86a84f,x+.104*sin(l),h-length*l/8,k,.072,.213,.05,8).rotation.z=.37*sin(l)
   }
 }
 batch(bg)
 const boat=group(),hull=group(boat)
 for(let s of [-1,1]){
   const rail=(t,k)=>[s*(.89-.64*t**4)*(.73+.27*k),-.072+.591*k+.276*t**4,t*2.23]
   grid(hull,wood,32,3,(u,k)=>rail(2*u-1,k))
   for(let k of [.73,1])line(hull,k===1?gilt:deep,Array.from({length:11},(_,i)=>rail(i*.2-1,k)),.044)
   for(let y of [.509,.589])rod(hull,wood,[s*.858,y,-1],[s*.858,y,1],.069)
 }
 for(let i=-10;i<=10;i++)box(hull,i%2?beam:wood,0,.34+.249*(i/10)**4,i*.208,1.56-1.09*(i/10)**4,.08,.207)
 for(let s of [-1,1])box(hull,wood,0,.508,2.199*s,.57,.58,.094)
 const cover=group(hull,0,0,-.477)
 const canopy=(a,z)=>[.817*cos(a),.526+.972*sin(a),z]
 grid(cover,slate,24,2,(u,v)=>canopy(pi*u,2*v-.99))
 for(let j=-4;j<=4;j++)line(cover,j%4?tile:trim,Array.from({length:13},(_,i)=>canopy(pi*i/12,j*.247)),j%4?.018:.039)
 for(let z of [-.926,.926]){
   grid(cover,beam,18,1,(u,v)=>[.799*cos(pi*u),.51+.955*sin(pi*u)*v,z])
   box(cover,windows[2],0,.895,z,.789,.654,.039)
   for(let i=-3;i<=3;i++)box(cover,wood,i*.126,.903,z*1.034,.031,.681,.044)
   for(let y of [.59,.931,1.185])box(cover,wood,0,y,z*1.034,.804,.038,.048)
 }
 rod(hull,wood,[-.624,.52,1.49],[-.624,1.791,1.49],.036)
 rod(hull,wood,[-.83,1.78,1.49],[-.49,1.78,1.49],.044)
 const lamp=lantern(hull,-.76,1.414,1.49,.639)
 point(boat,0xff6119,-.61,1.24,1.77,2.16,4)
 const rower=group(boat,.095,.391,1.26)
 for(let s of [-1,1]){
   ball(rower,deep,s*.173,.119,0,.111,.117,.211)
   rod(rower,slate,[s*.173,.172,0],[s*.11,.663,0],.092,.114)
 }
 const coat=group(rower,0,.628,0)
 cyl(coat,0x243554,0,.21,0,.185,.314,.734,12)
 cyl(coat,deep,0,.109,0,.266,.269,.093)
 ball(coat,wood,0,.677,0,.183,.232,.194)
 cyl(coat,0xbb7934,0,.477,0,.124,.37,.31,24)
 for(let j=0;j<26;j++){
  let a=j*tau/26
  rod(coat,j%3?0x916038:0xe7a955,[.122*sin(a),.619,.122*cos(a)],[.378*sin(a),.246+.064*rnd(),.378*cos(a)],.022,.027,5)
 }
 const hat=group(coat,0,.815,0);hat.rotation.x=-.131
 cyl(hat,0xd2994f,0,0,0,.045,.467,.241,32)
 cyl(hat,0x78442a,0,-.116,0,.477,.465,.024)
 for(let j=0;j<22;j++)rod(hat,0xb77937,[0,.124,0],[.454*sin(j*tau/22),-.106,.454*cos(j*tau/22)],.009)
 const oar=group(boat,.729,.819,1.509)
 const sleeves=[0,1].map(()=>cyl(boat,slate,0,0,0,.081,.094,1,12))
 const palms=[0,1].map(()=>ball(boat,0xda9662,0,0,0,.072))

 rod(oar,trim,[-.72,0,0],[1.46,0,0],.038)
 ball(oar,wood,1.57,0,0,.497,.049,.135)
 const mirror=target(canvas.width*.74,canvas.height*.74),ref=cam.clone()
 const water=mesh(scene,new T.PlaneGeometry(40,86),shader(`
 uniform sampler2D reflection;uniform vec2 res;uniform vec2 vessel;uniform float yaw;
 void main(){
 vec2 v=gl_FragCoord.xy/res;v.x=1.-v.x;
 vec2 p=P.xz,q=p-vessel;
 q=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*q;
 float wake=exp(-pow((abs(q.x)-.23-.327*(q.y+2.2))*5.,2.))*smoothstep(-2.26,-1.1,q.y);
 float f=fbm(p*vec2(3.,16.)+vec2(time,time*1.6))-.5;
 vec2 blade=vec2(1.99,1.51-.74*cos(time*4.71));
 float ripple=sin(length(q-blade)*26.-time*9.)*exp(-length(q-blade)*1.8)*smoothstep(-.56,.7,sin(time*4.71));
 vec2 off=vec2(.013*(noise2(p*7.+time)-.5),.092*f+.022*wake*sin(18.*q.y)+.045*ripple);
 vec3 c=texture2D(reflection,v+off).rgb;
 c=c*vec3(.68,.69,.77)+vec3(.006,.023,.049)*(.63+f);
 c+=vec3(.067,.172,.207)*(wake+max(0.,ripple))*(.55+f);
 c*=.44+.56*smoothstep(.24,.999,abs(q.x)+pow(abs(q.y)*.4,5.));
 gl_FragColor=vec4(c,1.);}`,{reflection:{value:mirror.texture},res:{value:new T.Vector2(canvas.width,canvas.height)},vessel:{value:new T.Vector2()},yaw:{value:0}}))
 water.rotation.x=-pi/2
 const floaters=[]
 for(let i=0;i<39;i++){
   const p=group(scene),x=(i%2?1:-1)*(1.42+1.52*rnd()),z=12-rnd()*39
   if(abs(z)<2||x>0&&x<2.89)continue
   for(let k=0;k<7;k++){
     const a=tau*k/7
     ball(p,0xff6851,.126*sin(a),.083,.126*cos(a),.074,.125,.075,10)
   }
   ball(p,fire,0,.151,0,.097,.149,.097);glow(p,0xff8015,0,.19,0,.94,1.19)
   floaters.push({p,x,z})
 }
 const wish=[]
 for(let j=0;j<31;j++){
   const x=rnd()*11-5.5,y=5+rnd()*9,z=-16-17*rnd(),p=group()
   cyl(p,lamps,0,0,0,.206,.143,.43,8);ball(p,fire,0,-.166,0,.105);glow(p,0xff8425,0,-.097,.139,1.37,.81)
   wish.push({p,x,y,z})
 }
 cam.fov=53;cam.updateProjectionMatrix();ref.copy(cam);fx.bloom.value=.46
 return loop(t=>{
   const z=12.6-t*3.42,a=.27*t,x=.59*cos(.86*t)
   boat.position.set(x,.016+.027*sin(t*3.9),z);boat.rotation.set(.023*sin(t*3.1),.147*sin(.86*t),.036*sin(t*4.71))
   lamp.rotation.z=.14*sin(t*4.31)
   oar.rotation.y=.55*cos(t*4.71);oar.rotation.z=-.41-.265*sin(t*4.71)
   coat.rotation.z=-.144-.109*sin(t*4.71);coat.rotation.y=-.223*cos(t*4.71)
   oar.updateMatrix()
   for(let j=0;j<2;j++){
      const a=V(j?.297:-.062,1.362,1.31),b=V(j?-.205:-.67,0,0).applyMatrix4(oar.matrix)
      const o=sleeves[j];o.position.copy(a).lerp(b,.5);o.scale.y=a.distanceTo(b)
      palms[j].position.copy(b);o.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize())
   }
   for(let v of floaters)v.p.position.set(v.x+.079*sin(v.z+t),.047+.028*sin(3*t+v.x),v.z+t*.13)
   for(let v of wish)v.p.position.set(v.x+.38*sin(v.z+.61*t),v.y+.78*t-3.86,v.z)
   const under=ease(.6,5.53,t)*(1-ease(6.98,8.43,t))
   cam.position.set(x*.22+1.39*cos(.921*t),4.03-1.95*under,z+9.61)
   const look=V(x*.48,2.23-.596*under,z-.69)
   cam.lookAt(look)
   ref.position.copy(cam.position);ref.position.y*=-1;ref.up.set(0,-1,0);ref.lookAt(look.x,-look.y,look.z)
   water.visible=false;r.setRenderTarget(mirror);r.render(scene,ref);water.visible=true
   water.material.uniforms.vessel.value.set(x,z);water.material.uniforms.yaw.value=boat.rotation.y
 })
}
