import {T,V,pi,tau,setup,mix,clamp} from './studio.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {build} from './world.js'
export async function create(canvas,cfg){
 const a=setup(canvas,cfg),{r,scene,cam,put,group,mat,mesh,rnd,fx,loop,soft,noise}=a
 const {data,obj}=cfg
 const root=group()
 const {sun,theme}=data
 const key=a.lights(...sun)
 key.shadow.camera.updateProjectionMatrix()
 scene.fog=new T.FogExp2(theme.fog,theme.haze)
 fx.bloom.value=theme.bloom;fx.exposure.value=theme.exposure
 cam.fov=data.fov;cam.updateProjectionMatrix()
 // Broad luminous panels for physically shaded glTF materials.
 let pixels=new Float32Array(256*128*4)
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){
  let v=y/128,b=.04+v**2*.63+(y>65&&y<102&&((x%86)<19)?2:0)
  pixels.set([b,b*.96,b*.92,1],(x+y*256)*4)
 }
 let env=new T.DataTexture(pixels,256,128,T.RGBAFormat,T.FloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=env;scene.environmentIntensity=.55
 function occlude(p,x,y,z,w,h,opacity=.7){
  const o=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:soft,color:0x131015,transparent:true,depthWrite:false,opacity}),x,y,z)
  o.rotation.x=-pi/2;return o
 }
 const cache={}
 function surface(c,style=0,str=1,spec=0x252326){
  const k=[c,style,str,spec].join()
  if(cache[k])return cache[k]
  const m=mat(c,style===1?42:19,spec).clone()
  m.customProgramCacheKey=()=>String(style)
  m.onBeforeCompile=s=>{
    s.uniforms.nx={value:noise};s.uniforms.amt={value:str}
    s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`
      vec4 posW=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      posW=instanceMatrix*posW;
      #endif
      wp=(modelMatrix*posW).xyz;
      #include <worldpos_vertex>`)
    s.fragmentShader='varying vec3 wp;uniform sampler2D nx;uniform float amt;float n(vec2 x){return texture2D(nx,x/512.).r-.5;}\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 uvw=wp.xz+wp.y*vec2(.54,1.);
     float g=.18*n(uvw*2.)+.13*n(uvw*6.3)+.11*n(uvw*15.7)+.11*n(uvw*51.)+.18*n(uvw*241.);
     ${style===1?`float h=uvw.y+.015*n(uvw*2.)+.05*n(uvw*.71);
     g=g*.39+.19*n(vec2(uvw.x*2.,h*148.))+.18*n(vec2(uvw.x,h*54.))+.043*sin(h*972.+n(uvw*5.)*2.);`:''}
     diffuseColor.rgb*=max(.26,1.+amt*g);`)
  }
  return cache[k]=m
 }
 function motes(n,center,size,scale,col){
  const p=new T.BufferGeometry(),v=[]
  for(let i=0;i<n;i++)v.push(...center.map((x,k)=>x+size[k]*(rnd()-.5)))
  p.setAttribute('position',new T.Float32BufferAttribute(v,3))
  const dust=new T.Points(p,new T.PointsMaterial({size:scale,map:soft,color:col,blending:T.AdditiveBlending,opacity:.67,depthWrite:false,transparent:true}))
  scene.add(dust);return t=>dust.position.set(Math.sin(t*.49)*size[0]*.027,t*size[1]*.008,0)
 }
 const animate=build({...a,root,occlude,surface,motes})
 a.batch(root)
 let move=()=>{}
 if(obj){
  const manager=new T.LoadingManager()
  manager.setURLModifier(u=>{if(!/^(blob:|data:)/.test(u))throw Error('GLB must be self-contained');return u})
  const bytes=await(await fetch('/subject')).arrayBuffer()
  const gltf=await new GLTFLoader(manager).parseAsync(bytes,'')
  const pivot=group(),model=group(pivot)
  model.add(gltf.scene)
  model.rotation.set(...(obj.tilt||[0,0,0]).map(d=>d*pi/180))
  model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  let box=new T.Box3().setFromObject(model,true),mid=box.getCenter(V()),size=box.getSize(V())
  const anchor=data.slots[obj.slot],s=obj.height/size.y*(obj.scale??1)
  if(!anchor||!(s>0&&isFinite(s)))throw Error('Bad anchor or height')
  model.position.set(-mid.x,-box.min.y,-mid.z)
  pivot.scale.setScalar(s)
  const foot=Math.min(size.x,size.z)
  occlude(pivot,0,.0013*size.y,0,size.x*1.85,size.z*1.85,.86)
  const path=obj.path||[[0,0,0,0,0]]
  const joint=k=>model.getObjectByName(k)
  const head=joint('Crown'),tail=joint('Fan'),duck=obj.behavior==='mallard'&&head&&tail
  const swim=duck&&obj.slot==='water'
  const {sin,cos}=Math
  move=t=>{
   let i=0
   while(i<path.length-2&&t>=path[i+1][0])i++
   let l=path[i],h=path[i+1]||l,f=clamp((t-l[0])/(h[0]-l[0]||1))
   f=obj.linear?f:f*f*(3-2*f)
   const v=k=>mix(l[k],h[k],f)
   pivot.position.fromArray(anchor).add(V(...obj.offset)).add(V(v(1),v(2)+obj.lift,v(3)))
   pivot.rotation.y=(obj.yaw+v(4))*pi/180
   if(duck){
    const beat=4.46*t,look=sin(t*1.37-.71),nod=Math.exp(-((t-3.18)**2)/.26)
    head.rotation.set(.04*sin(beat-.26)+(swim?.08:.17)*nod,(swim?.115:.33)*look,.038*sin(t*2),'YXZ')
    tail.rotation.x=.048*sin(beat+.43)+.1*Math.exp(-((t-5.6)**2)/.27)*sin(16*t)
    if(swim){
     pivot.rotation.order='YXZ'
     pivot.rotation.x=.025*sin(beat)
     pivot.rotation.z=.029*sin(beat*.5)
     pivot.position.y+=.005*sin(beat)
     for(let sign of [1,-1])joint('Paddle'+sign).rotation.x=.7+sign*.47*sin(beat*.5)
     scene.userData.wake.set(pivot.position.x,pivot.position.z,Math.sin(pivot.rotation.y),Math.cos(pivot.rotation.y))
    }
   }
  }
  move(0);pivot.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(model,true)
  if(!swim&&Math.abs(bounds.min.y-pivot.position.y)>1e-4)throw Error('GLB base mismatch')
  await fetch('/log',{method:'POST',body:JSON.stringify({file:obj.file,size:size.multiplyScalar(s).toArray(),minY:bounds.min.y,expected:pivot.position.y,contactError:bounds.min.y-pivot.position.y})})
 }
 const curves=data.camera.map(row=>new T.CatmullRomCurve3(row.map(p=>V(...p))))
 return loop(t=>{
  const f=clamp(t/8),u=.45*f+.55*f*f*(3-2*f)
  cam.position.copy(curves[0].getPoint(u));cam.lookAt(curves[1].getPoint(u))
  cam.updateMatrixWorld();move(t);animate(t)
 })
}
