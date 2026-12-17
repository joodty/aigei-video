import {Reflector} from './vendor/Reflector.js'
import {T,V,pi,tau,sin,cos,clamp,ease,mix} from './studio.js'
import {tools} from './land.js'
export function build(a){
 const {scene,group,root,box,ball,cyl,ring,rod,grid,mesh,line,lit,mat,point,glow,occlude,surface:S,motes,shader,time,noise,rnd:R,data}=a
 const {air,land,stone,bush,grains,pick,fence}=tools(a)

 air(.06,[.46,.398,-1],.287)
 const lineZ=(x,z)=>z+1.07+.115*sin(x*1.28)
 const ground=(x,z)=>Math.min(0,lineZ(x,z))*.139+ease(1.68,6.44,Math.abs(x))*.4*ease(-1,2,z)
 land(0,2,44,18,190,ground,(x,z)=>new T.Color(0xc69969).lerp(new T.Color(0xffde9c),ease(-1.96,-.67,lineZ(x,z)-1.07+R()*.097)),.92)
 // Displaced surface, translucent-looking shoals and breaking wave front.
 const base=Reflector.ReflectorShader
 const wave=`
 uniform float sec; uniform float wind; varying vec3 W;
 float crest(vec2 p){
  float shore=smoothstep(-4.2,-1.5,p.y);
  float phase=sin(p.x*1.36+p.y*.65+sec*.31)*.51+sin(p.x*.628-p.y*.93)*.375;
  float cm=sin(1.81*sec-p.y*2.4+phase*(1.+2.3*(1.-shore)));
  return wind*(.057*cm+.026*sin(3.4*sec-p.y*4.7+.68*p.x+phase*1.45)+.014*cos(p.x*2.1+sec+p.y))*(1.+shore*.44);
 }`
 const sea=new Reflector(new T.PlaneGeometry(1,1,255,272),{textureWidth:570,textureHeight:960,multisample:0,clipBias:.0001,shader:{...base,
 vertexShader:wave+`
 uniform mat4 textureMatrix; varying vec4 vUv;
 void main(){
   vec3 p=position;
   p.y=255.*pow(p.y+.5,3.)-1.;
   p.x*=25.+p.y*2.33;
   W=(modelMatrix*vec4(p,1.)).xyz;
   vUv=textureMatrix*vec4(p,1.);
   W.y+=crest(W.xz);
   gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`,
 fragmentShader:wave+`
 uniform sampler2D tDiffuse;uniform sampler2D ripple;varying vec4 vUv;
 float n(vec2 v){return texture2D(ripple,v/512.).r;}
 void main(){
   vec2 p=W.xz;vec3 eye=normalize(cameraPosition-W);
   float edge=W.y-.139*(W.z+1.07+.115*sin(1.28*W.x));
   float far=smoothstep(3.,28.,-p.y);
   float a=n(p*vec2(1.87,4.)+vec2(.59,-1.1)*sec);
   float b=n(p*vec2(7.,16.)+a-vec2(.28,.86)*sec);
   float c=n(p*vec2(19.,39.)+b+sec*.81);
   float w=(a*.62+b*.27+c*.11-.5);
   vec3 refl=texture2D(tDiffuse,vUv.xy/vUv.w+vec2(.005*(b-.5),.089*w)).rgb;
   float f=pow(1.-abs(eye.y),3.);
   vec3 clear=mix(vec3(.094,.791,.654),vec3(.002,.404,.475),smoothstep(.09,.53,edge+.11*w));
   vec3 col=mix(clear,vec3(.003,.121,.298),far)+vec3(.05,.28,.291)*w;
   col=mix(col,min(vec3(1.23),refl),(.064+.285*f)*(1.-.73*far));
   float caustic=1.-smoothstep(.0,.102,abs(a+b*.51-.73));
   col+=caustic*(1.-smoothstep(.02,.48,edge))*vec3(.13,.177,.13);
   float foam=1.-smoothstep(.018,.086,edge+.049*w);
   foam*=smoothstep(.35,.58,b*.47+c*.53+.52-.78*smoothstep(.0,.079,edge));
   foam+=smoothstep(.051,.074,crest(p)+.085*w)*smoothstep(.35,.59,c)*.635*(1.-deep);
   col=mix(col,vec3(.95,1.13,1.27),clamp(foam,0.,1.));
   col+=vec3(2.1,2.05,1.87)*smoothstep(.319,.422,w)*(1.-far*.79);
   col=mix(col,vec3(.169,.561,.879),smoothstep(18.,73.,-p.y));
   gl_FragColor=vec4(col,1.);
 }`.replaceAll('far','deep')}})
 sea.material.uniforms.sec=time;sea.material.uniforms.ripple={value:noise};sea.material.uniforms.wind={value:data.wind}
 sea.rotation.x=-pi/2;sea.position.y=-.144;sea.frustumCulled=false;scene.add(sea)
 // Low glancing sheen stays on the sand as water retreats
 const wet=shader(`void main(){
 float z=P.z+.115*sin(P.x*1.28);
 float m=smoothstep(-1.98,-1.54,z)*(1.-smoothstep(-1.43,-.953,z));
 gl_FragColor=vec4(.81,.87,.87,m*(.116+.068*sin(time*1.81+z*6.+2.*noise2(P.xz*7.))));
 }`,{},{transparent:true,depthWrite:false})
 grid(root,wet,131,51,(u,v)=>{let x=22*u-11,z=-2.13+1.37*v;return[x,ground(x,z)+.003,z]})
 const green=[0x427e22,0x77aa26,0x337a28,0x3b902f,0x80b435],rock=[0x695f55,0x675854,0x897765,0x606560]
 const palms=[]
 function palm(x,z,k,bend,detail){
  let p=group(root,x,ground(x,z)-.05,z);p.scale.setScalar(k)
  const at=u=>[bend*(u*.54+.46*u*u),u*3.81,.26*sin(u*pi)]
  for(let j=0;j<22;j++){
   let t=j/22
   rod(p,S(j%3?0x935330:0x6f3e26),at(t),at(t+.052),.157-.067*t,.133-.067*t,10)
  }
  const top=group(p,...at(1))
  for(let i=0;i<17;i++){
    const q=group(top);q.rotation.y=i*2.4
    let h=R()*.71+.6,d=.33+R()*.886,L=1.51+R()*.789
    const curve=u=>[L*u,h*3.11*u*(1.-u)-d*u*u,0]
    const col=pick(green)
    line(q,0x6a8828,[0,.16,.36,.53,.749,1].map(curve),.019,12)
    grid(q,col,detail?64:13,4,(u,v)=>{
     let [X,Y]=curve(u),b=(v-.5)*2,f=.39*(Math.sin(u*pi)**.466)*b*(detail&&Math.round(64*u)%5===0?.17:1)
     return [X+Math.abs(f)*.49,Y-Math.abs(f)*.81,f]
    })
    if(detail)palms.push([q,i])
  }
  for(let j=0;j<5;j++)ball(top,0x755126,.18*cos(j*1.257),-.123,.173*sin(j*1.257),.115,.16,.113)
  return p
 }
 palm(-2.37,.01,.996,.864,true)
 palm(3.27,-.19,.788,-.74,true)
 palm(-4.11,.11,.798,.04,false)
 for(let s of [-1,1]){
   for(let j=0;j<42;j++){
    let x=(1.96+R()*4)*s,z=R()*3.61-1.45,r=R()*.64+.139
    stone(x,ground(x,z)-.139,z,r,r*.79,r*.92,pick(rock))
    if(j%3===0)bush(x,ground(x,z)+.13,z,r,green)
   }
   for(let j=0;j<69;j++){
     let x=s*(1.359+R()*1.43),z=R()*3.5-.68
     let o=ball(root,pick(green),x,ground(x,z)+.144,z,.066,R()*.462+.159,.039,9)
     o.rotation.set(R()-.5,0,-s*R()*1.21)
   }
 }
 // Steep tropical islets
 for(let [x,z,r] of [[9,-19,4.3],[-11,-28,5.41],[18,-44,6.87],[-4.31,-54,3.29]]){
   for(let j=0;j<34;j++){
    let X=x+r*(R()-.5)*1.67,Z=z+R()*r,H=(1.26-Math.abs(X-x)/r)*r*(.66+R()*.43)
    stone(X,-.11,Z,.471*r,H,r*.56,pick(rock))
    bush(X,H*.74,Z,r*.27,green)
   }
 }
 for(let i=0;i<424;i++){
   const x=R()*6-3,z=R()*6.4-1.4,r=R()**3*.036+.006
   if(Math.abs(x)<1.11&&Math.abs(z)<.91)continue
   ball(root,pick([0xeeb86a,0xe79457,0xeee0a8,0xf0c081]),x,ground(x,z)+.004,z,r,r*.42,r*.731,8).rotation.y=R()*pi
 }
 for(let [x,z,r] of [[-.893,1.26,.178],[1.138,-.46,.118],[.646,2.07,.114],[-1.308,-.31,.088]]){
  const p=group(root,x,ground(x,z)+.016,z)
  for(let j=0;j<5;j++){
   let t=j*1.257
   let o=ball(p,0xf16d35,r*.417*sin(t),0,r*.417*cos(t),r*.215,r*.127,r*.585,12);o.rotation.y=t
   for(let k=1;k<5;k++)ball(p,0xffb13a,r*.19*k*sin(t),r*.105,r*.19*k*cos(t),.006)
  }
 }
 const birds=[]
 for(let i=0;i<4;i++){
  const b=group(scene);birds.push(b)
  for(let s of [-1,1])grid(b,0x49424a,8,1,(u,v)=>[s*u*.44,.113*sin(pi*u)-.047*u,.167*u+v*.097*(1-u)])
 }
 return t=>{
  for(let [q,k] of palms)q.rotation.z=.052*data.wind*sin(1.72*t+k)
  birds.forEach((b,i)=>{b.position.set(-6+1.253*t+i*1.22,3.64+sin(i)*.58+.23*cos(t+i),-12-i);b.rotation.z=.161*sin(2.26*t+i)})
 }
}
