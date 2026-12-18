// Calibrate the normal flight pose from projected landmarks on the supplied reference.
import * as T from 'three'
const cam=new T.PerspectiveCamera(61,16/9,.1,1000)
const hero=new T.Group()
const bone=(parent,...pos)=>{let o=new T.Group();parent.add(o);o.position.set(...pos);return o}
const landmarks=[]
function point(o,x,y,z,X,Y,weight=1){landmarks.push([o,new T.Vector3(x,y,z),X,Y,weight])}
point(hero,0,1.27,-.07,991,744,1.9)
point(hero,0,-.28,0,914,990,1.15)
let joints=[]
for(let s of [-1,1]){
 let arm=bone(hero,.6*s,.69,0),elbow=bone(arm,0,-.54,0)
 let thigh=bone(hero,.238*s,-.29,0),leg=bone(thigh,0,-.71,0)
 let weapon=bone(elbow,0,-.68,0)
 joints.push([arm,elbow,thigh,leg,weapon])
 point(arm,0,.06,0,s>0?1060:857,s>0?806:795)
 point(elbow,0,0,.12,s>0?1104:772,s>0?859:841)
 point(elbow,0,-.68,0,s>0?1260:715,s>0?910:920,2.2)
 point(hero,s*.229,.22,.615,s>0?947:864,897,1.2)
 point(leg,0,0,.12,s>0?1056:802,s>0?1080:1120)
 point(leg,0,-.862,.371,s>0?899:643,s>0?1221:1312,1.45)
 if(s>0)point(weapon,0,-2.24,0,1823,1014,1.5)
}
const seed=[-1.66,-.963,-5.68,-.52,-.23,-.226,-.51,-.14,-.97,.85,0,-.12,-.235,-.49,0,.08,.05,1.32,.24,0,.52,.18,-1.05,0,.33]
let pose=seed.slice()
function cost(show=false){
 hero.position.set(...pose.slice(0,3))
 hero.rotation.set(...pose.slice(3,6),'ZXY')
 joints.forEach(([arm,elbow,thigh,leg,weapon],i)=>{
   let [x,y,z,a,b,c,d,e,f]=pose.slice(6+i*9)
   arm.rotation.set(x,y,z);elbow.rotation.set(a,0,b);thigh.rotation.set(c,0,d);leg.rotation.set(e,0,f);weapon.rotation.z=pose[24]
 })
 hero.updateMatrixWorld()
 let total=0
 for(let [o,p,x,y,k] of landmarks){
   const q=p.clone().applyMatrix4(o.matrixWorld).project(cam)
   let a=(q.x+1)*1360,b=(1-q.y)*765
   if(show)console.log([x,y],'actual',Math.round(a),Math.round(b))
   total+=k*((a-x)**2+(b-y)**2)
 }
 return total+pose.reduce((sum,v,i)=>sum+(v-seed[i])**2*(i<3?3600:2000),0)
}
let best=cost(true)
for(let k=0;k<460;k++)for(let j=0;j<pose.length;j++){
 const t=pose[j]
 let value=t
 for(let d of [-1,1]){
   pose[j]=t+d*.035*Math.pow(.986,k)
   let c=cost()
   if(c<best){value=pose[j];best=c}
 }
 pose[j]=value
}
cost(true);console.log(pose.map(n=>+n.toFixed(3)))
