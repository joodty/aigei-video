import {T,V,pi,tau,sin,cos,clamp,ease,mix} from './studio.js'
import {tools} from './land.js'
export function build(a){
 const {scene,group,root,box,ball,cyl,ring,rod,grid,mesh,line,lit,mat,point,glow,occlude,surface:S,motes,shader,time,noise,rnd:R,data}=a
 const {air,land,stone,bush,grains,pick,fence}=tools(a)

 air(.032,[-.51,.443,-1],.33)
 function hash(x,y){let a=sin(x*41.397+y*54.653)*9873.241;return a-Math.floor(a)}
 function n(x,y){
  const u=Math.floor(x),v=Math.floor(y),p=x-u,q=y-v
  return mix(mix(hash(u,v),hash(u+1,v),p),mix(hash(u,v+1),hash(u+1,v+1),p),q)
 }
 function ridge(x,z){
  let k=0,b=1
  for(let i=0;i<6;i++){
   k+=b*(1-Math.abs(2*n(x,z)-1));b*=.53
   let t=x;x=1.94*x-.61*z;z=.61*t+1.94*z
  }
  return k
 }
 // Mountains use world-space normals to break the snow line along crags.
 const snow=shader(`void main(){
   vec3 normal=normalize(cross(dFdx(P),dFdy(P)));
   vec3 L=normalize(vec3(-.92,.72,.29));
   float d=max(0.,dot(L,normal)),g=fbm(P.xy*1.82+P.z*.47);
   float height=P.y+g*3.3+max(0.,normal.y)*3.6-2.71;
   float f=smoothstep(11.49,12.68,height);
   vec3 rock=mix(vec3(.021,.048,.128),vec3(.214,.251,.296),clamp(.15+d*.77+g*.45,0.,1.));
   vec3 frost=mix(vec3(.264,.467,.717),vec3(1.42,1.53,1.57),smoothstep(.045,.87,d));
   vec3 c=mix(rock*(.61+.68*g),frost,f);
   c=mix(c,vec3(.436,.692,.958),.095+.37*smoothstep(36.,74.,-P.z)+.31*(1.-smoothstep(1.,9.,P.y)));
   gl_FragColor=vec4(c,1.);`+'}')
 const peaks=[[-43,-43,18],[-25,-41,13],[-12,-48,16],[.4,-42,15.21],[11,-41,12.4],[19,-48,17.8],[28,-39,13],[44,-38,16],[6,-61,17.91]]
 grid(root,snow,420,202,(u,v)=>{
  let x=120*(u-.5),z=-21-56*v,H=-4
  for(let [X,Z,Y] of peaks){
   let a=x-X,b=z-Z
   H=Math.max(H,Y-Math.hypot(a*.86,b*.77)-.12*Math.abs(a-b))
  }
  return [x,H+(ridge(.212*x,.102*z+.047*x)-1.)*3.05+1.21*sin(x*.88+z*.29),z]
 })
 const path=z=>-2.31+ease(2.6,11,-z)*(4.3+.61*sin(z*.84))
 const h=(x,z)=>{
  const a=ease(3.65,9,-x)+ease(1.81,8.51,x)+ease(4.01,15,-z)
  return a*(.56+.424*sin(x*.57+z*.39)+.28*cos(z*.693)+.53*n(x*.6,z*.3))+.75*ease(10,25,-z)
 }
 const grass=[0x568123,0x77a225,0x80a72b,0x638c24,0x95b133]
 land(0,-7.25,45,31,191,h,(x,z)=>{
   let d=Math.abs(x-path(z))
   if(d<.87+.139*sin(z*3.87))return d>.36&&d<.704?0xa0794f:0xc29b6b
   return pick(grass)
 },.76)
 for(let j=0;j<2;j++)land(0,-29-j*8,95,24,94,(x,z)=>{
   let f=ease(0,9,-z-17-j*8)
   return -2.4+f*(6.62+1.21*j+1.65*sin(x*.164+j*2+.072*z)+.62*cos(z*.471+x*.27)+.45*n(x*.6,z*.6))
 },()=>j?0x285257:0x325e4e)
 const grassSpots=[]
 for(let j=0;j<50500;j++){
   let x=R()*23-11,z=7-R()*23
   if(Math.abs(x-path(z))<.94)continue
   const k=ease(.91,2.27,Math.hypot(x,z))
   if(k<.1&&R()>.49)continue
   grassSpots.push({x,y:h(x,z)-.014,z,w:.022+R()*.018,h:.032+k*(.056+.161*R())})
 }
 grains(grassSpots,[0x537421,0x90a62c,0x7d982c,0x8db52a,0xb9ce43])
 function fir(x,y,z,k){
  const p=group(root,x,y,z);p.scale.setScalar(k)
  cyl(p,0x472d1c,0,.92,0,.038,.118,1.93,8)
  for(let j=0;j<6;j++){
    const o=cyl(p,[0x183f31,0x1d4935,0x235c46,0x236146,0x35704b,0x447a4a][j],0,1.03+j*.292,0,.014,.669-j*.081,.985,10)
    o.rotation.set(.055*R(),pi*R(),.065*R())
    if(z>-10)for(let l=0;l<12;l++){
      let t=l*pi/6+j*2.4,g=.45-j*.054
      let m=ball(p,j%2?0x235038:0x215044,g*sin(t),.754+j*.288,g*cos(t),g*.31,.092,g*.697,7)
      m.rotation.order='YXZ';m.rotation.set(.43,t,0)
    }
  }
 }
 for(let i=0;i<472;i++){
   let x=R()*42-21,z=-20*R()
   if(z>-8&&Math.abs(x)<4.86||Math.abs(x-path(z))<1.42||Math.abs(x)<4&&z>-12)continue
   fir(x,h(x,z)-.136,z,.37+R()*(z<-12?.65:1.04))
 }
 for(let [x,z,k] of [[3.07,-2.19,1.64],[3.74,-.61,1.21],[-4.59,-4.31,1.58],[-4.91,-1.3,1.15],[3.23,-6.96,.837]])fir(x,h(x,z),z,k)
 fence(2.01,4,.104,-1.398,7,h)
 fence(-3.54,4,-.054,-1.39,7,h)
 fence(-.62,-2.96,1.415,-.32,2,h)
 for(let i=0;i<164;i++){
   let z=4-R()*12,x=R()<.5?2.63+R()*1.41:-3.72-R()*1.283,r=.113+.495*R()
   stone(x,h(x,z),z,r,r*.67,r*.78,pick([0x73685b,0x79786a,0x767771,0x545950]))
 }
 for(let j=0;j<1250;j++){
   let x=R()*13-6.5,z=R()*15-10
   if(Math.abs(path(z)-x)<.93||Math.hypot(x,z)<1.48)continue
   const color=pick([0xfff5da,0xffeabb,0xec982c,0x6653ca,0xf56933,0xf6ce22])
   const y=h(x,z)+.159+R()*.187
   rod(root,0x537615,[x,h(x,z),z],[x,y,z],.006)
   if(color===0x6653ca){
     for(let k=0;k<8;k++)ball(root,k<4?0x4939ba:0x9366e3,x+.016*sin(3*k),y+.028*k,z,.043-.003*k,.035,.035,7)
   }else{
     for(let k=0;k<5;k++)ball(root,color,x+.029*cos(k*1.256),y,z+.03*sin(k*1.256),.032,.022,.031,7)
     ball(root,0xffa322,x,y+.018,z,.022,.019,.026,7)
   }
 }
 for(let i=0;i<366;i++){
  let z=5-14*R(),x=path(z)+R()*1.49-.754,r=.018+.064*R()
  stone(x,h(x,z),z,r,.015,r*.78,0x887358)
 }
 const cloud=shader(`void main(){
  float n=fbm(vec2(U.x*5.-time*.083,U.y*4.));
  float a=smoothstep(.32,.658,n)*sin(3.14159*U.y)*sin(3.14159*U.x);
  gl_FragColor=vec4(.874,.919,.967,.642*a);
 }`,{},{transparent:true,depthWrite:false})
 for(let i=0;i<5;i++)grid(root,cloud,2,2,(u,v)=>[(i-2)*11+(u-.5)*27,4.6+1.839*i%2.4+v*3.76,-22.43-1.54*i])
 const dust=motes(451,[0,1,-2],[10,3,12],.038,0xfffaad)
 return t=>dust(t)
}
