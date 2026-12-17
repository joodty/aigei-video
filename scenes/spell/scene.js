import {T,pi,tau,sin,cos,sqrt,exp,pow,abs,max,min,V,clamp,mix,ease,setup} from './studio.js'
export function create(canvas,cfg){
 const {scene,cam,r,fx,loop,time,rnd,mat,lit,group,put,mesh,box,ball,cyl,ring,rod,line,grid,batch,point,lights,glow,shader,sky,target}=setup(canvas,cfg)
 const alt=cfg.variant==='alt'
 lights(0x88baff,0x90208d,.83,0xbee2ff,2.78,[-8,18,-15],13)
 scene.fog=new T.FogExp2(0x38276b,.024)
 const cyan=alt?0xbd74ff:0x19efff,hot=alt?0xff4f15:0xff3305
 const ice=lit(cyan,2.34),fire=lit(hot,3.78),amber=lit(0xff9224,2.4),sun=lit(0xfff3af,3),frost=lit(0xc5ffff,3),gold=mat(0xe2a248,48,0xb57743),brass=mat(0x845533,38,0x8c5c34),armor=mat(0x24203c,42,0x755690),obs=mat(0x0e091c,32,0x696598),pearl=0xe3dfef,robe=alt?0x603796:0x175698
 const oct=new T.OctahedronGeometry(1),rock=new T.DodecahedronGeometry(1)
 function gem(p,m,x,y,z,a,b=a,c=a,g=oct){const o=mesh(p,g,m,x,y,z);o.scale.set(a,b,c);return o}
 sky(`
 vec2 u=vec2(atan(D.x,-D.z),D.y);
 float n=fbm(u*vec2(6.,8.)+fbm(u*7.)*2.);
 vec3 c=mix(vec3(.104,.019,.183),vec3(.009,.005,.046),smoothstep(-.15,.28,D.y));
 c+=vec3(.18,.044,.29)*pow(n,2.)+vec3(.031,.071,.27)*smoothstep(.48,.71,n);
 vec2 q=u*222.;
 c+=smoothstep(.95,1.,noise2(floor(q)+.5))*vec3(1.,.9,2.)*exp(-length(fract(q)-.5)*14.);
 gl_FragColor=vec4(c,1.);`)
 const bg=group()
 const moon=group(scene,-6,14,-43)
 ball(moon,lit(0xff9352,.63),0,0,0,6.9,6.9,.4,60)
 ball(moon,lit(0x200933),-.32,.46,.47,6.67,6.67,.415,60)
 glow(moon,0xff6236,0,0,-.19,26,.61)
 for(let i=0;i<160;i++){
   const x=(rnd()-.5)*65,z=-13-rnd()*27,h=rnd()*14
   gem(bg,armor,x,-4,z,1.31,h,1.58).rotation.z=(rnd()-.5)*.53
   if(i%5===0)gem(bg,brass,x,3+7*rnd(),z,.271,.51,.346,rock)
 }
 for(let s of [-1,1])for(let i=0;i<8;i++){
   const x=s*(4.61+i*.49),z=3.5-2.85*i,h=4.41+4.67*rnd(),p=group(bg,x,-1.17,z)
   p.rotation.z=-s*rnd()*.164
   cyl(p,armor,0,h*.5,0,.371,.599,h,8)
   for(let y of [.37,1.1,h-.72,h-.39,h])cyl(p,brass,0,y,0,.58,.62,.158,8)
   for(let j=0;j<8;j++){
     const a=j*pi/4
     rod(p,gold,[.549*sin(a),.64,.549*cos(a)],[.378*sin(a),h,.378*cos(a)],.024)
   }
   gem(p,fire,0,h+.786,0,.27,.637,.27);glow(p,hot,0,h+.776,.198,2.34,.71)
   for(let d of [-1,1])rod(p,brass,[d*.371,h-.49,0],[d*.71,h+.967,0],.136,.014)
 }
 const floor=group(bg,0,0,-.61)
 cyl(floor,0x28203d,0,-.477,0,6,5.54,.92,64)
 for(let i=0;i<34;i++){
   let g=group(floor);g.rotation.y=i*tau/34
   for(let j=0;j<4;j++){
     let a=1.39+j*1.12
     grid(g,(j+i)%2?0x443e5b:0x373450,4,1,(u,v)=>[(a+v*1.074)*sin(u*.179),0,(a+v*1.074)*cos(u*.179)])
   }
   box(g,gold,0,.011,5.67,.043,.021,.37)
   gem(g,brass,0,.015,4.89,.206,.02,.47)
 }
 for(let a of [1.35,2.5,3.63,4.75,5.97])ring(floor,brass,0,.009,0,a,.028,96).rotation.x=pi/2
 batch(bg)
 function sigil(p,m,inner){
   const g=group(p)
   for(let a of [.39,.74,.955,1])ring(g,m,0,0,0,a,a===1?.013:.005,96)
   for(let i=0;i<36;i++){
     const b=group(g);b.rotation.z=tau*i/36
     box(b,m,0,.844,0,.009,i%3?.073:.18,.011)
     if(i%3===0){
       gem(b,inner,0,.847,0,.036,.069,.013)
       rod(b,m,[0,.726,0],[.366,.343,0],.006)
       rod(b,m,[0,.726,0],[-.366,.343,0],.006)
     }
     if(i%6===0){
       ring(b,m,0,.991,0,.092,.008,24)
       gem(b,m,0,1.147,0,.054,.164,.022)
       line(b,m,[[-.107,.935,0],[0,1.08,0],[.107,.935,0]],.008,9)
     }
   }
   batch(g);return g
 }
 const enemy=group(scene,0,4.78,-4.88),mask=group(enemy),hands=[]
 const halo=sigil(enemy,fire,amber);halo.position.z=-1.135
 const back=group(enemy);ring(back,brass,0,.29,-.631,2.086,.107,12)
 for(let i=0;i<12;i++){
   const p=group(back);p.rotation.z=i*pi/6
   gem(p,brass,0,2.46,-.86,.307,.811,.146)
   gem(p,fire,0,2.417,-.704,.101,.363,.099)
 }
 // Embossed shell plates. Coordinates follow the curve of the mask.
 const bronze=mat(0xc27333,35,0xf6b05e),rim=mat(0xffce78,45,0xffffff),steel=mat(0x373652,44,0x8486b3),blueSteel=mat(0x1b1a32,56,0x6677a8)
 const key=put(scene,new T.DirectionalLight(0xffdfad,1.01),-6,10,9)
 const fill=put(scene,new T.DirectionalLight(0x9394ff,.806),6,1,7)
 function strip(p,m,nodes,r,depth=1,steps=24,side=12){
   const c=new T.CatmullRomCurve3(nodes.map(a=>V(...a)))
   const frames=c.computeFrenetFrames(steps,false)
   return grid(p,m,side,steps,(u,v)=>{
     const j=Math.round(v*steps),a=u*tau,pt=c.getPointAt(v),w=r(v)
     return pt.addScaledVector(frames.normals[j],w*sin(a)).addScaledVector(frames.binormals[j],w*cos(a)*depth).toArray()
   })
 }
 function plate(p,m,pts,h,bevel=.022,edge=bronze){
   const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
   path.closePath()
   const geo=new T.ExtrudeGeometry(path,{depth:.074,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3})
   const att=geo.attributes.position
   for(let i=0;i<att.count;i++)att.setZ(i,att.getZ(i)+h-.216*att.getX(i)**2)
   geo.computeVertexNormals()
   const o=mesh(p,geo,m);o.material=[mat(m),mat(edge)]
   return o
 }
 const joints=[]
 const crimson=lit(0xf43e0a,1.23)
 ball(mask,obs,0,.343,.23,1.31,1.584,.942)
 // Serrated bronze diadem and the vented lower jaw
 plate(mask,blueSteel,[[-.98,.38],[-1.05,-.52],[-.438,-1.332],[0,-1.525],[.438,-1.332],[1.05,-.52],[.98,.38]],1.109,.055)
 for(let s of [-1,1]){
   const cheek=group(mask);cheek.scale.x=s
   plate(cheek,steel,[[.09,1.19],[.42,1.87],[1.307,1.508],[1.62,1.79],[1.42,.73],[1.04,.54],[.26,.226]],1.104,.054)
   plate(cheek,bronze,[[.184,.367],[.246,.65],[1.32,1.042],[1.59,1.49],[1.339,.784],[.304,.241]],1.263,.033,rim)
   plate(cheek,blueSteel,[[.14,.202],[1.24,.773],[1.101,.05],[.364,-.197]],1.231,.021)
   plate(cheek,fire,[[.257,.166],[1.037,.556],[.794,.208],[.397,.086]],1.346,.02,crimson)
   plate(cheek,sun,[[.297,.156],[.92,.456],[.701,.212],[.399,.122]],1.443,.008,amber)
   glow(cheek,hot,.61,.288,1.547,1.734,1.45)
   plate(cheek,steel,[[.215,-.07],[.96,.103],[1.379,.554],[1.23,-.26],[.655,-.888],[.555,-.373]],1.23,.043)
   plate(cheek,bronze,[[.62,-.348],[1.16,.051],[.85,-.621],[.474,-1.423]],1.312,.021,rim)
   plate(cheek,steel,[[.14,-.949],[.463,-.731],[.382,-1.251],[.026,-1.575]],1.26,.031)
   for(let j=0;j<4;j++){
     let x=.138+.111*j
     rod(cheek,brass,[x,-.49+.044*j,1.364],[x*.774,-1.184+.086*j,1.364],.051,.023)
     rod(cheek,crimson,[x+.047,-.544+.047*j,1.316],[x*.774+.035,-1.009+.073*j,1.316],.014,.007)
   }
   for(let j=0;j<3;j++){
     let g=group(cheek,1.047,.399-j*.373,.146-j*.068)
     g.rotation.z=-.481-.46*j
     strip(g,blueSteel,[[0,0,0],[.201,.738,0],[.288,1.37,-.296],[.189,1.748,-.766]],v=>.013+.347*(1-v*v),.67,27,8)
     line(g,bronze,[[.141,.376,.313],[.333,.856,.216],[.379,1.211,-.036],[.321,1.573,-.426]],.033)
     gem(g,fire,.251,.859,.228,.056,.301,.047).rotation.x=-.49
   }
   const horns=[[.758,1.184,.23],[1.325,1.501,.084],[1.73,1.992,-.134],[1.763,2.494,-.319],[1.469,2.987,-.419],[1.295,3.299,-.308]]
   strip(cheek,bronze,horns,v=>.006+.42*(1-v)**.8*(1+.071*sin(28*pi*v)),.9,96,16)
   const spine=new T.CatmullRomCurve3(horns.map(q=>V(...q)))
   for(let j=1;j<13;j++){
      const u=j/14
      let o=ring(cheek,j%4?brass:rim,...spine.getPointAt(u).toArray(),.008+.414*(1-u)**.8,.015+(1-u)*.023,24)
      o.quaternion.setFromUnitVectors(V(0,0,1),spine.getTangentAt(u))
   }
   for(let j=0;j<3;j++)ball(cheek,rim,.42+j*.264,.846+j*.14,1.297-(.42+j*.264)**2*.216,.044)
   // Separate palm, knuckles, middle segments and curling talons
   const hand=group(enemy,s*2.34,-1.65,.869);hands.push({hand,s})
   box(hand,blueSteel,0,-.066,.047,1.273,1.162,.778,.208)
   cyl(hand,brass,0,-.704,-.03,.534,.383,.377,12)
   for(let j=0;j<3;j++)cyl(hand,j===1?fire:bronze,0,-.621-j*.102,-.029,.54-j*.029,.51-j*.029,.068,12)
   for(let j=0;j<3;j++)ring(hand,[bronze,brass,rim][j],0,-.055,.441+j*.031,.47-j*.064,.038,12)
   gem(hand,fire,0,-.05,.55,.246,.314,.108)
   ball(hand,sun,0,-.05,.637,.08,.171,.03)
   glow(hand,hot,0,-.05,.695,1.47,1.22)
   for(let j=0;j<5;j++){
     const thumb=j===4,d=(j-1.5)*.314
     const f=group(hand,thumb?-.61*s:d,thumb?-.21:.397,.101)
     f.rotation.z=thumb?s*.92:-d*.43
     f.scale.setScalar(thumb?.967:1.11-.151*abs(j-1.27))
     const b=group(f,0,.426,0),tip=group(b,0,.298,0)
     for(let [seg,len] of [[f,.426],[b,.298]]){
       ball(seg,bronze,0,0,0,.141,.141,.166,16)
       box(seg,steel,0,len*.52,0,.257,len*.928,.305,.069)
       box(seg,bronze,0,len*.484,.132,.181,len*.664,.063,.026)
       box(seg,crimson,0,len*.484,.171,.043,len*.452,.021,.008)
     }
     strip(tip,rim,[[0,0,0],[0,.202,.058],[0,.346,.234]],v=>.007+.151*(1-v),.84,13,8)
     joints.push({f,b,tip,j})
   }
 }
 plate(mask,bronze,[[0,2.217],[-.382,1.36],[-.092,.437],[-.154,-.279],[0,-.573],[.154,-.279],[.092,.437],[.382,1.36]],1.351,.049,rim)
 plate(mask,obs,[[0,1.951],[-.224,1.304],[0,.738],[.224,1.304]],1.505,.031)
 gem(mask,fire,0,1.317,1.591,.152,.474,.177)
 gem(mask,sun,0,1.349,1.748,.037,.202,.05)
 glow(mask,hot,0,1.33,1.784,1.457,1.691)
 const caster=group(scene,-.552,.01,2.31),body=group(caster)
 const magic=sigil(scene,ice,frost);magic.position.set(-.547,.068,2.31);magic.rotation.x=-pi/2
 for(let s of [-1,1]){
   let knee=[.208*s,.429,.038*s],shoe=[.352*s,.122,s*.187]
   rod(caster,obs,shoe,knee,.094,.101)
   rod(caster,robe,knee,[s*.166,.832,0],.117,.155)
   ball(caster,obs,shoe[0],.094,shoe[2]-.073,.126,.097,.203)
   rod(caster,gold,[s*.329,.163,s*.16],[s*.31,.218,s*.143],.111)
 }
 cyl(body,robe,0,1.077,0,.258,.201,.661,12)
 cyl(body,gold,0,.901,0,.227,.267,.101,12)
 cyl(body,obs,0,.718,0,.208,.344,.377,12)
 const velvet=new T.MeshPhongMaterial({color:robe,shininess:21,specular:0x426288,side:T.DoubleSide})
 velvet.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec2 fabric;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfabric=uv;')
   sh.fragmentShader='varying vec2 fabric;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
     float v=fabric.y,x=abs(fabric.x-.5),b=abs(v-.462);
     diffuseColor.rgb*=mix(.38,1.39,v)*(.81+.19*cos(fabric.x*25.1327));
     float l=x+.5*b;
     float arc=length(vec2(x*1.26,v-.462));
     float border=min(abs(x-.459),abs(v-.943));
     float stitch=abs(fract(fabric.x*12.)-.5);
     float g=min(min(abs(l-.133),abs(l-.104)),min(abs(arc-.125),abs(arc-.163)));
     g=min(g,abs(v-.907+.1*stitch));
     g=min(g,abs(x-.045*(1.-v))+.119*step(.46,v));
     g=min(g,abs(v-.008*abs(sin(fabric.x*50.27))-.979));
     float star=min(x*.73+b*.33,x*.49+b*1.48);
     float d=min(min(border,g),star-.038);
     float aa=clamp(fwidth(d)*.74,.002,.015);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.614,.192),1.-smoothstep(.006-aa,.006+aa,d));
     if(x<.008 && b>.26)diffuseColor.rgb=vec3(.064,.51,.72);
   `)
 }
 const cloth=grid(body,velvet,48,36,(u,v)=>[u-.5,1.456-v,.19])
 cloth.frustumCulled=false
 const head=group(body,0,1.707,0)
 const hair=mat(0xffecd1,29,0x66514b),silk=mat(0xc9b1ae,32,0x64515c)
 ball(head,silk,0,.014,-.058,.302,.325,.307,40)
 // Overlapping swept hair locks, an openwork circlet and two pauldrons
 for(let side of [-1,1]){
   const p=group(head);p.scale.x=side
   for(let i=0;i<8;i++){
     const a=.07+i*.199,x=.29*sin(a),z=.291*cos(a)
     strip(p,i%3===1?silk:hair,[[.019*i,.325-.011*i,-.12],[x*.91,.276-.009*i,z*.81],[x*1.09,.115,z+.023],[x*.749,.015-.028*i,z*.639+.151],[x*.315,-.09-.023*i,.353]],v=>.004+.079*sin(pi*v)**.67,.731)
   }
   for(let i=0;i<3;i++)strip(p,i?hair:silk,[[.252,.122,.053],[.269,-.11,.106+i*.049],[.245,-.261,.267],[.166,-.49,.38+i*.032],[.212,-.585-i*.045,.438]],v=>.003+.071*sin(pi*v)**.65,.655)
   for(let i=0;i<3;i++)strip(p,i===1?rim:gold,[[.118,.062,.329],[.282,.101+i*.023,.195],[.376+i*.037,.195+i*.038,.164],[.388+i*.065,.482-i*.104,.111]],v=>.004+.039*sin(pi*v),.52)
   line(p,gold,[[.308,.119,.089],[.239,.082,.247],[.079,.045,.332],[0,-.023,.369]],.023)
   for(let i=0;i<5;i++){
     const k=i*.176
     ball(p,rim,.253*cos(k),.063-.068*k,.238+.124*sin(k),.021)
   }
   const pad=group(body,.312*side,1.359,.008);pad.scale.x=side;pad.rotation.z=-.207*side
   for(let j=0;j<3;j++){
     const q=group(pad,j*.075,.073-j*.074,.028-j*.017)
     q.rotation.z=.267-j*.166
     ball(q,blueSteel,.05,0,0,.189,.099,.196)
     const o=ring(q,rim,.054,.003,0,.189,.017);o.rotation.x=pi/2
     gem(q,gold,.159,.042,.074,.174,.059,.085)
   }
   strip(pad,gold,[[.053,.111,0],[.196,.164,.026],[.338,.26,-.052]],v=>.002+.081*(1-v),.55)
   gem(pad,ice,.103,.038,.186,.046,.087,.033)
   for(let i=0;i<3;i++)line(pad,gold,[[.106,.11,.049],[.19+i*.049,.141,.106],[.29+i*.051,.217-i*.048,.083]],.012)
 }
 for(let j=0;j<12;j++){
   const y=.018-j*.042,z=.356+.012*j
   ball(head,j%3?hair:silk,.035*cos(j*pi),y,z,.065,.081,.058,18).rotation.z=cos(pi*j)*.764
 }
 ring(head,gold,0,-.035,.406,.109,.02,8)
 gem(head,ice,0,-.035,.427,.058,.121,.05)
 gem(head,gold,0,-.458,.497,.079,.083,.069)
 gem(head,ice,0,-.527,.501,.039,.084,.043)
 const staff=group(body,.764,1.17,-.121)
 rod(staff,blueSteel,[0,-1.047,0],[0,.92,0],.043)
 for(let j=-6;j<6;j++)cyl(staff,abs(j)%3?gold:rim,0,.14*j,0,.042,.063,.043,12)
 gem(staff,gold,0,-1.012,0,.093,.162,.089)
 gem(staff,ice,0,-1.057,.08,.031,.078,.036)
 for(let s of [-1,1]){
   strip(staff,gold,[[0,.503,0],[s*.141,.816,.022],[s*.318,1.093,0],[s*.264,1.361,.015],[s*.15,1.527,.009]],v=>.009+.055*sin(pi*v),.69)
   strip(staff,rim,[[0,.739,0],[s*.231,.915,.012],[s*.326,1.203,.019],[s*.438,1.298,-.036]],v=>.002+.038*sin(pi*v),.74)
   line(staff,ice,[[0,.76,.065],[s*.192,.921,.082],[s*.293,1.156,.059]],.012)
 }
 const jewelRing=group(staff,0,1.178,.037)
 ring(jewelRing,rim,0,0,0,.248,.015,32)
 for(let i=0;i<8;i++){
   const p=group(jewelRing);p.rotation.z=i*pi/4
   gem(p,rim,0,.254,0,.034,.079,.043)
 }
 gem(staff,ice,0,1.173,0,.129,.244,.111)
 gem(staff,frost,0,1.168,.107,.032,.118,.012)
 const jewel=glow(staff,cyan,0,1.137,.122,.882,1.08)
 const left=group(body,-.292,1.351,0)
 rod(left,robe,[0,0,0],[-.314,-.215,-.264],.116,.123)
 rod(left,blueSteel,[-.314,-.215,-.264],[-.546,-.198,-.551],.124,.074)
 rod(left,gold,[-.333,-.215,-.287],[-.369,-.215,-.334],.127,.132)
 rod(left,gold,[-.492,-.198,-.482],[-.521,-.198,-.518],.103,.091)
 ball(left,pearl,-.59,-.19,-.59,.089)
 for(let k=0;k<4;k++)rod(left,pearl,[-.58-k*.025,-.161,-.603],[-.611-k*.043,-.106,-.669],.021,.019)
 const arm=cyl(body,robe,0,0,0,.097,.124,1)
 const cuff=group(arm);cyl(cuff,blueSteel,0,.217,0,1.059,1.197,.387,12)
 for(let i=0;i<2;i++)cyl(cuff,rim,0,.052+.309*i,0,1.22,1.23,.066,12)
 ball(staff,gold,0,0,0,.098)
 for(let i=0;i<4;i++)ball(staff,brass,.066,.065-i*.04,.023,.061,.023,.074,12)
 const shield=group(scene,0,2.434,.578);shield.rotation.x=.46
 const disc=sigil(shield,ice,frost)
 const barrier=mesh(shield,new T.CircleGeometry(1,84),shader(`
 void main(){
 vec2 q=(U-.5)*2.;float f=length(q);
 float b=.11+.44*pow(f,5.)+.18*smoothstep(.73,.81,noise2(q*18.+time));
 gl_FragColor=vec4(.025,.77,1.,b);}`,{},{transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 const blast=group(),orb=group(blast)
 ball(orb,sun,0,0,0,.578)
 for(let j=0;j<5;j++){
    let o=ring(orb,j%2?fire:amber,0,0,0,.73+.038*j,.056)
    o.rotation.set(j*2.09,j*.66,j)
 }
 glow(orb,hot,0,0,.64,5.8,2.29);glow(orb,0xffae33,0,0,.64,5.16,2.32,.072)
 const redLight=point(scene,hot,0,0,0,15,11),coldLight=point(scene,cyan,0,2,1,3,9)
 const ray=group(),from=V(0,2.434,.578),to=V(0,4.971,-3.554)
 const len=from.distanceTo(to)
 ray.position.copy(from);ray.quaternion.setFromUnitVectors(V(0,1,0),to.clone().sub(from).normalize())
 cyl(ray,frost,0,len/2,0,.157,.098,len)
 for(let j=0;j<5;j++){
   const path=[]
   for(let k=0;k<=26;k++){
     const a=j*tau/5+k*.71,r=.047+.246*sin(k*pi/26)
     path.push([r*cos(a),k*len/26,r*sin(a)])
   }
   line(ray,ice,path,.023,54)
 }
 const hit=group(scene,...to.toArray())
 glow(hit,cyan,0,0,.22,9.3,2.81);glow(hit,0xfffaff,0,0,.246,11.23,2.31,.058)
 const waves=[],debris=[],stars=[]
 for(let i=0;i<3;i++){
   const p=ring(scene,i===1?frost:ice,0,0,0,1,.016,96)
   waves.push(p)
 }
 for(let i=0;i<190;i++){
   const kind=i<68?0:1
   let o=gem(scene,i%5===0?brass:kind?i%3?ice:frost:amber,0,0,0,1)
   debris.push({kind,o,a:rnd()*tau,v:rnd(),h:rnd(),k:rnd()})
 }
 for(let i=0;i<184;i++){
   const o=gem(scene,i%3?amber:ice,rnd()*12-6,0,rnd()*11-6,.013,.036,.014)
   stars.push({o,y:rnd()*10,v:rnd()})
 }
 const prize=group(scene,0,4.64,-3.77)
 const gemCore=group(prize)
 gem(gemCore,new T.MeshPhongMaterial({color:0xffac25,emissive:0x884100,shininess:38,specular:0xfaffbe}),0,0,0,.419,.733,.419)
 for(let i=0;i<4;i++){
   const h=group(gemCore);h.rotation.y=i*pi/2
   line(h,sun,[[0,.733,0],[0,0,.431],[0,-.733,0]],.021)
   gem(h,amber,0,0,.42,.115,.281,.091)
 }
 const seal=sigil(prize,amber,sun)
 seal.position.z=-.45
 glow(prize,0xff761c,0,0,.06,4.27,1.12)
 const orbiters=[]
 for(let i=0;i<8;i++){
    const p=group(prize);p.rotation.z=i*pi*.25
    gem(p,gold,0,1.39,0,.096,.279,.081)
    gem(p,sun,0,1.39,.089,.059,.099,.029)
    orbiters.push(p)
 }
 fx.bloom.value=.36
 return loop(t=>{
   const charge=ease(.16,1.791,t),cast=ease(1.81,2.56,t),block=ease(1.39,2.37,t),counter=ease(3.15,4.89,t),fly=ease(3.11,4.66,t)-ease(5.9,7.41,t)
   const impact=exp(-abs(t-2.56)*9),kill=exp(-abs(t-5.31)*6.9),gone=ease(5.31,5.87,t)
   const flicker=1+.043*sin(t*39)
   enemy.position.y=4.82+.15*sin(2*t)+.38*gone
   mask.rotation.x=.157*charge-.41*cast+.39*gone
   enemy.scale.setScalar(1-.999*gone)
   enemy.visible=t<5.88
   halo.rotation.z=.23*t;halo.scale.setScalar(2.27+.155*charge)
   for(let {hand,s} of hands){
     hand.position.set(s*(2.22-charge*.738+cast*.639),-1.84+.85*charge-.73*cast+.134*sin(t*4),1.46+.58*charge)
     hand.rotation.set(-.319+.716*cast,0,s*(.57-.27*cast))
   }
   for(const {f,b,tip,j} of joints){
     const bend=.11+.574*charge-.453*cast+.066*sin(t*3.27+j)
     f.rotation.x=.188+.12*bend
     b.rotation.x=.289+bend;tip.rotation.x=.41+.72*bend
   }
   const flame=(.018+.895*charge)*(1-ease(2.54,2.84,t))
   blast.position.set(.169*sin(pi*cast),mix(3.871,2.654,cast),mix(-2.823,.097,cast))
   blast.visible=flame>.047;blast.scale.setScalar(.001+flame*flicker)
   orb.rotation.set(3*t,6*t,t*2.2);redLight.position.copy(blast.position);redLight.intensity=flame*16
   caster.position.y=.021+.734*fly
   body.rotation.x=-.179*block+counter*.24+.167*impact
   staff.position.y=1.14+.171*block+.335*fly;staff.rotation.x=-.421*block-.271*fly
   staff.rotation.z=- .239+.331*(counter-ease(6.1,7.169,t))
   const elbow=V(.31,1.365,0)
   arm.position.copy(elbow).lerp(staff.position,.5);arm.scale.y=elbow.distanceTo(staff.position)
   arm.quaternion.setFromUnitVectors(V(0,1,0),staff.position.clone().sub(elbow).normalize())
   left.rotation.x=.923*(block-ease(6.09,7.319,t)*.88)
   jewel.material.opacity=.91+.73*fly
   jewelRing.rotation.z=t*.61+counter*2.82
   head.rotation.z=.069*sin(2.2*t)
   head.rotation.x=.09+.081*block-.119*impact
   const pos=cloth.geometry.attributes.position
   for(let j=0;j<=36;j++)for(let i=0;i<=48;i++){
     const u=i/48,v=j/36,q=u-.5
     const x=q*(.59+v*.818)+.199*v*v*sin(3*t+v*4)
     const y=1.415-v*(1.208-.195*fly)+v*(.079*sin(4*u*pi+t*4)+.191*abs(q))
     const z=.223+v*(.548+.618*fly+.224*impact)+(.036+.058*v)*cos(u*8*pi+t*3+v*2.31)+.075*v*sin(t*5+v*4)-.285*q*q
     pos.setXYZ(j*49+i,x,y,z)
   }
   pos.needsUpdate=true;cloth.geometry.computeVertexNormals()
   const power=block*(1-ease(5.55,6.61,t))
   shield.scale.setScalar(.001+power*(1.53+.195*impact-.458*counter))
   shield.visible=power>.01
   disc.rotation.z=t*.72+counter*3.6
   coldLight.position.copy(from).lerp(to,ease(4.89,5.36,t))
   coldLight.intensity=2.4+power*(4+11*counter)+kill*45
   magic.scale.setScalar(1+.46*block+.681*fly)
   magic.rotation.z=-t*.391
   ray.visible=t>4.88&&t<5.809
   ray.scale.set(1,ease(4.88,5.31,t),1).multiply(V(1-ease(5.39,5.81,t),1,1-ease(5.39,5.81,t)))
   ray.rotateY(0);ray.quaternion.setFromUnitVectors(V(0,1,0),to.clone().sub(from).normalize());ray.rotateY(t*14)
   hit.scale.setScalar(.001+ease(5.287,5.369,t)*(1-ease(5.46,6.39,t)))
   for(let i=0;i<waves.length;i++){
     const u=(t-[2.56,5.31,5.56][i])/.978,o=waves[i]
     o.visible=u>0&&u<1;o.position.copy(i?to:from);o.scale.setScalar(.412+5.34*u)
     o.rotation.x=i?.43:.88
   }
   for(let {o,kind,a,v,h,k} of debris){
     let u=t-(kind?5.31:2.56)-.175*k
     o.visible=u>=0&&u<(kind?2.56:1.36)
     if(!o.visible)continue
     let d=(.75+v*5.82)*u+.38
     o.position.copy(kind?to:from).add(V(sin(a)*d,cos(a)*d+.8*u-2.61*u*u,(h-.34)*6.31*u))
     let w=(.019+.072*k)*(1-ease(.5,kind?2.6:1.36,u))
     o.scale.set(w,w*(2+v*2),w);o.rotation.set(v+t*6,h*t,-a)
   }
   for(let {o,y,v} of stars){o.position.y=(y+t*(.5+v))%10;o.rotation.z=v}
   fx.shine.value=impact*.056+kill*.154
   const reward=ease(5.93,6.92,t)
   prize.position.set(.193*sin(t*2),4.785-.507*reward+.12*sin(t*4),-3.77+2.69*reward)
   prize.scale.setScalar(.001+reward+.198*sin(pi*reward))
   gemCore.rotation.y=t*2.29
   seal.rotation.z=-t*1.17
   orbiters.forEach((p,i)=>p.rotation.z=i*pi*.25+t*.73)
   const shake=impact+.91*kill
   cam.position.set(-1.54*cos(.69*t)+.097*sin(t*67)*shake,3.28+.863*sin(t*.73)+.11*cos(t*51)*shake,12.12+.48*block-.287*fly+.4*gone)
   cam.lookAt(0,2.94+.21*fly,-.71)
   cam.rotateZ(.046*sin(1.65*t)+.029*shake*sin(t*57))
 })
}
