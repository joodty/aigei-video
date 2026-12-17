import {T,pi,tau,sin,cos,clamp,ease,mix,V} from './studio.js'
export function tools(a){
 const {scene,root,group,sky,mesh,grid,mat,rod,ball,cyl,box,rnd:R,data,surface:S,time}=a
 const pick=p=>p[Math.floor(R()*p.length)]
 function air(warm=.4,dir=[-.27,.2,-1],strength=1){
  sky(`
   float h=max(.0,D.y); vec3 sun=normalize(vec3(${dir.join(',')}));
   float sunD=length(D-sun);float warm=${warm.toFixed(3)};
   vec2 q=D.xz/(.105+h)*1.74+vec2(time*.009,2.);
   float c=fbm(q*2.2)+.08*fbm(q*10.);
   vec3 col=mix(mix(vec3(.87,1.29,1.5),vec3(1.72,.91,.39),warm),mix(vec3(.025,.314,.705),vec3(.052,.242,.425),warm),smoothstep(.0,.48,h));
   col=mix(col,mix(vec3(.66,.94,1.22),vec3(1.74,1.57,1.22),smoothstep(.55,.77,c)),smoothstep(.545,.657,c)*smoothstep(.0,.095,h));
   col+=vec3(1.,.705,.316)*${strength.toFixed(3)}*(.032/(.004+sunD*sunD)+4.*(1.-smoothstep(.033,.035,sunD)));
   gl_FragColor=vec4(col,1.);`)
 }
 function land(x,z,w,d,n,h,fn,rough=1){
  const color=[],m=S(0xffffff,0,rough,0x090a0a).clone()
  m.onBeforeCompile=S(0xffffff,0,rough,0x090a0a).onBeforeCompile
  m.vertexColors=true
  const o=grid(root,m,n,n,(u,v)=>{
   let X=x+(u-.5)*w,Z=z+(.5-v)*d,Y=h(X,Z)
   color.push(...new T.Color(fn(X,Z,Y)).toArray())
   return [X,Y,Z]
  })
  o.geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));return o
 }
 const stoneGeo=new T.DodecahedronGeometry(1,0)
 function stone(x,y,z,w,h,b,c){let o=mesh(root,stoneGeo,S(c,0,1.56),x,y,z);o.scale.set(w,h,b);o.rotation.set(.3*R(),pi*R(),.26*R());return o}
 function bush(x,y,z,r,pal){
   for(let i=0;i<12;i++){let t=i*2.4,u=R()*r,k=r*(.34+.36*R())
    const o=ball(root,pick(pal),x+cos(t)*u,y+(.72*r-u)*.48+R()*r*.37,z+sin(t)*u,k,k*.77,k,9)
    o.rotation.z=R()*.5
   }
 }
 function grains(spots,colors,wheat=false){
  const P=[],C=[],U=[],I=[]
  for(let {x,y,z,h,w} of spots){
   const t=pi*R(),c=new T.Color(pick(colors))
   const strip=(ang,width,rows)=>{
    let i=P.length/3
    for(let j=0;j<rows.length;j++){
     let [r,b,f,drift=0]=rows[j]
     for(let s of [-1,1]){
      const u=s*width*b
      P.push(x+cos(ang)*u+h*drift,y+r*h,z+sin(ang)*u)
      C.push(c.r*f,c.g*f,c.b*f);U.push(r*r*h,s)
     }
     if(j){I.push(i,i+1,i+2,i+1,i+3,i+2);i+=2}
    }
   }
   if(wheat){
     strip(t,w,[[0,.36,.21],[.41,.29,.46,.013],[.78,.135,.74,.036],[.81,.89,.88,.044],[.938,.71,1.26,.066],[1.004,0,1.69,.084]])
     strip(t+1.57,w,[[.75,.12,.76,.033],[.8,.9,.99,.042],[.92,.78,1.16,.061],[1.037,.02,1.71,.091]])
     if(z>-2.6){
         for(let s of [-1,1])strip(t+.43,.65*w,[[.77,.1,.8,.035],[.813,1,1.14,.045+s*.016],[.85,.51,1.08,.052+s*.009],[.881,1,1.38,.057+s*.015],[.906,.55,1.1,.065+s*.008],[.932,.83,1.4,.073+s*.014],[1.062,.03,1.76,.096+s*.032]])
       }
       if(z>-4)strip(t+.45,w,[[.23,.11,.45,.005],[.53,.69,.69,-.034],[.63,.02,1.16,-.184]])
   }else strip(t,w,[[0,1,.39],[.49,.72,.82,.066],[1,0,1.4,.37]])
  }
  const g=new T.BufferGeometry()
  for(let [k,d,n] of [['position',P,3],['color',C,3],['uv',U,2]])g.setAttribute(k,new T.Float32BufferAttribute(d,n))
  g.setIndex(I)
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    s.uniforms.clock=time;s.uniforms.wind={value:data.wind}
    s.vertexShader='uniform float clock,wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float w=(.53*sin(position.x*2.05+position.z*1.08-clock*2.57)+.32*sin(position.x*.79+position.z*2.72-clock*3.51)+.14*cos(position.z*12.+clock*4.));
     transformed.x+=uv.x*(.205+.226*w)*wind;transformed.z+=uv.x*.124*sin(.68*clock+position.x*2.)*wind;
     transformed.y-=uv.x*wind*(.054+.057*w);
     vColor.rgb*=1.+wind*.23*w;`)
  }
  mesh(root,g,m,0,0,0)
 }
 function fence(x,z,dx,dz,count,h){
  const wood=S(0x885533,1),bark=S(0x5e3826)
  for(let j=0;j<=count;j++){
   let X=x+dx*j,Z=z+dz*j,Y=h(X,Z)
   box(root,wood,X,Y+.48,Z,.127,1.1,.127,.012)
   if(j)for(let y of [.38,.82]){
    let o=box(root,bark,X-dx/2,y+(Y+h(X-dx,Z-dz))*.5,Z-dz/2,Math.hypot(dx,dz),.105,.057,.007)
    o.rotation.order='YXZ';o.rotation.y=-Math.atan2(dz,dx);o.rotation.z=Math.atan2(Y-h(X-dx,Z-dz),Math.hypot(dx,dz))
    ball(root,0x302220,X,Y+y,Z+.066,.018)
   }
  }
 }
 return {air,land,stone,bush,grains,pick,fence}
}
