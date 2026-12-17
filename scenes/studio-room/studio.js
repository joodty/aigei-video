import * as T from './vendor/three.module.min.js'
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js'
export {T}
export const pi=Math.PI,tau=2*pi,{sin,cos,sqrt,exp,pow,abs,max,min}=Math,V=(...a)=>new T.Vector3(...a),clamp=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t
export function ease(a,b,t){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export function setup(canvas,cfg){
 let seed=cfg.data.seed
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const w=canvas.width,h=canvas.height,scene=new T.Scene(),cam=new T.PerspectiveCamera(45,w/h,.035,330)
 cam.zoom=cfg.zoom;cam.updateProjectionMatrix()
 const r=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 const mats=new Map(),geos=new Map()
 function mat(color,shine=25,spec=0x202027){
   if(color?.isMaterial)return color
   let k=[color,shine,spec].join()
   if(!mats.has(k))mats.set(k,new T.MeshPhongMaterial({color,specular:spec,shininess:shine,side:T.DoubleSide}))
   return mats.get(k)
 }
 function lit(c,v=1){
   let k='l'+c+':'+v
   if(!mats.has(k))mats.set(k,new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(v),side:T.DoubleSide}))
   return mats.get(k)
 }
 const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o}
 const group=(p=scene,...a)=>put(p,new T.Group(),...a)
 function mesh(p,g,m,...a){
   const o=put(p,new T.Mesh(g,mat(m)),...a)
   o.castShadow=o.receiveShadow=!!o.material.isMeshPhongMaterial;return o
 }
 function shape(k,f){if(!geos.has(k))geos.set(k,f());return geos.get(k)}
 function box(p,m,x,y,z,a,b,c,d=0){
   let o=mesh(p,d?shape([a,b,c,d].join(),()=>new RoundedBoxGeometry(a,b,c,2,d)):shape('b',()=>new T.BoxGeometry()),m,x,y,z)
   if(!d)o.scale.set(a,b,c);return o
 }
 function ball(p,m,x,y,z,a,b=a,c=a,n=28){
   let o=mesh(p,shape('s'+n,()=>new T.SphereGeometry(1,n,Math.max(8,n/2))),m,x,y,z);o.scale.set(a,b,c);return o
 }
 function cyl(p,m,x,y,z,a,b,len,n=24){
   let o=mesh(p,shape('c'+[a/b,n].join(),()=>new T.CylinderGeometry(a/b,1,1,n)),m,x,y,z);o.scale.set(b,len,b);return o
 }
 function ring(p,m,x,y,z,a,b,n=64){
   return mesh(p,shape('t'+[a,b,n].join(),()=>new T.TorusGeometry(a,b,8,n)),m,x,y,z)
 }
 function rod(p,m,a,b,d,e=d,n=8){
   a=V(...a);b=V(...b)
   const o=cyl(p,m,...a.clone().lerp(b,.5).toArray(),e,d,a.distanceTo(b),n)
   o.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());return o
 }
 function line(p,m,a,d,n=32){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(q=>V(...q))),n,d,7),m)}
 function grid(p,m,n,l,f){
  let a=[],uv=[],k=[]
  for(let j=0;j<=l;j++)for(let i=0;i<=n;i++){
    let x=i/n,y=j/l;a.push(...f(x,y));uv.push(x,y);let q=i+j*(n+1)
    if(i*j)k.push(q-n-2,q-n-1,q,q-n-2,q,q-1)
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(k);g.computeVertexNormals();return mesh(p,g,m)
 }
 function batch(p){
   p.updateWorldMatrix(true,true);let inv=p.matrixWorld.clone().invert(),buckets=new Map()
   p.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;let key=o.geometry.uuid+o.material.uuid;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o)})
   for(let arr of buckets.values()){
     if(arr.length<3)continue
     const a=arr[0],o=new T.InstancedMesh(a.geometry,a.material,arr.length);o.castShadow=a.castShadow;o.receiveShadow=a.receiveShadow
     arr.forEach((v,i)=>{o.setMatrixAt(i,v.matrixWorld.clone().premultiply(inv));v.removeFromParent()});p.add(o)
   }
 }
 const point=(p,c,x,y,z,power,dist)=>put(p,new T.PointLight(c,power,dist,1.6),x,y,z)
 function lights(sky,floor,amb,c,power,dir,span=0,aim=[0,0,0]){
   scene.add(new T.HemisphereLight(sky,floor,amb))
   const sun=put(scene,new T.DirectionalLight(c,power),...dir);scene.add(sun.target);sun.target.position.set(...aim)
   if(span){sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:160});sun.shadow.normalBias=.0011*span;sun.shadow.bias=-.000016*span}
   return sun
 }
 function texture(kind){
   const c=document.createElement('canvas');c.width=c.height=128
   const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
   for(let i=0;i<=32;i++)g.addColorStop(i/32,'rgba(255,255,255,'+Math.pow(1-i/32,kind)+')')
   ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
   return new T.CanvasTexture(c)
 }
 const soft=texture(3.2)
 function glow(p,c,x,y,z,size,opacity=1,ratio=1){
  const o=put(p,new T.Sprite(new T.SpriteMaterial({color:c,map:soft,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})),x,y,z)
  o.scale.set(size,size*ratio,1);return o
 }
 const noise=new T.DataTexture(Uint8Array.from({length:512*512},()=>rnd()*256),512,512,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
 const time={value:0},shader=(frag,uni={},opts={})=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,noiseMap:{value:noise},...uni},vertexShader:`
 varying vec3 P,N; varying vec2 U;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=normalize(mat3(modelMatrix)*normal);U=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`varying vec3 P,N; varying vec2 U;
 uniform float time; uniform sampler2D noiseMap;
 float noise2(vec2 p){return texture2D(noiseMap,p/512.).r;}
 float fbm(vec2 p){return .5*noise2(p)+.26*noise2(p*2.08)+.14*noise2(p*4.18)+.065*noise2(p*8.55)+.035*noise2(p*17.3);}
 `+frag,...opts})
 function sky(frag){
  const dome=mesh(scene,new T.SphereGeometry(290,48,32),shader('void main(){vec3 D=normalize(P-cameraPosition);'+frag+'}',{},{depthWrite:false}));dome.renderOrder=-100;return dome
 }
 const target=(a,b,s=0)=>new T.WebGLRenderTarget(Math.round(a),Math.round(b),{type:T.HalfFloatType,samples:s})
 const main=target(w,h,4),sum=target(w,h),glowMap=target(w/4,h/4),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const pass=(tex,frag,uni={})=>new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tex:{value:tex.texture},time,...uni},vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v; uniform float time;uniform sampler2D tex;'+frag})
 main.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
 const add=pass(main,`
 uniform sampler2D depthTex;uniform float focus;
 float depth(vec2 uv){return .035/max(.00010606,1.-.99989394*texture2D(depthTex,uv).r);}
 void main(){
 float z=depth(v),ao=0.;float j=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 for(int i=0;i<16;i++){
 float k=(float(i)+j)/16.,a=k*19.;
 vec2 off=vec2(1.777*cos(a),sin(a))*(.0017+.037*k*k);
 float x=(z-depth(v+off))/z,y=(z-depth(v-off))/z;
 float ww=1.-smoothstep(.032,.128,max(abs(x),abs(y)));
 ao+=ww*clamp((x+y-.001)/(.004+.024*k*k),0.,1.);
 }
 vec4 b=texture2D(tex,v);
 float blur=.0043*smoothstep(.24,.86,abs(z-focus));if(blur>.0004){
 float n=1.;
 for(int i=0;i<26;i++){
 float a=float(i)*2.4+j*.47; vec2 pt=v+vec2(cos(a)*1.778,sin(a))*blur*sqrt((.5+float(i))/26.);
 if(abs(depth(pt)-z)<.8){b+=texture2D(tex,pt);n+=1.;}
 }b/=n;
 }
 b.rgb*=1.-min(.57,ao*.061);
 gl_FragColor=b/${cfg.samples}.;}`,{depthTex:{value:main.depthTexture},focus:{value:2.4}})
 add.transparent=add.premultipliedAlpha=true;add.blending=T.AdditiveBlending
 const high=pass(sum,`void main(){
 vec3 b=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec3 c=texture2D(tex,v+vec2(float(i),float(j))*vec2(.0016,.0009)).rgb;
 b+=min(c,vec3(5.))*smoothstep(.66,1.8,max(c.r,max(c.g,c.b)))/9.;}
 gl_FragColor=vec4(b,1.);}`)
 const fx={bloom:{value:.38},exposure:{value:1},vignette:{value:.65},shine:{value:0}}
 const grade=pass(sum,`uniform sampler2D light;uniform float bloom,exposure,vignette,shine;
 void main(){
 vec2 d=v-.5;
 vec3 c=texture2D(tex,v).rgb;
 vec3 b=vec3(0.);
 for(int i=0;i<38;i++){
 float f=float(i)+.5;vec2 offset=vec2(cos(f*2.4),sin(f*2.4))*vec2(.084,.047)*pow(f/38.,1.48);
 b+=texture2D(light,v+offset).rgb/38.;}
 c=(c+b*bloom)*exposure*(1.-vignette*dot(d,d))+shine;
 c=1.-exp(-c*1.46);
 c=pow(max(c,vec3(0.)),vec3(.48));
 c+=.012*(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.98,78.23)))*43758.54)-.5);
 gl_FragColor=vec4(c,1.);
 }`,{light:{value:glowMap.texture},...fx})
 const plane=mesh(screen,new T.PlaneGeometry(2,2),grade)
 function post(m,rt,clear=true){
   plane.material=m;r.setRenderTarget(rt);r.autoClear=clear;r.render(screen,ortho);r.autoClear=true
 }
 function loop(update){
   return t=>{
    for(let i=0;i<cfg.samples;i++){
     let s=max(0,t+((i+.5)/cfg.samples-.5)*.017)
     time.value=s;update(s,t,i);add.uniforms.focus.value=cam.position.distanceTo(V(...cfg.data.camera[1][1]));r.setRenderTarget(main);r.render(scene,cam);post(add,sum,i===0)
    }
    post(high,glowMap);post(grade,null)
   }
 }
 return {scene,cam,r,fx,noise,soft,loop,time,rnd,mat,lit,group,put,mesh,box,ball,cyl,ring,rod,line,grid,batch,point,lights,glow,shader,sky,target}
}
