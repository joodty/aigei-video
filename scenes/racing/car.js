import * as T from './vendor/three.module.min.js'
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js'
const PI=Math.PI, V=(...a)=>new T.Vector3(...a)
export function build(car,mat,model,paint){
 const rs=model==='rs', axle=1.39,R=.36
 const body=mat(paint,1), carbon=mat('12131b',.36),rubber=mat('171821',.04),black=mat('05040a',.03),glass=mat('090d1c',.95),alloy=mat('7f808a',.78),chrome=mat('c3c0b9',.94),brake=mat('282533',.2),gold=mat('ffae15',.37),red=mat('ff0714',0,2.6),hot=mat('ff7766',0,2.0),ice=mat('ccfbff',0,2.1)
 const shell=new T.Group();car.add(shell)
 function add(g,m,parent=shell,x=0,y=0,z=0){
   const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
 }
 function box(x,y,z,w,h,d,m,r=.01,p=shell){
   return add(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,p,x,y,z)
 }
 function line(points,r,m,p=shell){
   return add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),Math.max(8,points.length*3),r,8,false),m,p)
 }
 function skin(rows,m){
   const a=[],idx=[],n=rows[0].length
   rows.forEach((row,j)=>row.forEach((v,i)=>{
     const k=j*n+i;a.push(...v)
     if(i*j)idx.push(k-n-1,k-n,k,k-n-1,k,k-1)
   }))
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();return add(g,m)
 }
 function arc(rows,m,n=52){
   const paths=rows[0].map((_,i)=>new T.CatmullRomCurve3(rows.map(row=>V(...row[i]))))
   return skin(Array.from({length:n+1},(_,i)=>paths.map(c=>c.getPoint(i/n).toArray())),m)
 }
 const stations=[ // z, width, centre hood, shoulder
 [-2.38,.89,.43,.425],[-2.26,1.015,.50,.54],[-1.97,1.084,.558,.71],[-1.69,1.105,.60,.836],[-1.39,1.115,.645,.877],[-1.12,1.09,.685,.846],[-.88,1.035,.73,.761],[-.58,.98,.745,.715],[.18,.967,.737,.74],[.69,1.063,.735,.833],[1.08,1.118,.762,.90],[1.43,1.129,.765,.923],[1.85,1.108,.737,.857],[2.16,1.067,.716,.795],[2.26,1,.683,.747]]
 const shape=new T.CatmullRomCurve3(stations.map(([z,w,h])=>V(w,h,z)))
 const flank=new T.CatmullRomCurve3(stations.map(([z,w,h,f])=>V(w,f,z)))
 const sections=Array.from({length:241},(_,i)=>{
   const {x:w,y:h,z}=shape.getPoint(i/240),f=flank.getPoint(i/240).y
   const dz=Math.abs(Math.abs(z)-axle)
   const b=dz<.398?R+Math.sqrt(.398**2-dz**2):Math.max(.143,R-(dz-.398)*5)
   return {w,h,z,f,b}
 })
 box(0,.155,0,1.63,.15,4.43,black,.055)
 const wheels=[]
 for(const s of [-1,1]){
   skin(sections.map(({w,h,z,f,b})=>{
     const a=Math.max(b+.058,f-.052)
     return [[0,h],[.39*w,h-.014],[.53*w,h-.021],[.65*w,h*.62+f*.38-.022],[.79*w,f-.021],[.86*w,f],[.935*w,f-.012],[.982*w,a],[w,Math.max(a-.053,b+.021)],[w-.01,b+.01],[w-.034,b],[w-.09,b-.006]].map(([x,y])=>[x*s,y,z])
   }),body)
   for(const end of [-1,1]){
     const z=end*axle
     const pivot=new T.Group();car.add(pivot);pivot.position.set(s*.935,R,z)
     const roll=new T.Group();pivot.add(roll)
     wheels.push({pivot,roll,s,end})
     function ring(rad,tube,x,m,p=roll){
       const o=add(new T.TorusGeometry(rad,tube,10,72),m,p,x*s,0,0);o.rotation.y=PI/2;return o
     }
     function disk(r,len,x,m,p=roll){
       const o=add(new T.CylinderGeometry(r,r,len,64),m,p,x*s,0,0);o.rotation.z=PI/2;return o
     }
     disk(.36,.257,0,rubber);ring(.314,.046,.127,rubber);ring(.314,.046,-.127,rubber)
     for(const a of [-.09,-.03,.03,.09])ring(.358,.004,a,black)
     ring(.325,.003,.173,brake);ring(.293,.004,.168,black)
     disk(.284,.046,.124,black);ring(.275,.01,.17,alloy);ring(.258,.011,.154,carbon)
     disk(.221,.017,.145,brake);ring(.204,.004,.154,alloy)
     box(.151*s,.012,.182,.035,.19,.068,gold,.016,pivot)
     const spokes=rs?5:7
     for(let j=0;j<spokes;j++){
       const sp=new T.Group();roll.add(sp);sp.rotation.x=j*PI*2/spokes
       for(let d of [-1,1])box(.17*s,.161,.023*d,.027,.206,rs?.036:.019,rs?gold:alloy,.004,sp).rotation.x=d*.205
       disk(.009,.008,.187,chrome,sp).position.y=.049
     }
     disk(.066,.035,.163,carbon);disk(.034,.027,.18,gold);disk(.019,.028,.182,black)
     // wheel well and inset arch
     disk(.404,.05,-.184,black,pivot)
     const arch=sections.filter(a=>Math.abs(a.z-z)<.433)
     line(arch.map(a=>[(a.w-.013)*s,a.b+.004,a.z]),.014,carbon)
   }
   box(.96*s,.137,0,.194,.084,1.93,carbon,.022)
   line([[1.058*s,.153,-.965],[1.061*s,.157,.36],[1.067*s,.198,.95]],.013,body)
   // deep side scoop with floating blade
   arc([[[.967,.29,.015],[.969,.314,.016],[.967,.326,.015]],[[1.005,.25,.40],[1.025,.47,.484],[1.034,.596,.532]],[[1.09,.254,.87],[1.098,.511,.875],[1.083,.71,.91]]].map(row=>row.map(([x,y,z])=>[x*s,y,z])),black)
   line([[.984*s,.238,-.64],[1.028*s,.258,.13],[1.074*s,.441,.58],[1.087*s,.71,.92]],.027,body)
   line([[1.01*s,.643,-.76],[1.015*s,.389,-.667],[.985*s,.24,-.55]],.006,black)
   box(.999*s,.659,.254,.018,.026,.154,carbon)
   // mirrors
   line([[.826*s,.754,-.619],[1.007*s,.856,-.66],[1.08*s,.87,-.67]],.025,carbon)
   box(1.086*s,.894,-.678,.248,.096,.184,carbon,.044)
   box(1.086*s,.917,-.699,.245,.056,.146,body,.027)
   box(1.086*s,.891,-.586,.194,.061,.011,alloy,.005)
   // cockpit
   const canopy=[[-1.21,.46,.635,.633],[-.965,.681,.754,.689],[-.644,.797,.94,.721],[-.245,.803,1.139,.733],[.035,.807,1.202,.735],[.501,.814,1.197,.747],[.91,.821,1.102,.772],[1.415,.791,.931,.802],[1.886,.69,.744,.731]]
   if(rs)for(const p of canopy){p[2]+=.108*Math.sin(Math.PI*(p[0]+1.21)/3.096);p[1]*=1.035}
   const path=canopy.map(([z,w,h,b])=>[[0,h],[.42*w,h-.011],[.692*w,h-.043],[.776*w,h-.081],[.954*w,b+.076],[w,b],[w-.016,b-.083]].map(([x,y])=>[s*x,y,z]))
   arc(path,glass)
   line(path.slice(1,-1).map(row=>row[2]),.031,body)
   line(path.slice(2,-1).map(row=>row[5]),.019,carbon)
   line([[s*.79,.75,.532],[s*.684,.997,.475],[s*.594,1.162,.409]],.035,carbon)
   arc(path.slice(3,7).map(row=>row.slice(0,3).map(([x,y,z])=>[x,y+.018,z])),rs?body:carbon,22)
   arc(path.slice(5).map((row,i)=>[row[2],row[3],row[5]].map(([x,y,z],j)=>[x+s*j*.022,y+.023,z])),body)
   // rear LED housing and slatted grille
   const lamp=[[-.008,.619,2.292],[.41,.62,2.30],[.745,.643,2.307],[.959,.671,2.294],[1.028,.684,2.238],[1.055,.696,2.098]]
   for(const [dy,r,m] of [[0,.081,black],[.019,.022,red],[.022,.008,hot],[-.036,.008,red]]){
     line(lamp.map(([x,y,z])=>[(x+Math.max(0,x-.94)*(m===black?0:.52))*s,y+dy,z+(m===black?0:.08)]),r,m)
   }
   for(let j=0;j<5;j++)box(.525*s,.339+j*.041,2.277,.852,.013,.058,brake,.005)
   for(let k=0;k<2;k++){
     const x=s*(.674+k*.183)
     for(const [r,z,m] of [[.089,2.308,alloy],[.075,2.322,black],[.056,2.324,carbon]]){
       const o=add(new T.CylinderGeometry(r,r,.177,32),m,shell,x,.301,z);o.rotation.x=PI/2
     }
   }
   for(let j=0;j<4;j++)box((.147+.247*j)*s,.158,2.112,.022,.177,.543,carbon,.006).rotation.x=-.14
   // headlamps
   const lamps=[[.444,.479,-2.31],[.695,.504,-2.302],[.902,.541,-2.254],[.979,.58,-2.152],[1.018,.649,-2.015]]
   line(lamps.map(([x,y,z])=>[s*x,y,z]),.078,black)
   for(const h of [0,.043])line(lamps.map(([x,y,z])=>[s*(x+.021),y+.036+h,z-.061+h*.5]),.015,ice)
   box(.777*s,.275,-2.304,.42,.226,.17,black,.054)
   for(let j=0;j<3;j++)box(.78*s,.204+j*.049,-2.391,.329,.014,.033,brake,.006)
   line([[.45*s,.15,-2.39],[.551*s,.356,-2.403],[.631*s,.446,-2.316]],.03,body)
   for(let j=0;j<4;j++)box(.933*s,.88-.008*j,-1.396+.067*j,.157,.017,.031,carbon,.008).rotation.z=-.11*s
   if(!rs){
     box(.566*s,.928,2.026,.052,.418,.161,carbon).rotation.x=-.37
     box(1.132*s,1.138,2.154,.037,.211,.48,carbon,.014).rotation.x=-.12
     box(1.154*s,1.199,2.148,.012,.035,.383,body,.006).rotation.x=-.12
   }
 }
 box(0,.383,2.151,1.998,.534,.241,carbon,.075)
 box(0,.695,2.208,2.02,.068,.202,body,.033)
 box(0,.18,2.124,2.109,.079,.462,carbon,.026)
 box(0,.313,-2.245,1.973,.324,.232,body,.089)
 box(0,.255,-2.36,1.003,.235,.131,black,.057)
 box(0,.122,-2.182,2.171,.079,.563,carbon,.033)
 box(0,.291,2.314,.236,.062,.02,red,.008)
 for(let j=0;j<6;j++)box(0,.19+j*.031,-2.431,.947,.008,.013,brake,0)
 if(!rs){
   box(0,1.133,2.141,2.266,.058,.357,carbon,.027).rotation.x=-.115
   box(0,1.175,2.326,2.26,.031,.062,carbon,.012)
 }else{
   box(0,.804,2.185,2.084,.06,.249,body,.023).rotation.x=-.22
   for(let i=0;i<6;i++)box(0,1.185-i*.061,1.02+i*.135,1.24,.036,.146,carbon,.012).rotation.x=.13
   box(0,1.325,.438,.47,.097,.612,body,.044)
   box(0,1.335,.136,.38,.058,.043,black,.016)
 }
 return (dist,turn,lean,yaw)=>{
   shell.rotation.z=lean
   for(const w of wheels){w.pivot.rotation.y=w.end<0?turn:0;w.roll.rotation.x=-(dist+w.s*yaw*.935)/R}
 }
}
