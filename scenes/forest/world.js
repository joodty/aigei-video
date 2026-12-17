import {T,V,pi,tau,sin,cos,clamp,ease,mix} from './studio.js'
import {tools} from './land.js'
export function build(a){
 const {scene,group,root,box,ball,cyl,ring,rod,grid,mesh,line,lit,mat,point,glow,occlude,surface:S,motes,shader,time,noise,rnd:R,data}=a
 const {air,land,stone,bush,grains,pick,fence}=tools(a)

 air(.14,[-.42,.52,-1],.83)
 const stream=z=>3.37+.51*sin(z*1.27)-3.69*ease(1,5,z)
 const bank=(x,z)=>Math.abs(x-stream(z))
 const h=(x,z)=>{
   let v=ease(1.5,5.8,Math.abs(x))+ease(6,14,-z)
   return (-.695+.695*ease(.66,1.56,bank(x,z)))+ease(1.44,3,bank(x,z))*v*(1.04+.47*sin(1.38*x)+.41*cos(.93*z+x))
 }
 const grass=[0x647f23,0x497222,0x7c9d29,0x42723d,0x477e32],tree=[0x38602b,0x44742b,0x1d5427,0x55802c,0x678525]
 land(0,-4,35,33,213,h,(x,z)=>{
  let r=Math.abs(x+.13+.39*sin(z))
  if(bank(x,z)<1.28)return 0x364439
  if(r<1.27+.29*sin(x+z*2)&&z<2.2)return pick([0x997043,0x7a5734,0x86613b])
  return pick([0x405722,0x466a24,0x66812d,0x5a6e24])
 },1.58)
 // Gradient stream bed, downstream ripples and bright broken reflections.
 const current=shader(`void main(){
 float mid=3.37+.51*sin(P.z*1.27)-3.69*smoothstep(1.,5.,P.z);
 float edge=abs(P.x-mid);
 vec2 p=vec2(P.x-.56*mid,P.z-time*.69);
 float n=fbm(p*vec2(2.6,5.2)+.36*fbm(p*7.));
 float v=fbm(p*vec2(7.5,22.)+n*2.+time*.41);
 vec3 c=mix(vec3(.004,.096,.111),vec3(.054,.356,.325),n*smoothstep(.05,1.1,edge)+.16);
 c+=vec3(.19,.48,.48)*smoothstep(.51,.76,n)+vec3(.56,1.,1.)*smoothstep(.58,.738,v)*smoothstep(.37,.71,n);
 c+=vec3(.36,.65,.64)*smoothstep(.89,1.37,edge+n*.259)*smoothstep(.33,.77,v);
 gl_FragColor=vec4(c,1.);}` )
 grid(root,current,12,176,(u,v)=>{let z=11-30*v;return[stream(z)+(u-.5)*2.82,-.144+.013*sin(u*3.1+z*5),z]})
 const bark=S(0x4d3023,1,1.61),brown=S(0x70442a,1,1.68),dark=0x392719
 function trunk(x,z,w,H,close){
  let y=h(x,z);const p=group(root,x,y-.22,z)
  const sway=R()-.5
  cyl(p,pick([bark,brown]),0,H*.5-.612,0,w*.54,w,H+1.224,12).rotation.z=sway*.046
  if(close)for(let j=0;j<12;j++){
   let t=j*tau/12,X=cos(t)*w,Z=sin(t)*w
   rod(p,j%3?bark:dark,[X*.95,.16,Z*.95],[X*.62-sway*.134,H*.7,Z*.62],w*.093,w*.021,6)
   rod(p,bark,[X*.5,1.1,Z*.5],[X*2.31,.076,Z*2.31],w*.42,w*.18)
  }
  if(close)for(let k=0;k<5;k++){
   let t=k*2.4+R(),B=1.04+R()*1.82,d=H*.49+k*.63
   let X=B*cos(t),Z=B*sin(t)
   rod(p,bark,[0,d,0],[X,d+.7,Z],w*.42,.047)
   rod(p,brown,[X*.61,d+.45,Z*.61],[X*.83,d+1.49,Z*.82],.072,.027)
   bush(x+X,y+d+.63,z+Z,B*.53,tree)
   for(let j=0;j<60;j++){
    let f=R()*1.29,b=R()*tau
    const o=ball(p,pick(tree),X+f*cos(b),d+.58+R()*.48-.39*f,Z+f*sin(b),.132,.021,.059,7)
    o.rotation.set(R(),R()*pi,R()-.5)
   }
  }
 }
 for(let i=0;i<195;i++){
   let z=R()*20-19,x=R()*30-15
   if((Math.abs(x)<6.65&&z>-9)||bank(x,z)<1.35)continue
   trunk(x,z,.108+R()*.407,9+7*R(),false)
 }
 for(let [x,z,w] of [[-2.89,1.19,.46],[-3.77,-2.51,.64],[-2.84,-5.22,.38],[-1.32,-8.91,.56],[.731,-7.61,.38],[1.72,-5.44,.298],[4.92,-2,.41],[5.21,1.21,.51],[-6,3,.49],[-6.5,-5,.42],[3.37,-9,.56]])trunk(x,z,w,7.12+R()*1.54,true)
 for(let i=0;i<112;i++){
  let x=R()*22-11,z=-R()*13
  if((Math.abs(x)>4.5||z<-8.8)&&bank(x,z)>1.42)bush(x,h(x,z),z,.47+R()*.82,tree)
 }
 for(let s of [-1,1])for(let i=0;i<225;i++){
   let z=R()*15-9,x=stream(z)+s*(.79+R()*.62),r=R()**2*.36+.046,y=h(x,z)
   if(Math.abs(x)<1.41&&z<1.48)continue
   stone(x,Math.max(y,-.27),z,r,r*.86,r*.81,pick([0x5a6258,0x46524a,0x41443b,0x606251]))
   if(r>.225&&y>-.23)stone(x,y+r*.42,z,r*.97,r*.526,r*.81,pick(grass))
 }
 const spots=[]
 for(let i=0;i<32053;i++){
  let x=R()*14-7,z=R()*14-9
  if(bank(x,z)<1.29||(Math.abs(x)<1.28+R()*.35&&z<2.1))continue
  spots.push({x,y:h(x,z)-.031,z,h:.068+.29*R(),w:.019+.026*R()})
 }
 grains(spots,[0x3f7026,0x29491b,0x647e24,0x91ad3d])
 function fern(x,z,k){
  let y=h(x,z),p=group(root,x,y,z);p.scale.setScalar(k)
  for(let j=0;j<9;j++){
   let u=j*2.4,t=R()*.78+.37,c=pick([0x3a7a23,0x469133,0x759b2a,0x65832d])
   let b=group(p);b.rotation.y=u
   for(let i=0;i<8;i++){
    let f=i/8,r=.14-.074*f
    let Y=.47*sin(f*2.28)+f*.096
    rod(b,c,[t*f,Y,0],[t*(f+.125),.47*sin((f+.125)*2.28)+(f+.125)*.096,0],.009,.005,4)
    for(let s of [-1,1])ball(b,c,t*f+.055,Y+.031,s*r*.61,r,.012,r*.338,6).rotation.set(0,-s*.76,.36)
   }
  }
 }
 for(let [x,z] of [[-1.82,1.57],[-1.64,.42],[-2,-1.9],[1.81,1.27],[1.73,.41],[1.4,-1.09],[-2.11,-3],[1.26,-4.9],[-1.18,2.68]])fern(x,z,.49+R()*.46)
 for(let i=0;i<750;i++){
  let x=R()*3.65-1.82,z=R()*8-6,r=.022+R()*.043
  if(R()<.22)stone(x,.004,z,r,.015,r*.53,0x645a49)
  else ball(root,pick([0xbd6c22,0x975220,0xde9a2a,0xd8b251]),x,h(x,z)+.008,z,r,.007,r*.39,7).rotation.y=R()*pi
 }
 for(let s of [-1,1])for(let j=0;j<7;j++){
  let x=s*(1.19+R()*.29),z=1.29-R()*.53,w=.069+R()*.095,y=h(x,z)
  cyl(root,0xead4ad,x,y+w*.57,z,w*.259,w*.339,w*1.37)
  ball(root,0xd33a13,x,y+w*1.39,z,w,w*.685,w,14)
  for(let i=0;i<7;i++)ball(root,0xffebcb,x+w*.626*cos(i),y+w*1.91,z+w*.62*sin(i),w*.111,w*.066,w*.096,6)
 }
 // Sunbeams, softened along their depth and edges
 for(let i=0;i<21;i++){
  const x=-5+R()*9,z=-1-R()*7.6,w=.104+R()*.74
  const ray=shader(`void main(){
    float a=pow(max(0.,sin(U.x*3.14159)),2.)*smoothstep(0.,.38,U.y)*(1.-smoothstep(.61,1.,U.y));
    gl_FragColor=vec4(1.,.944,.59,a*.112*(.85+.15*sin(time+P.z)));
   }`,{},{transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  grid(root,ray,1,1,(u,v)=>[x-6.3*v+(u-.5)*w*(2.-v),.01+8.5*v,z-4.31*v])
 }
 for(let j=0;j<48;j++)trunk(-17+R()*35,-16-R()*3,.39+R()*.48,15,false)
 point(scene,0xffdb8a,-.74,2.45,1.09,8.6,4.59)
 point(scene,0xffdc56,1.1,1.37,-2.37,3.63,2.81)
 const dust=motes(1343,[0,2,-2],[8,6,11],.059,0xffdf7c)
 return t=>dust(t)
}
