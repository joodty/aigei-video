import {T,pi,tau,sin,cos,sqrt,exp,pow,abs,max,min,V,clamp,mix,ease,setup} from './studio.js'
export function create(canvas,cfg){
 const {scene,cam,r,fx,loop,time,rnd,mat,lit,group,put,mesh,box,ball,cyl,ring,rod,line,grid,batch,point,lights,glow,shader,sky,target}=setup(canvas,cfg)
 const alt=cfg.variant==='alt'
 lights(0xfff5fa,0xcdb7bd,1.38,0xfff1cd,2.62,[-10,19,16],14,[0,0,7])
 fx.vignette.value=.32;fx.bloom.value=.12;fx.exposure.value=.94
 sky(`gl_FragColor=vec4(mix(vec3(.43,.86,1.),vec3(.105,.695,1.),smoothstep(-.16,.3,D.y)),1.);`)
 scene.fog=new T.FogExp2(0xade6ff,.017)
 const fur=mat(alt?0xf3b98c:0xfff3e7,20,0x343131),pink=0xff7c9b,eye=mat(0x351b35,88,0x765968),ivory=0xfff7c0,white=lit(0xffffff),berry=alt?0x48cbda:0xf63655,gold=mat(0xffaa04,32,0xffbd51),light=lit(0xffdd22,1.17)
 const bg=group()
 for(let i=0;i<36;i++){
   let x=(rnd()-.5)*50,z=-10-rnd()*13
   ball(bg,i%2?0x49c2ae:0x5a9ec5,x,-1,z,2+3*rnd(),1.7+3.3*rnd(),3)
   if(i%4===0)for(let j=-2;j<=2;j++)ball(bg,0xffffff,x+j*1.23,8+sin(x)*3,-18,1.6,2.29-.55*abs(j),1.4)
 }
 const water=mesh(scene,new T.PlaneGeometry(120,140),shader(`
 void main(){
 vec2 p=P.xz;
 float a=fbm(p*vec2(2.,5.)+time*.48),b=fbm(p*vec2(1.,8.)-time*.35);
 float f=abs(a-b);
 vec3 c=mix(vec3(.025,.37,.69),vec3(.024,.797,.76),.5+.5*sin(p.x*.86+a*4.+.6*p.y));
 c+=vec3(.43,.66,.79)*smoothstep(.29,.41,f);
 c+=vec3(.6,.56,.28)*smoothstep(.55,.89,noise2(p*vec2(5.,24.)+time))*smoothstep(.22,.35,f);
 c=mix(c,vec3(.26,.77,.98),smoothstep(9.,26.,length(cameraPosition-P)));
 gl_FragColor=vec4(c,1.);}`))
 water.rotation.x=-pi/2
 function petals(p,x,y,z,s,c){
   let g=group(p,x,y,z);g.scale.setScalar(s)
   for(let i=0;i<8;i++){
     let h=group(g);h.rotation.y=tau*i/8
     ball(h,c,.31,.042,0,.307,.136,.144,12).rotation.z=.36
   }
   ball(g,0xffac13,0,.117,0,.205,.186,.205,14);return g
 }
 for(let d of [-1,1])for(let i=0;i<40;i++){
   let x=d*(4.59+rnd()*2.05),z=i*.85-10
   ball(bg,0x88c51f,x,-.63,z,1.67,1.17,2.02,14)
   ball(bg,i%2?0x2ab766:0x68d223,x+.19,.35,z,.77,.25+rnd(),.87,12)
   let h=1+rnd()*1.55
   rod(bg,0x84ac0f,[x-d*.88,.15,z],[x-d*1.03,h,z],.042)
   ball(bg,i%3===0?0xe3862c:0xbd6632,x-d*1.03,h,z,.133,.397,.133,12)
   if(i%2===1)petals(bg,x-d*.91,.62,z,.68,i%3?0xfffcdd:pink)
   if(i%3===0){
     ball(bg,0x38bd76,x-d*1.88,.025,z,.78,.078,.66,14)
     petals(bg,x-d*1.88,.166,z,.81,0xff719a)
   }
 }
 for(let i=0;i<70;i++){
   const p=group(bg,(i%2?1:-1)*(2.35+rnd()*1.92),.008,rnd()*32-9)
   const size=.095+rnd()*.315
   ball(p,0x1ec575,0,0,0,size,.045,size*.95,14)
   ring(p,0x84eff0,0,0,0,size+.05,.012,22).rotation.x=pi/2
 }
 batch(bg)
 const positions=[-.72,.94,-.94,.77,-.69,.75,0],beats=[.68,1.81,2.94,4.07,5.2,6.33],flight=.816,step=2.32
 const pads=[],prizes=[],bursts=[]
 function star(parent,size){
   const g=group(parent);g.scale.setScalar(size)
   const path=new T.Shape()
   for(let i=0;i<10;i++){
       const pt=k=>{const a=k*pi/5,r=k%2?.601:1;return new T.Vector2(sin(a)*r,cos(a)*r)}
     const a=pt(i),b=pt((i+1)%10),c=pt((i+2)%10)
     const m=a.clone().lerp(b,.5),n=c.clone().lerp(b,.5)
     if(!i)path.moveTo(m.x,m.y)
     const p=b.clone().lerp(m,.383),q=b.clone().lerp(n,.383)
     path.lineTo(p.x,p.y);path.quadraticCurveTo(b.x,b.y,q.x,q.y);path.lineTo(n.x,n.y)
   }
   path.closePath()
   const geo=new T.ExtrudeGeometry(path,{depth:.23,bevelSegments:5,bevelSize:.108,bevelThickness:.118})
   mesh(g,geo,gold,0,0,-.115)
   mesh(g,new T.ShapeGeometry(path),light,0,0,.239)
   for(let s of [-1,1]){
     ball(g,eye,.23*s,.064,.25,.071,.131,.066)
     ball(g,white,.23*s-.019,.127,.31,.024)
     ball(g,pink,.37*s,-.078,.246,.081,.046,.012)
   }
   ball(g,white,-.139,.599,.252,.037,.065,.016).rotation.z=-.62
   line(g,eye,[[-.105,-.09,.25],[0,-.162,.258],[.105,-.09,.25]],.024)
   return g
 }
 for(let j=0;j<7;j++){
   const x=positions[j],z=j*step,g=group(scene,x,0,z),radius=j===6?1.45:1.09
   const rim=ring(scene,lit(0x9ffff6,.84),x,.013,z,radius+.032,.016)
   rim.rotation.x=pi/2
   const final=j===6
   const leafMat=new T.MeshPhongMaterial({color:final?0xffbe17:0x78d427,side:T.DoubleSide,specular:0x424210,shininess:22})
   leafMat.onBeforeCompile=sh=>{
     sh.vertexShader='varying vec2 leaf;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nleaf=uv;')
     sh.fragmentShader='varying vec2 leaf;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
       float v=leaf.y;
       float edge=smoothstep(.915,1.,v);
       float stripe=abs(fract(leaf.x*12.)-.5);
       diffuseColor.rgb*=mix(.75,1.18,smoothstep(.07,.78,v))*(.97+.04*cos(stripe*6.28));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.93,.22),.45*edge);
     `)
   }
   function blade(a,v,h=0){
      const w=v*radius*(1+.029*sin(a*5+j)+.017*sin(a*9))
      const edge=.078*sin(4*a+.43*j)+.029*sin(9*a+j)
      const y=.304+.027*v*v+v**4*(.037+edge)-.046*max(0,1-v*4)
      return [w*sin(a),y+h,w*cos(a)]
   }
   const angle=u=>.179+(tau-.358)*u
   grid(g,leafMat,144,24,(u,v)=>blade(angle(u),v))
   const band=final?0xf99121:0x20934a
   grid(g,band,144,9,(u,v)=>blade(angle(u),.935+.063*cos(v*1.78-.23),-.309*v-.002))
   line(g,final?0xffe151:0xb0ed45,Array.from({length:97},(_,k)=>blade(angle(k/96),.999,-.004)),.021,145)
   for(let k=0;k<=12;k++){
     const a=angle(k/12),ink=final?0xffdf68:0xb3df58
     line(g,ink,Array.from({length:11},(_,i)=>blade(a,.067+.089*i,.005)),.009,16)
     if(k===0||k===12)grid(g,band,24,1,(u,v)=>blade(a,u,-.277*v))
     else for(let m of [-1,1])for(let l of [.45,.699]){
       line(g,ink,Array.from({length:6},(_,i)=>blade(a+.033*m*i,l+.047*i,.002)),.004,8)
     }
   }
   for(let k=0;k<4;k++){
     let [x,y,z]=blade(3.943+.184*k,[.81,.739,.831,.77][k])
     const rad=[.061,.028,.039,.022][k]
     ball(g,mat(0x91e9df,48,0xc4ffff),x,y+.022,z,rad,.71*rad,rad,18)
     ball(g,white,x-.28*rad,y+.521*rad+.019,z+.32*rad,.211*rad)
   }
   if(j%2===0){
     const p=group(g,...blade(j===6?4.309:1.813,.833,.052))
     p.scale.setScalar(j===6?.386:.325)
     for(let i=0;i<15;i++){
        const a=group(p);a.rotation.y=tau*i/8+.26*(i>7)
        const q=group(a);q.rotation.z=i<8?.354:.91
        sculpt(q,i<8?0xfa5b8b:0xffabac,(x,y,z)=>[.329+.393*x,.134*y+.087*x*x,.183*z*(1-.42*x)],20,12)
     }
     ball(p,0xffbc24,0,.264,0,.204,.172,.205,16)
   }
   batch(g)
   g.rotation.y=pi+.37*sin(j)
   const ripple=ring(scene,lit(0xc0ffff),x,.022,z,1,.021);ripple.rotation.x=pi/2
   const splash=group(scene,x,.05,z)
   for(let k=0;k<14;k++){
     const a=tau*k/14;ball(splash,k%3?0x6afaff:ivory,sin(a),.28+rnd()*.54,cos(a),.064,.143,.064,10)
   }
   pads.push({g,ripple,splash,radius})
   if(j%2===0&&j){
     const prize=star(scene,.427)
     prizes.push({prize,j,x,z})
   }
 }
 const shade=mesh(scene,new T.CircleGeometry(1,48),shader(`void main(){gl_FragColor=vec4(.022,.074,.03,.53*pow(1.-smoothstep(.06,.51,length(U-.5)),1.3));}`,{},{transparent:true,depthWrite:false}))
 shade.rotation.x=-pi/2
 // Soft toy silhouette, narrower brow, full cheeks and a flat seating plane
 function soft(c,face=false){
   const m=new T.MeshPhongMaterial({color:c,shininess:11,specular:0x121011,side:T.DoubleSide})
   m.customProgramCacheKey=()=>String(face)
   m.onBeforeCompile=sh=>{
     sh.vertexShader='varying vec3 localPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
     sh.fragmentShader='varying vec3 localPos;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
       vec3 q=localPos;
       float fuzz=fract(sin(dot(floor(q*370.),vec3(12.17,69.317,32.76)))*32814.);
       diffuseColor.rgb*=.934+.119*fuzz;
       ${face?`
       vec2 d=(vec2(abs(q.x),q.y)-vec2(.497,-.206))/vec2(.222,.132);
       float blush=exp(-dot(d,d)*1.35)*smoothstep(.18,.43,q.z);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.205,.236),blush*.92);
       diffuseColor.rgb*=mix(vec3(.833,.51,.425),vec3(1.),smoothstep(-.756,-.455,q.y));
       `:''}
     `).replace('#include <opaque_fragment>',`
       float rim=1.-abs(dot(normalize(vViewPosition),normal));
       outgoingLight+=pow(max(0.,rim),3.3)*vec3(.44,.307,.235);
       #include <opaque_fragment>
     `)
   }
   return m
 }
 const plush=soft(alt?0xffc48e:0xfff4d9),cream=soft(0xfffae8),paw=soft(0xff8d92)
 const muzzle=0x582138,iris=mat(0x33111b,61,0x997984),clay=0xff933d
 // Smooth the closing seam on parametrically deformed ellipsoids.
 function sculpt(p,m,fn,n=56,h=34){
   let o=mesh(p,new T.SphereGeometry(1,n,h),m)
   const a=o.geometry.attributes.position
   for(let i=0;i<a.count;i++)a.setXYZ(i,...fn(a.getX(i),a.getY(i),a.getZ(i)))
   o.geometry.computeVertexNormals()
   const b=o.geometry.attributes.normal
   for(let j=0;j<=h;j++){
     let k=j*(n+1),v=V().fromBufferAttribute(b,k).add(V().fromBufferAttribute(b,k+n)).normalize()
     b.setXYZ(k,...v.toArray());b.setXYZ(k+n,...v.toArray())
   }
   return o
 }
 const rabbit=group(),torso=group(rabbit),head=group(torso,0,1.467,.016)
 sculpt(torso,plush,(x,y,z)=>[x*(.587-.088*y),.647+.66*y,z*(.497-.081*y)])
 ball(torso,cream,0,.544,.274,.436,.435,.269)
 sculpt(head,soft(alt?0xffc189:0xfff3db,true),(x,y,z)=>{
   const k=1+.092*exp(-((y+.316)**2)/.139)-.062*y
   return [.788*x*k,.694*y,.682*z*(1-.103*y)+.067*exp(-5*x*x-9*(y+.25)**2)*max(z,0)]
 },96,60)
 const ears=[],feet=[],arms=[],eyes=[]
 for(let s of [-1,1]){
   const ear=group(head,s*.369,.497,-.035)
   const earForm=(x,y,z)=>[.234*x*(1+.236*y)+s*.048*(1-y*y),.421+.591*y,.174*z+.12*y*y-.184*max(z,0)**5]
   sculpt(ear,plush,earForm)
   sculpt(ear,paw,(x,y,z)=>{
     const a=x*.609,b=y*.758+.046
     const [X,Y,Z]=earForm(a,b,sqrt(max(0,1-a*a-b*b)))
     return [X,Y,Z+.006+.013*z]
   })
   ears.push({ear,s})
   const e=group(head,s*.321,-.069,.649);eyes.push(e);e.rotation.y=s*.29
   ball(e,muzzle,0,.004,.004,.129,.163,.073,36)
   ball(e,iris,0,-.001,.029,.117,.148,.069,36)
   ball(e,0xac4c26,0,-.067,.073,.089,.067,.021)
   ball(e,mat(0x190d20,54,0x3c2933),0,.014,.073,.093,.121,.041)
   ball(e,white,-.039,.071,.112,.042)
   ball(e,white,.052,-.049,.109,.018)
   line(e,muzzle,[[-.11*s,.065,.047],[-.043*s,.151,.038],[.068*s,.145,.037],[.134*s,.089,.011]],.011,12)
   line(head,0xbd785e,[[s*.271,.201,.603],[s*.323,.231,.572],[s*.389,.222,.534]],.014,12)
   for(let j=0;j<3;j++){
     const x=.482+.056*j,y=-.198-.011*(j%2)
     const z=.702*sqrt(1-(x/.874)**2-(y/.699)**2)
     ball(head,0xffdbb9,s*x,y,z+.009,.015,.02,.012,14)
   }
   const foot=group(rabbit,.32*s,.148,.167);feet.push({foot,s})
   sculpt(foot,plush,(x,y,z)=>[x*(.256+.032*z),y*.201+.057-.051*z,z*.338],36,22)
   for(let k=-1;k<=1;k++)ball(foot,cream,.134*k,.009,.245-.024*abs(k),.119,.135,.119)
   ball(foot,paw,0,-.104,.211,.116,.054,.114)
   const arm=group(torso,.438*s,.865,.013);arms.push({arm,s})
   sculpt(arm,plush,(x,y,z)=>[s*(.203-.171*y)+x*(.169-.016*y),-.182+y*.252,.122+.181*z-.046*y],34,22)
   for(let k=-1;k<=1;k++)ball(arm,cream,(.357+k*.073)*s,-.391+.036*k,.179,.089,.093,.098)
   ball(arm,paw,.329*s,-.34,.301,.081,.058,.025)
 }
 for(let s of [-1,1])ball(head,cream,s*.081,-.218,.694,.132,.103,.066)
 const mouth=group(head,0,-.261,.747)
 ball(mouth,muzzle,0,0,0,.086,.082,.024)
 ball(mouth,paw,0,-.04,.017,.062,.037,.015)
 for(let s of [-1,1])line(head,muzzle,[[0,-.186,.759],[s*.032,-.239,.764],[s*.091,-.258,.762],[s*.142,-.218,.748]],.012,18)
 sculpt(head,mat(0xb13942,42,0x773f36),(x,y,z)=>[.067*x*(1+.51*y),-.153+.045*y,.768+.037*z],24,16)
 ball(head,0xffac9c,-.021,-.137,.801,.015,.009,.006)
 // Hand-shaped double wrap and trailing scarf with a raised seam
 const scarfRed=mat(berry,16,0x421523),edge=alt?0xc3f6ff:0xffb050
 for(let i=0;i<2;i++){
   const wrap=ring(torso,scarfRed,0,.913+.087*i,0,.506,.122,96)
   wrap.rotation.x=pi*.5;wrap.rotation.y=i?.124:-.083;wrap.scale.y=1.061
 }
 line(torso,edge,Array.from({length:31},(_,i)=>{let a=i*pi/30;return [.599*cos(a),.858+.052*cos(a),.637*sin(a)]}),.015)
 const bell=group(torso,0,.798,.614)
 ring(bell,gold,0,.117,0,.044,.018)
 ball(bell,mat(0xffbb19,46,0xffda84),0,0,0,.139)
 ring(bell,gold,0,-.008,0,.14,.011).rotation.x=pi/2
 ball(bell,muzzle,0,-.047,.128,.019,.021,.012)
 box(bell,muzzle,0,-.081,.109,.012,.062,.016)
 ball(bell,white,-.046,.052,.121,.023,.011,.011)
 let scarf=group(torso,.489,.919,-.214)
 ball(scarf,berry,.088,0,.051,.179,.153,.161)
 for(let j=0;j<2;j++){
   const flap=group(scarf);flap.rotation.z=j?.203:-.376
   const p=(u,v)=>[.051+u*(j?.926:.809)-.121*u**6*(1-abs(v)),.094*sin(5*u)+v*(.078+.081*u),-.036-j*.129+.073*cos(u*6)-.068*v*v]
   grid(flap,scarfRed,36,8,(u,v)=>p(u,2*v-1))
   for(let k of [.801,.873])line(flap,edge,[-1,-.5,0,.5,1].map(v=>p(k,v)),.014)
 }
 const clip=group(head,-.437,.491,.374);clip.rotation.z=.785
 sculpt(clip,mat(0xff7113,25,0xffa431),(x,y,z)=>[x*(.153+.086*y),.242*y,z*(.137+.065*y)],36,22)
 for(let i=0;i<3;i++){
   const leaf=group(clip,0,.199,0);leaf.rotation.z=(i-1)*.786
   sculpt(leaf,i===1?0x39bc42:0x65d83e,(x,y,z)=>[.077*x,.122+.151*y,.063*z],20,14)
   rod(leaf,0xccf258,[0,.014,.059],[0,.153,.061],.009,.003)
   const s=i%2===0?-1:1
   line(clip,0xffb14a,[[s*.124,.106-.078*i,.061],[s*.094,.122-.078*i,.126],[s*.036,.116-.078*i,.137]],.012,9)
 }
 for(let j=0;j<3;j++){
   const tuft=group(head,.043+.081*j,.572,.259);tuft.rotation.z=-.46+.4*j
   sculpt(tuft,cream,(x,y,z)=>[.077*x-.059*y,.09*y,.13*z-.056*y],24,16)
 }
 const crown=group(head,0,1.04,.27)
 for(let j=0;j<3;j++){const s=star(crown,.206);s.position.set((j-1)*.509,j===1?.266:0,0)}
 for(let j=0;j<96;j++){
   const big=j>=45
   const o=box(scene,[pink,0xfea510,0x4acfeb,0xa261f0,0xfff464][j%5],0,0,0,.073,.192,.04)
   bursts.push({o,i:big?2:j%3,a:rnd()*tau,v:rnd(),b:rnd()})
 }
 return loop(t=>{
   let x=positions[0],z=0,y=0,squash=0,f=0,dir=0
   for(let i=0;i<6;i++){
     const u=clamp((t-beats[i])/flight),jump=4*u*(1-u)
     z+=u*step;x+=u*(positions[i+1]-positions[i]);y+=jump*(i===5?1.67:1.34)
     dir+=(positions[i+1]-positions[i])*jump*.155;f+=jump
     squash+=exp(-pow((t-beats[i]+.102)/.098,2))+.91*exp(-pow((t-beats[i]-flight-.05)/.103,2))
   }
   const end=ease(7.16,7.64,t)
   const hit=Math.round(z/step),dt=t-(hit?beats[hit-1]+flight:-1)
   const offset=-.096*(dt>0?exp(-dt*5):0)*sin(dt*18)+.012*sin(hit+t*3)
   rabbit.position.set(x,.315+y+offset*max(0,1-y),z)
   shade.position.set(x,.347+offset*max(0,1-y),z)
   shade.scale.set(1.01,.71,1).multiplyScalar(max(.001,1-.86*y))
   shade.visible=y<.65
   rabbit.rotation.y=dir+sin(t*3)*.072;rabbit.rotation.z=-.29*dir
   torso.scale.set(1+squash*.083,1-squash*.189+.035*sin(6*t)+.055*f,1+squash*.1)
   head.rotation.z=sin(t*4)*.074;head.rotation.x=-.208+f*.142-end*.046
   for(let {s,ear} of ears){ear.rotation.z=-s*(.234+.222*f+.23*squash+.085*sin(t*9));ear.rotation.x=-f*.67+sin(t*7)*.147}
   for(let {s,foot} of feet)foot.rotation.x=-f*(.48+.26*s)
   for(let {s,arm} of arms){
     arm.position.x=s*(.445+.113*f+.139*end)
     arm.position.z=.082+.127*(f+end)
     arm.rotation.z=s*(.255+.879*f+end*(.958+.187*sin(t*14)))
   }
   for(let e of eyes)e.scale.y=1-.96*pow(max(0,cos(t*3.6-1)),85)
   mouth.scale.y=.29+.86*max(f,end);scarf.rotation.x=f*.42
   crown.scale.setScalar(.0001+end+.28*sin(pi*end));crown.position.y=1.657+.057*sin(t*8)
   pads.forEach(({g,ripple,splash,radius},j)=>{
     let dt=t-(j?beats[j-1]+flight:-1),a=dt>0?exp(-dt*5):0
     g.position.y=-.096*a*sin(dt*18)+.012*sin(j+t*3)
     ripple.scale.setScalar(radius+.12+max(0,dt)*1.56);ripple.visible=dt>=0&&dt<.58
     splash.visible=dt>=0&&dt<.476
     const q=clamp(dt/.476);splash.scale.set(radius+.81*q,max(.001,4*q*(1-q)),radius+.81*q)
   })
   prizes.forEach(({prize,j,x,z})=>{
      const dt=t-beats[j-1]-.431
      prize.visible=dt<.1&&dt>-1.24
      const reach=ease(-.376,.035,dt);prize.position.set(x+(positions[j-1]-x)*reach*.37,1.01+.126*sin(t*5)+reach*1.23,z-.83*reach)
      prize.rotation.y=sin(5*t)*.59
      prize.scale.setScalar(.001+.391*ease(-1.24,-.93,dt)*(1-ease(0,.099,dt)))
   })
   for(let {o,i,a,v,b} of bursts){
     const p=prizes[i],dt=t-beats[p.j-1]-.429
     o.visible=dt>=0&&dt<1.2
     o.position.set(p.x+(positions[p.j-1]-p.x)*.37+sin(a)*dt*(3.2+v*3.49),2.024+(4.12+3.9*b)*dt-8.9*dt*dt,p.z-.4+cos(a)*dt*1.49)
     o.rotation.set(dt*7+a,a+dt*12,a+dt*5)
     o.scale.set(.079,.158,.036).multiplyScalar(ease(0,.083,dt)*(1-ease(.73,1.2,dt)))
   }
   const track=mix(clamp((t-.39)/6.87)*step*6,z,.47)
   cam.position.set(1.62*cos(.71*t),5.99-.97*end,track+8.88-end*1.42)
   cam.lookAt(x*.42,1.55+.45*f,track)
 })
}
