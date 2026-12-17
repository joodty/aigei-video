import * as T from './vendor/three.module.min.js'
import {build} from './car.js'
import {world,vert,common,pt,heading,forward,right,sun,rand} from './world.js'
const V=(...a)=>new T.Vector3(...a)
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
const distance=t=>24*t+1.4*Math.max(0,t-2.3)**2
function path(s){
 const lane=2.37-6.25*smooth((s-9)/65)+5.47*smooth((s-74)/65)-1.27*smooth((s-148)/81)
 return pt(s,lane)
}
export function create(canvas,cfg){
 const w=canvas.width,h=canvas.height,samples=cfg.samples
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
 const noise=new T.DataTexture(Uint8Array.from({length:512*512},()=>Math.floor(rand()*256)),512,512,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
 const target=(w,h,s=0)=>new T.WebGLRenderTarget(w,h,{samples:s})
 const mirror=target(Math.round(w*.65),Math.round(h*.65)),main=target(w,h,4)
 const env=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const cube=new T.CubeCamera(.11,1450,env)
 const u=value=>({value}),uni={noiseMap:u(noise),sun:u(sun),mirrorMap:u(mirror.texture),resolution:u(new T.Vector2(w,h)),center:u(V()),across:u(V()),env:u(env.texture)}
 const road=world(scene,uni),car=new T.Group();scene.add(car)
 function mat(hex,gloss,emission=0){
   const c=new T.Color('#'+hex).convertLinearToSRGB()
   return new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vert,uniforms:{...uni,base:u(c),gloss:u(gloss),emit:u(emission)},fragmentShader:common+`
   uniform vec3 center,across,base;
   uniform float gloss,emit;
   uniform samplerCube env;
   void main(){
     vec3 N=normalize(n),V=normalize(cameraPosition-pos);if(dot(N,V)<0.)N=-N;
     vec3 R=reflect(-V,N);
     vec3 e=textureCube(env,R,(1.-gloss)*3.2).rgb;
     float rim=pow(1.-sat(dot(N,V)),3.);
     vec3 D=vec3(.52,.54,.67)+N.y*.27+vec3(.74,.46,.28)*max(dot(N,sun),0.);
     vec3 c=base*D;
     float g=max(dot(R,sun),0.);
     float f=(.204+rim*.63)*gloss;
     if(gloss>.99){
       vec3 local=pos-center;
       float x=dot(local,across),z=dot(local,cross(across,vec3(0,1,0)));
       vec3 paint=base;
       if(${cfg.car==='rs'?'false':'true'} && pos.y>.392 && abs(z)>1.06 && abs(x-.24)<.129 && abs(x-.321)>.012) paint=vec3(.075,.079,.105);
       if(abs(z)<.92 && pos.y<.24)paint*=.59;
       c=paint*(.13+.91*D)*(.81+.19*sat(N.y*4.));
       c+=paint*vec3(.56,.42,.19)*pow(g,16.);
       f+=.046;
     }else if(gloss>.94)f=.54+.39*rim;
     c=mix(c,e,f)+vec3(1.,.76,.46)*gloss*(1.75*pow(g,680.)+.26*pow(g,34.));
     c+=vec3(.31,.33,.42)*rim*gloss;
     c*=1.-.29*bridgeShadow(pos);
     c*=.54+.46*smoothstep(.05,.61,pos.y);
     if(emit>0.)c=base*emit;
     gl_FragColor=vec4(c,1.);
   }`})
 }
 const wheels=build(car,mat,cfg.car,cfg.paint)
 // Accumulate the actual line through the bend in metres, for tyre travel.
 const odometer=[0]
 for(let j=1;j<=3200;j++)odometer.push(odometer[j-1]+path(j/10).distanceTo(path((j-1)/10)))
 function bearing(s){const v=path(s+1.39).sub(path(s-1.39));return Math.atan2(-v.x,-v.z)}
 const drops=new T.BufferGeometry(),particles=[]
 for(let i=0;i<1350;i++)particles.push(rand(),rand(),rand())
 drops.setAttribute('position',new T.Float32BufferAttribute(particles,3))
 const mist=new T.Points(drops,new T.ShaderMaterial({
   uniforms:{clock:u(0),strength:u(1),size:u(h)},transparent:true,depthWrite:false,
   vertexShader:`uniform float clock,size,strength;varying float a;
   void main(){
     float f=fract(position.x+clock*(1.8+.84*position.z)),s=sign(position.y-.5);
     float k=abs(position.y-.5)*2.;
     vec3 p=vec3(s*(.91+.33*k*f+.12*k+.31*f*position.z),.026+f*(1.14-f)*position.z*1.31,1.59+f*(2.4+2.5*k));
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(size*(.07+.42*f)*(.61+.63*k)/(-mv.z),.1,128.);
     a=strength*(.034+.028*k)*pow(1.-f,1.8);
   }`,fragmentShader:`varying float a;
   void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.955,.808,.752,a*(1.-smoothstep(.02,.5,d)));}`
 }))
 mist.frustumCulled=false;car.add(mist)
 const cam=new T.PerspectiveCamera(50,w/h,.08,1450),refCam=cam.clone()
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D tex;'+fragmentShader,uniforms,depthTest:false,depthWrite:false})
 const sum=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
 const accumulate=pass('uniform float weight;void main(){gl_FragColor=texture2D(tex,v)*weight;}',{tex:u(main.texture),weight:u(1/samples)})
 accumulate.blending=T.AdditiveBlending;accumulate.transparent=true;accumulate.premultipliedAlpha=true
 const glow=target(Math.round(w/4),Math.round(h/4))
 const extract=pass(`uniform vec2 stepUV;void main(){
 vec3 a=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec3 c=texture2D(tex,v+stepUV*vec2(float(i),float(j))).rgb;
 a+=c*smoothstep(.79,.99,max(max(c.r,c.g),c.b))/9.;}
 gl_FragColor=vec4(a,1.);}`,{tex:u(sum.texture),stepUV:u(new T.Vector2(1.4/w,1.4/h))})
 const grade=pass(`uniform sampler2D bloom;uniform float time;
 void main(){
 vec2 d=v-.5;
 vec3 c=texture2D(tex,v).rgb;
 c.r=texture2D(tex,v+d*.0016).r;
 vec3 b=vec3(0.);
 for(int i=0;i<32;i++){
 float x=float(i)+.5;
 vec2 off=vec2(cos(x*2.4),sin(x*2.4))*(x/32.)*vec2(.058,.0326);
 b+=texture2D(bloom,v+off).rgb/32.;
 }
 c+=b*vec3(.31,.19,.14);
 float red=max(0.,b.r-b.g*1.31);
 c+=vec3(.52,.037,.012)*red;
 c=(c-.35)*1.128+.344;
 c=mix(vec3(dot(c,vec3(.265,.65,.085))),c,1.115);
 c+=vec3(-.009,.021,.038)*(1.-smoothstep(.0,.42,c.r));
 c*=1.035-.49*dot(d,d);
 c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.016;
 gl_FragColor=vec4(c,1.);
 }`,{tex:u(sum.texture),bloom:u(glow.texture),time:u(0)})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),grade);screen.add(plane)
 function fx(mat,rt,clear=true){
   plane.material=mat;renderer.setRenderTarget(rt);renderer.autoClear=clear;renderer.render(screen,ortho);renderer.autoClear=true
 }
 function frame(t,shot,refresh){
   const s=distance(t),p=path(s),f=path(s+.1).sub(path(s-.1)).normalize(),yaw=Math.atan2(-f.x,-f.z)
   const x=right(yaw),turn=bearing(s+1.39)-bearing(s-1.39)
   uni.center.value.copy(p);uni.across.value.copy(x)
   car.position.copy(p);car.rotation.y=yaw
   const j=Math.floor(s*10)
   const travel=j<0?s:odometer[j]+(s*10-j)*(odometer[j+1]-odometer[j])
   wheels(travel,turn,-turn*.44,yaw)
   mist.material.uniforms.clock.value=t
   mist.material.uniforms.strength.value=.56+.56*smooth((t-1.5)/2)+.32*Math.sin(t*6.)**2
   let dx,back,y,aim,tilt,roll
   if(shot==='follow'){
     dx=-1.32*Math.cos(t*.88);back=8.44;y=1.49;aim=1.23;tilt=-.25;roll=0
   }else if(shot==='crane'){
     const lift=smooth((s-48)/27);dx=1.91;back=8.62-2.6*lift;y=4.38+4.79*lift;aim=.98-.53*lift;tilt=.04;roll=-.084
   }else if(shot==='front'){
     const r=smooth(t/2.52);dx=1.7+5.43*r;back=-8.31+1.14*r;y=.69+1.23*r;aim=1.14+.39*r;tilt=.49;roll=.042-.09*r
   }else if(shot==='sweep'){
     const r=smooth((t-2.4)/2.5);dx=7.64-4.47*r;back=7.42+1.24*r;y=1.32+3.39*r;aim=1.37+.48*r;tilt=-.46;roll=-.075+.032*r
   }else{
     const r=smooth((t-4.9)/3.09);dx=-1.72+2.3*r;back=8.13+.43*r+6.2*smooth((t-7.1)/.95);y=.81+.97*r;aim=1.32+.36*r;tilt=-.61;roll=.036*(1-r)
   }
   const scale=shot==='front'?1.126:shot==='sweep'?1.084:1.036
   const eye=p.clone().addScaledVector(x,dx*scale).addScaledVector(f,-back*scale).setY(y)
   const look=p.clone().addScaledVector(f,tilt).setY(aim)
   cam.position.copy(eye);cam.lookAt(look);cam.rotateZ(roll)
   refCam.position.copy(eye).setY(-eye.y);refCam.up.set(0,-1,0);refCam.lookAt(look.clone().setY(-aim));refCam.rotateZ(-roll)
   road.visible=false
   if(refresh){car.visible=false;cube.position.copy(p).setY(.71);cube.update(renderer,scene);car.visible=true}
   renderer.setRenderTarget(mirror);renderer.render(scene,refCam)
   road.visible=true;renderer.setRenderTarget(main);renderer.render(scene,cam)
 }
 return t=>{
   const shot=cfg.camera==='edit'?(t<2.4?'front':t<4.9?'sweep':'chase'):cfg.camera
   for(let i=0;i<samples;i++){
     frame(t+((i+.5)/samples-.5)*.019,shot,i===0)
     fx(accumulate,sum,i===0)
   }
   grade.uniforms.time.value=t;fx(extract,glow);fx(grade,null)
 }
}
