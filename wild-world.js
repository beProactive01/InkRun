import * as T from 'three'
import { batch, ring } from './sector-pass-kit.js'
import { wildLight, motes } from './wild-light.js'
import { TRAILS } from './wild-routes.js'
import { denFrame } from './quarry-den.js'
import { seabed, caldera, timberline } from './wild-places.js'

const {sin,cos,max,min,hypot,floor,PI}=Math
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)

// Carve each valley along the local flight envelope. Heights are continuous
// across chunk borders. The collision mesh is the same triangulation as the
// visible mountains, including the underwater floor and the lava shelves.
export function buildWilderness(scene,id) {
  const sea=id==='archive', hot=id==='forge', snow=id==='pass'
  const clock={value:0},material=wildLight(scene,id,clock,hot&&denFrame(TRAILS.forge[1].path))
  const solids=new T.Group()
  scene.add(solids)
  const routes=TRAILS[id]
  let seed=sea?7187:hot?2247:9373
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const points=[routes[0].path[0],...routes.flatMap(r=>r.path.slice(1))]
  const segments=points.slice(1).map(([x,y,z],i)=>{
    const [a,b,c]=points[i]
    const dx=x-a,dz=z-c,dy=y-b
    return {a,b,c,dx,dy,dz,inv:1/(dx*dx+dz*dz)}
  })
  function nearest(x,z){
    let dist=1e9,idx,h
    for(let i=0;i<segments.length;i++){
      const {a,b,c,dx,dy,dz,inv}=segments[i]
      const f=min(1,max(0,((x-a)*dx+(z-c)*dz)*inv))
      const d=(x-a-dx*f)**2+(z-c-dz*f)**2
      if(d<dist){dist=d;h=b+dy*f;idx=i}
    }
    return {d:Math.sqrt(dist),h,index:floor(idx/10)}
  }
  function height(x,z) {
    const {d,h,index}=nearest(x,z)
    const r=cos(z*.022+x*.015)+sin(x*.031)+.65*sin(z*.053-x*.033)+.27*cos(x*.129+z*.11)
    const fold=smooth((d-32)/(hot?186:212))
    const ridges=(sea?176:hot?217:267)+r*48+55*sin(z*.011-x*.008)
    let low=(sea?14:hot?8:29)+r*(hot?11:8)
    if(snow && index===1)low=11+r*4
    if(hot && index===4)low=4+r*6
    return max(-7,min(max(7,h-66)+max(0,d-43)*1.08,low+fold*ridges))
  }
  const n=180,step=15
  const grid=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>{
    const x=(i-n/2)*step,z=(j-n/2)*step-464
    return [x,height(x,z),z]
  }))
  const floorPaint=sea?0x557983:hot?0x423044:0x81799c
  for(let i=0;i<n;i+=30)for(let j=0;j<n;j+=30){
    const b=batch()
    for(let u=i;u<i+30;u++)for(let v=j;v<j+30;v++){
      const a=grid[u][v],e=grid[u][v+1],f=grid[u+1][v+1],g=grid[u+1][v]
      const c=snow&&a[1]>80?0x686582:floorPaint
      if((u+v)%2)b.wall(a,e,f,g,c,5)
      else b.wall(e,f,g,a,c,5)
    }
    solids.add(b.mesh(material))
  }
  if(!sea){
    const b=batch()
    const y=hot?11:14
    b.wall([-1400,y,-1850],[-1400,y,910],[1400,y,910],[1400,y,-1850],hot?0xff8417:0x4278a4,4)
    solids.add(b.mesh(material))
  }
  // Parallax skyline behind the playable ridges.
  const horizon=batch()
  for(let j=0;j<119;j++){
    const a=j*PI*2/119,r=1430+random()*173,x=cos(a)*r,z=sin(a)*r-464
    const low=ring(x,-40,z,145+random()*126,9,a)
    const mid=ring(x,105+random()*120,z,124,9,a)
    const top=ring(x+random()*53,240+random()*(snow?500:310),z,11+random()*42,9,a)
    horizon.join(low,mid,floorPaint,5)
    horizon.join(mid,top,floorPaint,5)
    horizon.cap(top,floorPaint,5)
  }
  scene.add(horizon.mesh(material))
  const decorate=sea?seabed:hot?caldera:timberline
  const b=batch(sea?350:0),fine=batch(sea?350:0)
  for(let area=0;area<5;area++){
    const path=routes[area].path
    // Pick a clear shoulder, on either side of this exact approach. Wide
    // set pieces are always outside the swept volume of any other leg too.
    function place(i,extent){
      const [x,y,z]=path[i], [px,,pz]=path[i-1]
      const theta=Math.atan2(z-pz,x-px)
      let best
      for(const r of [79,107,135,173,205])for(const angle of [.99,-.99,1.36,-1.36,.62,-.62,1.7,-1.7]){
        const a=theta+angle
        const ax=x+r*cos(a),az=z+r*sin(a)
        const {d}=nearest(ax,az)
        if(d<extent+46 || Math.abs(ax)>1250 || Math.abs(az+464)>1250)continue
        const ay=height(ax,az)
        const score=Math.abs(r-105)+Math.abs(angle)*15+max(0,ay-y+23)*3
        if(!best||best.score>score)best={x:ax,z:az,y:max(13,ay),score,a}
      }
      return best
    }
    const towers=hot && area===3 ? path.slice(1).map((_,i)=>place(i+1,66)).filter(Boolean) : []
    for(let i=0;i<260;i++){
      const [x,y,z]=path[i%11]
      const a=random()*PI*2,r=77+random()*219
      const u=x+cos(a)*r,v=z+sin(a)*r
      if(Math.abs(u)>1190||Math.abs(v+464)>1150)continue
      if(towers.some(t=>hypot(t.x-u,t.z-v)<49))continue
      const {d,index}=nearest(u,v)
      if(index!==area||d<66)continue
      const base=height(u,v)-8,h=(random()**2)*(sea?134:hot?89:46)+14
      if(sea){
        if(i%4===0){
          const width=6+random()*29
          b.drum(u,(base+h*.82-17)*.5,v,width,base+h*.82+17,0x284965,5,8,width*.57)
          b.drum(u,base+h*.82,v,width*.63,h*.13,0x47a2ad,5,8,width*.34)
          for(let k=0;k<7;k++){
            const x0=u+cos(k*2.4)*width*.41,z0=v+sin(k*2.4)*width*.41
            const top=base+h*.83+random()*17
            b.drum(x0,(top-5)*.5,z0,width*.17,top+5,0x417387,5,6,width*.132)
            fine.drum(x0,top,z0,width*.145,1.1,0x6ddef3,6,6,width*.124)
          }
        }else{
          const c=area%2?0x427dae:0x226b79
          const dir=sin(v*.07)
          let x0=u,z0=v
          for(let k=0;k<7;k++){
            const x1=u+sin(k*.77+a)*11,z1=v+cos(k*.61+a)*9
            const y0=base+h*k/7
            fine.wall([x0-3,y0,z0],[x0+3,y0,z0],[x1+2.6,y0+h/7,z1],[x1-2.6,y0+h/7,z1],c)
            if(k%2===0)fine.triangle([x0,y0,z0],[x1,y0+h/7,z1],[x0+13*dir,y0+17,z1+10],0x40a69f)
            x0=x1;z0=z1
          }
        }
      }else if(hot){
        const r=4+random()*10
        const paint=area===3?0x6f5866:0x412843
        b.drum(u,(base+h-14)*.5,v,r,base+h+14,paint,5,6,r*.83)
        b.drum(u,base+h-4,v,r*.87,2.1,0xff7635,2,6)
        b.drum(u,base+h,v,r*.9,6,0x694253,5,6,r*.69)
        for(let k=0;k<3;k++){
          const a=k*2.09+v,top=base+h*(.46+.36*random())
          const x=u+r*cos(a),z=v+r*sin(a)
          b.drum(x,(top-6)*.5,z,r*.56,top+6,0x482b3e,5,6,r*.51)
          fine.drum(x,top,z,r*.51,1.5,0x925030,5,6,r*.44)
        }
      }else{
        if(base<11 || base>153)continue
        const scale=h*.79
        b.drum(u,(base+scale*.62-6)*.5,v,1.6,base+scale*.62+6,0x453245,0,5,.46)
        for(let k=0;k<3;k++){
          const width=scale*(.25-.042*k)
          const y0=base+scale*(.43+.187*k)
          const crown=ring(u,y0-scale*.21,v,width,11,a+k*.91)
          const tips=crown.map(([x,y,z],ix)=>{
            const factor=ix%2?.71:1
            return [u+(x-u)*factor,y+(cos(ix*6.9+a)-1)*scale*.045,v+(z-v)*factor]
          })
          const collar=tips.map(([x,y,z])=>[u+(x-u)*.57,y0,v+(z-v)*.57])
          b.join(tips,collar,0x1c3857,7)
          const powder=tips.map(([x,y,z])=>[u+(x-u)*.93,y+scale*.07,v+(z-v)*.93])
          const tip=[u,y0+scale*.32,v]
          for(let j=0;j<11;j++)fine.triangle(powder[j],tip,powder[(j+1)%11],0xd5e9ff,3)
        }
      }
    }
    decorate({area,path,place,b,fine,random,height})
    if(!sea){solids.add(b.mesh(material));scene.add(fine.mesh(material))}
  }
  if(sea){solids.add(b.mesh(material));scene.add(fine.mesh(material))}
  motes(scene,id,clock,random)
  return {solids,update(t){clock.value=t}}
}
