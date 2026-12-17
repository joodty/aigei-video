import * as T from './vendor/three.module.min.js'
const V=(...a)=>new T.Vector3(...a),PI=Math.PI
const radius=84,begin=17,end=124
export const heading=s=>Math.min(Math.max(s-begin,0),end-begin)/radius
export const forward=a=>V(-Math.sin(a),0,-Math.cos(a))
export const right=a=>V(Math.cos(a),0,-Math.sin(a))
export function pt(s,x=0,h=0){
 const a=heading(s),off=s<begin?s-begin:s>end?s-end:0
 return V(radius*(Math.cos(a)-1),h,-begin-radius*Math.sin(a)).addScaledVector(forward(a),off).addScaledVector(right(a),x)
}
export const sun=forward(1.17).setY(.106).normalize()
let seed=1637
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const vert=`
varying vec3 pos,n;
varying vec2 st;
void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;
 n=mat3(modelMatrix)*normal;st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
export const common=`
varying vec3 pos,n;
varying vec2 st;
uniform sampler2D noiseMap;
uniform vec3 sun;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return texture2D(noiseMap,p/512.).r;}
float fbm(vec2 p){
 return .53*hash(p)+.26*hash(2.12*p)+.13*hash(4.33*p)+.08*hash(9.21*p);
}
vec3 sky(vec3 D){
 float y=max(D.y,.0),a=length(D-sun);
 vec3 c=mix(vec3(1.,.63,.48),vec3(.44,.52,.71),smoothstep(.0,.39,y));
 c=mix(c,vec3(.057,.164,.341),smoothstep(.21,.94,y));
 vec2 p=D.xz/(y+.057)*vec2(1.6,4.2);
 float f=fbm(p+fbm(p*1.8)*.96);
 float f2=fbm(2.6*p+f*2.);
 float cloud=smoothstep(.455,.71,f*.67+f2*.33)*smoothstep(.01,.16,y);
 c=mix(c,mix(vec3(1.,.62,.475),vec3(.235,.247,.397),smoothstep(.46,.71,f)),cloud*.86);
 c+=vec3(.41,.197,.049)*exp(-a*2.92);
 c+=vec3(.53,.33,.12)*exp(-a*10.)+vec3(.53,.42,.25)*exp(-a*32.);
 c+=vec3(1.4,1.4,1.4)*(1.-smoothstep(.039,.041,a));
 return c;
}
float bridgeShadow(vec3 p){
 vec3 d=p-vec3(-59.4,0.,-97.34);
 float s=dot(d,vec3(-.9562,0.,-.2925))+124.;
 float x=dot(d,vec3(.2925,0.,-.9562));
 float mask=0.;
 for(int j=0;j<2;j++){
   float z=184.+101.*float(j)-s;
   if(z<0.)continue;
   float y=p.y+.106*z;
   float r=abs(abs(x+.104*z)-(8.33-y*.177));
   mask+=1.-smoothstep(.52,1.6,r);
   mask+=1.-smoothstep(.29,1.07,abs(y-15.4));
 }
 return sat(mask);
}
vec3 haze(vec3 c){
 vec3 d=pos-cameraPosition;
 float f=1.-exp(-length(d)*.0031);
 return mix(c,vec3(.73,.49,.525)+vec3(.59,.36,.145)*pow(max(0.,dot(normalize(d),sun)),8.),f);
}`
export function world(scene,uni){
 const shader=(fragmentShader,params={})=>new T.ShaderMaterial({uniforms:uni,vertexShader:vert,fragmentShader:common+fragmentShader,side:T.DoubleSide,...params})
 let dome=new T.Mesh(new T.SphereGeometry(1100,40,24),shader(`void main(){gl_FragColor=vec4(sky(normalize(pos-cameraPosition)),1.);}`,{depthWrite:false}))
 dome.renderOrder=-9;scene.add(dome)
 const pos=[],ns=[],cols=[]
 const col=x=>V(x>>16,(x>>8)&255,x&255).divideScalar(255)
 function tri(a,b,c,color){
  const n=V().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize()
  for(const p of [a,b,c]){pos.push(...p.toArray());ns.push(...n.toArray());cols.push(...color.toArray())}
 }
 function quad(a,b,c,d,C){tri(a,b,c,C);tri(a,c,d,C)}
 function beam(a,b,w,d,c,dir=V(0,1,0)){
   const z=b.clone().sub(a).normalize()
   if(Math.abs(z.dot(dir))>.9999)dir=V(0,0,1)
   const x=V().crossVectors(z,dir).normalize().multiplyScalar(w/2)
   const y=V().crossVectors(x,z).normalize().multiplyScalar(d/2)
   const face=(p)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>p.clone().addScaledVector(x,u).addScaledVector(y,v))
   const f=face(a),g=face(b)
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(f[i],f[j],g[j],g[i],c)}
   quad(...f,c);quad(...g.reverse(),c)
 }
 const steel=col(0x383948),white=col(0xc8c1c1),dark=col(0x16182a),gold=V(1.9,.76,.2),lamp=V(1.65,1.84,2.1),orange=col(0xec3f12)
 // serrated ridges at several depths
 for(let layer=0;layer<4;layer++){
   let prev
   const r=212+layer*96
   for(let j=0;j<=6000;j++){
     let a=j*PI/3000
     const val=(Math.sin(a*12+layer*2.1)+Math.cos(a*21+layer)+Math.sin(a*47)*.4+Math.cos(a*93)*.23)
     const h=r*(.058+.028*layer+.029*val+.004*rand()+.007*Math.cos(a*135+layer)+.004*Math.sin(a*274)+.002*Math.cos(a*550))*(.11+.89*Math.min(1,Math.abs(a-1.21)*2.58))
     const base=forward(a).multiplyScalar(r).add(V(-72,-21,-74))
     const top=base.clone().setY(layer===0&&Math.abs(a-1.154)<.032?-10:h)
     if(prev)quad(prev[0],prev[1],top,base,V(.068,.081,.156).multiplyScalar(.71+rand()*.014))
     prev=[base,top]
   }
 }
 for(const side of [-1,1]){
   const P=(s,x,y)=>pt(s,x*side,y)
   for(let i=-65;i<318;i+=2){
     for(const [x,y,w,h,c] of [[6.64,.175,.46,.35,steel],[6.59,.424,.27,.111,white],[6.59,.77,.21,.127,steel],[6.59,.862,.18,.055,white],[6.49,.285,.012,.041,i%4===1?orange:white]]){
       beam(P(i,x,y),P(i+2,x,y),w,h,c)
     }
     beam(P(i,6.66,.06),P(i,6.66,.901),.14,.15,steel,right(heading(i)))
     if(i%4===3)beam(P(i,6.453,.69),P(i+.38,6.453,.69),.031,.083,gold)
     if((i+1)%24===0){
       beam(P(i,6.97,0),P(i,6.97,6.33),.11,.126,steel)
       beam(P(i,6.97,6.32),P(i,5.47,6.94),.14,.14,steel)
       beam(P(i,5.47,6.94),P(i,4.04,6.94),.234,.142,dark)
       beam(P(i,5.47,6.85),P(i,4.09,6.85),.19,.04,lamp)
     }
     if(side===1&&i>16&&i<119&&i%8===7){
       const q=(x,y)=>P(i+x,6.78+x*.66,y)
       beam(q(0,.43),q(0,2.42),.09,.1,steel)
       beam(q(-.72,1.82),q(.72,1.82),.09,1.32,dark)
       for(let f of [-.36,.27])for(let d of [-1,1]){
         const a=q(f-.25,1.82+d*.48),b=q(f+.124,1.82)
         beam(a,b,.191,.162,gold,forward(heading(i)))
       }
     }
   }
   for(const j of [184,285]){
     const p=(s,x,y)=>P(j+s,x,y)
     for(const x of [0,.76]){
       beam(p(0,8.96+x,-6),p(0,.35+x,43),1.78,.69,x?white:steel,forward(heading(j)))
     }
     beam(p(-.93,8.91,.02),p(-.93,1.32,42),.086,.07,gold)
     for(let k=1;k<=12;k++)for(const l of [-1,1]){
       beam(p(l*.4,6.39-k*.282,14.6+k*2.01),p(l*(4+k*3.46),7.57,.03),.112,.119,white)
     }
     beam(p(0,5.76,15.4),p(0,-.33,15.4),1.27,.588,steel)
     beam(p(-.68,5.76,15.24),p(-.68,-.33,15.24),.093,.094,lamp)
     beam(p(0,.6,42),p(0,.6,43.6),.24,.25,orange)
   }
 }
 // overhead timing gantries, angled LED blades
 for(const b of [-15,13,41]){
   for(const side of [-1,1]){
     const p=(u,x,h)=>pt(b+u,side*x,h)
     beam(p(0,7.04,0),p(0,6.22,6.4),.42,.57,dark,forward(heading(b)))
     beam(p(-.3,6.76,.84),p(-.3,6.12,5.63),.081,.081,gold)
     beam(p(0,6.22,5.87),p(0,0,5.87),.76,.93,steel)
     beam(p(0,6.51,6.35),p(0,0,6.35),.82,.116,white)
     beam(p(0,6.08,5.35),p(0,0,5.35),.62,.19,dark)
     beam(p(0,5.8,5.24),p(0,.42,5.24),.33,.067,lamp)
     for(let j=0;j<12;j++){
       const x=.48+j*.46
       beam(p(.428,x-.13,5.54),p(.428,x+.17,6.18),.177,.098,j<4?lamp:gold,forward(heading(b)))
       beam(p(-.428,x-.13,5.54),p(-.428,x+.17,6.18),.177,.098,j<4?lamp:gold,forward(heading(b)))
     }
   }
 }
 // illuminated portal in the distant headland
 for(const s of [-1,1]){
   const p=(x,h,z=318)=>pt(z,x*s,h)
   beam(p(0,5,377),p(9.1,5,377),1.,12.,col(0x010510))
   beam(p(7.5,5,318),p(7.5,5,378),1.,11.,col(0x010510))
   beam(p(3.8,9.5,318),p(3.8,9.5,378),7.6,1.,col(0x010510))
   for(let i=320;i<374;i+=5){
     beam(p(4.4,8.89,i),p(4.4,8.89,i+2.6),.36,.17,lamp)
     beam(p(6.48,1.19,i),p(6.48,1.19,i+3.6),.13,.13,gold)
   }
   beam(p(8.3,0,317),p(8.3,8,317),1.2,1.08,steel)
   beam(p(8.3,8,317),p(5,11.22,317),1.2,1.08,steel)
   beam(p(5,11.22,317),p(0,11.22,317),1.2,1.08,steel)
   beam(p(7.44,0,316),p(7.44,7.55,316),.19,.27,gold)
   beam(p(7.44,7.55,316),p(4.58,10.37,316),.19,.27,gold)
   beam(p(4.58,10.37,316),p(0,10.37,316),.19,.27,gold)
 }
 // offshore turbines
 for(let i=0;i<16;i++){
   const C=V(-195+rand()*82,0,72-i*9.1),h=12+rand()*15
   const p=(x,y,z)=>C.clone().add(V(x,y,z))
   beam(p(0,-8,0),p(0,h,0),.88,.97,white)
   let phase=rand()*6.28
   for(let j=0;j<3;j++){
     const a=phase+j*PI*2/3
     beam(p(.49,h,0),p(.49,h+Math.cos(a)*h*.39,Math.sin(a)*h*.39),.67,.382,white,V(1,0,0))
   }
 }
 const geo=new T.BufferGeometry()
 for(const [k,v] of Object.entries({position:pos,normal:ns,color:cols}))geo.setAttribute(k,new T.Float32BufferAttribute(v,3))
 const staticMat=shader(`varying vec3 C;void main(){
 vec3 N=normalize(n);float l=abs(dot(N,sun));
 vec3 c=C*(vec3(.44,.475,.617)+.24*abs(N.y)+vec3(.57,.32,.15)*l);
 if(C.r>1.2)c=C;
 gl_FragColor=vec4(C.r<.01?mix(vec3(.043,.04,.084),haze(c),.17):haze(c),1.);
 }`,{vertexColors:true,vertexShader:'varying vec3 C;'+vert.replace('pos=','C=color;pos=')})
 scene.add(new T.Mesh(geo,staticMat))
 const ocean=new T.Mesh(new T.PlaneGeometry(1600,1600),shader(`void main(){
 vec3 d=normalize(pos-cameraPosition);d.y=abs(d.y)+hash(pos.xz*vec2(.3,2.))*.053;
 gl_FragColor=vec4(haze(sky(d)*vec3(.46,.58,.73)),1.);
 }`))
 ocean.rotation.x=-PI/2;ocean.position.y=-4;scene.add(ocean)
 const g=new T.BufferGeometry(),a=[],uv=[],idx=[]
 for(let i=0;i<=1000;i++){
   const s=i*.5-70
   for(const x of [-7.34,7.34]){a.push(...pt(s,x).toArray());uv.push(x,s)}
   let k=i*2;if(i)idx.push(k-2,k-1,k,k-1,k+1,k)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
 const road=new T.Mesh(g,shader(`
 uniform sampler2D mirrorMap;
 uniform vec2 resolution;
 uniform vec3 center,across;
 void main(){
 vec2 q=st;float x=abs(q.x);
 float wet=fbm(q*vec2(1.36,.51)),grit=hash(q*115.),b=hash(q*34.);
 float lane=abs(fract(q.x/4.+.5)-.5);
 vec3 c=vec3(.105,.111,.157)+.057*(grit-.5)+.075*(b-.5)+.062*wet;
 c+=.061*hash(vec2(q.x*6.,q.y*.13));
 float edge=1.-smoothstep(.063,.081,abs(x-5.52));
 float dash=(1.-smoothstep(.042,.065,abs(x-1.96)))*smoothstep(.58,.61,fract(q.y*.103));
 c=mix(c,vec3(.84,.826,.802),max(edge,dash)*(.65+.32*b));
 if(x>5.77)c=(mod(q.y,3.)>1.5?vec3(.89,.212,.094):vec3(.85,.848,.813))*(.59+.24*grit);
 if(x>6.29)c*=.29;
 vec3 v=pos-center;vec2 local=abs(vec2(dot(v,across),dot(v,cross(across,vec3(0,1,0)))));
 float shadow=1.-smoothstep(.71,1.17,length(max(local-vec2(.47,1.48),0.)));
 float tire=1.-smoothstep(.11,.39,length(local-vec2(.929,1.39)));
 vec2 uv=gl_FragCoord.xy/resolution;uv.x=1.-uv.x;
 vec2 delta=vec2(b-.5,hash(q*vec2(6.,48.))-.5);
 float r=.007+.038*(1.-wet)+.016*grit;
 vec3 ref=texture2D(mirrorMap,uv+delta*r*vec2(.27,1.)).rgb;
 float fr=pow(1.-abs(normalize(pos-cameraPosition).y),4.);
 float shine=.084+.39*fr+smoothstep(.44,.69,wet)*.25;
 c=mix(c,ref,shine);
 c*=1.-.38*bridgeShadow(pos);c*=1.-shadow*.79;
 c*=1.-tire*.91;
 gl_FragColor=vec4(q.y>317.?c*.38:haze(c),1.);
 }`))
 scene.add(road);return road
}
