import { TRAILS } from './wild-routes.js'
import { ROCK, ICE, LAMP, BLINK, SNOW, GLASS, snow, brass, amber, white, dark, red, steel } from './sector-pass-kit.js'

const {sin,cos,PI,min,max,hypot} = Math
const sides=[-1,1], tau=2*PI
const pine=0x8f4731, logs=0x633344, wood=0xbc6643, granite=0x5b5974
const windowLight=0xffb252, spruce=0x19455a, glacier=0x7cdef7, frost=0xe8fbff

// The local +Z facade faces down the slope toward the pilot. Building and
// supporting cliff are a single site, with footings buried below the valley.
function site({x,y,z,a},b,fine,random) {
  const yaw=-PI/2-a, c=cos(yaw), s=sin(yaw)
  const p=(u,h,v)=>[x+c*u+s*v,h,z+c*v-s*u]
  const box=(g,u,h,v,w,l,d,color,k=0)=>g.block(...p(u,h,v),w,l,d,color,k,yaw)
  const beam=(g,from,to,r,color,k=0,t=r)=>g.rod(p(...from),p(...to),r,color,k,5,t)

  function rock(u,v,h,r,paint=granite,ice=false,rough=ice) {
    // Carry tilted seams across the whole buttress. The narrow broken snow
    // lip and irregular apron keep even a high perch attached to the ridge.
    const n=9, phase=random(), lean=(random()-.5)*1.07
    const side=Array.from({length:n},(_,i)=>{
      const phi=phase+(i+.27*random())*tau/n
      return [cos(phi)*(.91+.17*random()),sin(phi)*(.83+.24*random()),random()]
    })
    const loop=(height,width,kink,tilt)=>side.map(([a,b,f])=>{
      const scale=width*(1+(f-.5)*kink*.51)
      return p(u+r*(a*scale+lean*kink),height+(a*.69+f-.51)*tilt,v+r*(b*scale-kink*.69))
    })
    const taper=rough ? .35+.24*phase : 1, pitch=rough ? min(h*.28,r*(.47+phase)) : 0
    const edge=h-max(6,r*.64)
    const root=loop(-15,2.18,1.69,0), foot=loop(edge*.45,1.64,1.08,min(r*.73,h*.15))
    const ridge=loop(edge*.76,1.28,.36,min(r*.61,h*.16))
    const cliff=loop(edge,taper+.19,.25,pitch+1.8)
    const cap=loop(h-2.4,taper+.03,0,pitch+1.4)
    const ledge=loop(h,taper*.93,0,pitch), kind=ice?ICE:ROCK
    b.join(root,foot,paint,kind)
    b.join(foot,ridge,paint,kind)
    b.join(ridge,cliff,paint,kind)
    b.join(cliff,cap,ice?glacier:0x746f84,kind)
    b.join(cap,ledge,snow,SNOW)
    b.cap(ledge,frost,SNOW)
  }

  function rail(x,h,z,w,depth) {
    for (const side of sides) {
      const r=z+depth*.5*side
      box(fine,x,h+3.6,r,w,.55,.57,logs)
      box(fine,x,h+4,r,w,.33,.6,snow,SNOW)
      for(let j=-4;j<=4;j++)box(fine,x+w*j/8,h+1.85,r,.46,3.74,.46,pine)
      box(fine,x+side*w*.5,h+3.6,z,.57,.55,depth,logs)
    }
  }
  function mast(x,h,z,length) {
    beam(b,[x,h,z],[x,h+length,z],.68,steel,0,.43)
    const top=h+length
    fine.drum(...p(x,top+.64,z),.89,1.57,amber,BLINK,8)
    for(let j=0;j<3;j++){
      const a=top-1-j*2.4
      fine.wall(p(x,a,z),p(x-6,a-.73,z+1),p(x-6,a-3.1,z+1),p(x,a-2.4,z),j===1?white:red)
      fine.wall(p(x-6,a-.73,z+1),p(x-11,a+.36,z),p(x-11,a-2,z),p(x-6,a-3.1,z+1),j===1?white:red)
    }
  }
  function lodge(h,style) {
    // Solid attic, timber fascia, and snow overhanging the eaves.
    const tall=style===0, w=tall?37:28, d=tall?28:23, floors=tall?2:1
    const paint=[pine,red,spruce][style]
    const e=h+floors*12+3, rise=tall?15:11
    const half=w/2, back=d/2
    box(b,0,h+.8,0,w+2,2,d+2,steel)
    box(b,0,(e+h)/2,0,w,e-h,d,paint)
    for(let j=0;j<floors;j++){
      const y=h+j*12
      box(fine,0,y+2,0,w+1.6,1.47,d+1.8,logs)
      for(const side of sides){
        const v=side*(back+.34)
        for(let k=-1;k<=1;k++){
          const u=k*w*.325
          box(fine,u,y+7.62,v,7.15,8.35,.77,logs)
          const door=j===0 && k===0
          if(door)box(fine,u,y+6,v,6,9.4,.95,wood)
          box(fine,u,y+(door?8.8:7.6),v+side*.43,5.45,door?3:5.75,.42,
            k===-1 && j===1?0x4574a0:windowLight,k===-1&&j===1?GLASS:LAMP)
          box(fine,u,y+7.66,v+side*.71,.48,6.55,.35,logs)
          box(fine,u,y+8.47,v+side*.71,6.6,.46,.32,logs)
          box(fine,u,y+11.77,v+side*.6,7.77,.54,1.78,snow,SNOW)
        }
        for(const k of sides){
          box(fine,(half-.2)*side,y+7.4,k*back,1.3,12,1.6,logs)
          box(fine,(half+.16)*side,y+7.7,k*back*.49,1,6.3,5.7,logs)
          box(fine,(half+.61)*side,y+7.6,k*back*.49,.37,5.14,4.49,windowLight,LAMP)
        }
      }
    }
    for(const sign of sides){
      const end=sign*(back+.02)
      b.triangle(p(-half,e,end),p(half,e,end),p(0,e+rise,end),wood)
      box(fine,0,e+3.73,end,5.4,5.4,.9,logs)
      box(fine,0,e+3.84,end,3.48,3.67,1,amber,LAMP)
      box(fine,0,e+.08,end,w+2,1.35,1.1,logs)
      const roof=(f,v,dy)=>p(sign*f*(half+3),e+rise-f*(rise+2)+dy,v*(back+3))
      for(const dy of [0,2.14]){
        b.wall(roof(0,-1,dy),roof(0,1,dy),roof(1,1,dy),roof(1,-1,dy),dy?frost:logs,dy?SNOW:0)
      }
      for(const v of sides){
        b.wall(roof(0,v,0),roof(1,v,0),roof(1,v,2.14),roof(0,v,2.14),snow,SNOW)
        fine.rod(roof(0,v,0),roof(1,v,0),.72,logs)
      }
      b.wall(roof(1,-1,0),roof(1,1,0),roof(1,1,2.14),roof(1,-1,2.14),snow,SNOW)
      for(let i=-2;i<=2;i++)fine.rod(roof(1,i*.34,.12),roof(1,i*.34,-1-random()*2.8),.37,glacier,ICE,5,.04)
    }
    const ch=style===2?-1:1
    box(b,half*.61*ch,e+8,-back*.55,3.91,19.3,4.4,logs)
    box(fine,half*.61*ch,e+17,-back*.55,5.2,1.4,5.3,steel)
    box(fine,half*.61*ch,e+18,-back*.55,5.2,.91,5.3,snow,SNOW)
    const level=tall?h+14:h+2
    box(b,0,level-.61,back+3.5,w+4,1.33,7.45,pine)
    rail(0,level,back+3.6,w+4,6.89)
    for(const side of sides){
      const x=side*(half-1)
      beam(b,[x,h-3,back+6.5],[x,level,back+6.5],.78,logs)
      beam(fine,[x,level-6.8,back],[x,level,back+6.5],.59,wood)
    }
  }
  function watch(h,high,speaker=false){
    const top=h+high
    const n=Math.ceil(high/17)
    const at=(i,s,t)=>[(9-i*2.5/n)*s,h+i*high/n,(9-i*2.5/n)*t]
    for(const s of sides)for(const t of sides){
      beam(b,at(0,s,t),at(n,s,t),1.14,red,0,.87)
      for(let j=0;j<n;j++){
        beam(fine,at(j,s,t),at(j+1,-s,t),.48,j%2?pine:steel)
        beam(fine,at(j,s,t),at(j+1,s,-t),.43,steel)
        if(s===1)beam(fine,at(j,s,t),at(j,-s,t),.52,steel)
        if(t===1)beam(fine,at(j,s,t),at(j,s,-t),.52,steel)
      }
    }
    box(b,0,top-1,0,28,3,26,dark)
    box(b,0,top+.72,0,28.4,.68,26.4,snow,SNOW)
    rail(0,top+1,0,26.9,24.3)
    box(b,0,top+5.5,0,18,10.1,16,red)
    box(b,0,top+8.5,0,18.49,6,16.47,windowLight,LAMP)
    for(const side of sides)for(let j=-2;j<=2;j++){
      box(fine,4.45*j,top+8.5,side*8.3,.63,7,1,dark)
      box(fine,side*9.27,top+8.5,4*j,1,7,.61,dark)
    }
    box(b,0,top+11.9,0,22.5,1.4,20.5,dark)
    const roof=[p(-11.5,top+12,-10.5),p(11.5,top+12,-10.5),p(11.5,top+12,10.5),p(-11.5,top+12,10.5)]
    for(let i=0;i<4;i++)b.triangle(roof[(i+1)%4],roof[i],p(0,top+20,0),snow,SNOW)
    mast(0,top+19,0,16)
    if(speaker)for(const s of sides){
      beam(fine,[s*5,top-6,5],[s*5,top-1,5],.8,steel)
      beam(b,[s*5,top-6,2],[s*5,top-6,12],1.35,white,0,4.2)
      beam(fine,[s*5,top-6,12],[s*5,top-6,12.49],3.61,dark)
      beam(fine,[s*5,top-6,12.49],[s*5,top-6,13.43],1.2,brass,0,.68)
    }
    if(high>50){
      // Outside access to the intermediate service landing and the lookout.
      const landing=h+high*.46
      box(b,0,landing,0,19,1.67,19,steel)
      box(fine,0,landing+.94,0,19,.33,19,snow,SNOW)
      for(const s of sides){
        beam(fine,[2.1*s,h,9.75],[2.1*s,top,9.75],.31,red)
        box(fine,8*s,landing+.84,9.59,1.23,1.52,.8,amber,LAMP)
      }
      for(let dy=1;dy<high-1;dy+=2.42)box(fine,0,h+dy,9.75,4.3,.44,.44,steel)
    }
  }
  function cliffIce(i) {
    const high=y+[0,91,36,18,56,31,25,66,47,21,38][i]
    if(i===1||i===8){
      // The shelf is wedged into both spurs, with hanging ice inside the arch.
      const slope=i===1?1:-1
      for(const s of sides){
        rock(s*28,s*7,high+18+s*slope*11,18,glacier,true)
        rock(s*31,14,high-10+s*slope*21,12,0x769bda,true)
        rock(s*25,-6,high+25+s*slope*25,17,0x68add5,true)
      }
      let prev
      for(let k=0;k<=9;k++){
        const f=k/9,u=29-58*f,h=high+slope*u*.42+sin(f*PI)*19
        const at=(dy,v)=>p(u,h+dy,v+u*.22)
        const lip=9+random()*6, shoulder=5+random()*12
        const slice=[at(-16,-15),at(-11-random()*8,lip-6),at(shoulder,lip),at(shoulder+4,-15)]
        const cap=[slice[2],at(shoulder+2,lip-.5),at(shoulder+7,-15),slice[3]]
        if(prev){
          b.join(prev.slice,slice,k%3?glacier:0x5fb4dd,ICE)
          for(let j=0;j<3;j++)b.wall(prev.cap[j],cap[j],cap[j+1],prev.cap[j+1],snow,SNOW)
        }
        prev={slice,cap}
        for(let j=0;j<3;j++) {
          const z=lip-7-j*3
          fine.rod(at(-7,z),at(-23-24*random(),z+.81),1+random()*2,frost,ICE,5,.11)
        }
      }
    }else{
      // The fractured face runs down to the surface of the lake.
      const count=4+i%4
      for(let k=0;k<count;k++){
        const u=(k/(count-1)-.5)*(i%2?48:66)
        const v=7+random()*14, h=high-11+random()*23-22*sin(u*.09+i)
        const r=10+random()*7
        rock(u,v,h,r,k%2?glacier:0x65b0e4,true)
        if(k%2)rock(u-4,v+8,h-11,9,0x739cda,true)
      }
    }
  }
  function eyrie(i){
    const h=y+[0,114,81,51,83,53,104,73,57,44,143][i]
    const nest=i===1||i===6||i===10
    const n=nest?3:i%3+1
    for(let j=0;j<n;j++){
      const u=n===1?0:46*(j/(n-1)-.5)
      const top=h-(j===1?0:24+random()*44)
      rock(u,-9,top,13+random()*5,j%2?0x605476:0x443959,false,true)
      if(!nest)rock(u+6,10,top-14,8,0x4d4058,false,true)
    }
    if(!nest)return
    rock(0,8,h+4,22,0x574961)
    const point=(a,r,dy)=>p(cos(a)*r,h+dy,8+sin(a)*r*.93)
    for(let j=0;j<3;j++){
      const n=21+j*3
      for(let k=0;k<n;k++){
        const t=k*tau/n+j*.9
        const g=j===0?b:fine
        const mid=j*3.5+3+3*random()
        const a=point(t,15+j*1.91+random()*2,mid-1.61),end=point(t+.5+random()*.71,18+j*1.99,mid+3.31)
        g.rod(a,end,1.3+random()*.93,[logs,0x734137,0xad693a][k%3],0,5,.72)
        if(j===2 && k%3===0)fine.rod(end,point(t+.96,25,mid+5),.51,snow,SNOW,5,.23)
      }
    }
    b.drum(...p(0,h+4,8),16,4,wood,0,15)
    for(let k=0;k<3;k++){
      const t=tau*k/3+i,u=cos(t)*6.6,v=8+sin(t)*6.6
      const q=dy=>p(u+dy*.14,h+dy,v)
      b.rod(q(5),q(10),3.6,white,0,9,5.2)
      b.rod(q(10),q(16.4),5.2,0xe1f3e8,0,9,3.52)
      b.rod(q(16.4),q(18.35),3.53,white,0,9,.91)
    }
  }
  return {x,y,z,rock,lodge,watch,mast,cliffIce,eyrie,box,p}
}

// Span only adjacent outcrops on the same side of the flight line.
// The eight-metre handrail plus the sampling margin stay outside the
// arena even when the terrain selects a different shoulder.
function crossing(b,fine,a,z) {
  const dx=z.x-a.x,dz=z.z-a.z,len=hypot(dx,dz)
  if(len>340)return
  for(const {path} of TRAILS.pass)for(let j=1;j<path.length;j++){
    const [x,,y]=path[j-1],u=path[j][0]-x,v=path[j][2]-y
    for(let i=0;i<=64;i++){
      const p=a.x+dx*i/64-x,q=a.z+dz*i/64-y
      const f=max(0,min(1,(p*u+q*v)/(u*u+v*v)))
      if((p-f*u)**2+(q-f*v)**2<52**2)return
    }
  }
  const p=(t,s,h)=>[a.x+dx*t+dz/len*s,a.h+(z.h-a.h)*t+h,a.z+dz*t-dx/len*s]
  const sag=t=>-28*t*(1-t)
  const deck=t=>[p(t,-6,sag(t)-2),p(t,6,sag(t)-2),p(t,6,sag(t)),p(t,-6,sag(t))]
  const cable=(t,s)=>p(t,s*6,31-118*t*(1-t))
  const n=Math.ceil(len/14)
  for(let i=0;i<n;i++){
    const t=i/n,f=(i+1)/n
    b.join(deck(t),deck(f),pine)
    fine.wall(p(t,5.9,sag(t)+.09),p(f,5.9,sag(f)+.09),p(f,-5.9,sag(f)+.09),p(t,-5.9,sag(t)+.09),snow,SNOW)
    for(const s of sides){
      const at=(t,y)=>p(t,s*6,sag(t)+y)
      b.rod(at(t,-1),at(f,-1),.81,red)
      fine.rod(at(t,3.6),at(f,3.6),.43,wood)
      fine.rod(cable(t,s),cable(f,s),.51,dark)
      fine.rod(at(t,0),cable(t,s),.26,steel)
      if(i%3===1)fine.rod(at(t,3.5),at(t,5.2),.89,amber,LAMP,6)
    }
  }
  for(const t of [0,1]){
    for(const s of sides){
      b.rod(p(t,s*6,-2),p(t,s*6,33),1.36,red)
      fine.rod(p(t,s*6,27),p(t,s*6,31),1.49,white)
    }
    b.rod(p(t,-9,32),p(t,9,32),1.74,red)
    fine.rod(p(t,-9,33.5),p(t,9,33.5),.84,snow,SNOW)
  }
}

export function mountainSites({area,path,place,b,fine}) {
  let seed=7721+area
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  let prior
  for(let i=1;i<path.length;i++){
    const loc=place(i,47)
    if(!loc){prior=null;continue}
    const {y}=loc
    const {rock,lodge,watch,mast,cliffIce,eyrie,box,p}=site(loc,b,fine,random)
    const h=max(y+19,path[i][1]-(area===2?60:31))
    if(area===1){
      cliffIce(i)
    }else if(area===4){
      eyrie(i)
    }else if(area===3){
      // The deck projects over the lip, leaving the lookout clear of scree.
      const [x,,z]=p(0,h,12)
      const post={x,z,h:h+1}
      rock(0,12,h-4,19)
      box(b,0,h-2.2,12,28,4.7,28,steel)
      box(b,0,h+.56,12,28.4,.8,28.4,snow,SNOW)
      if(prior)crossing(b,fine,prior,post)
      if([1,4,8,10].includes(i)){
        rock(0,-10,h-4,16)
        box(b,0,h-1.6,-10,26,5.2,27,steel)
        // A second offset platform keeps the loudspeakers clear of the deck.
        const [x,,z]=p(0,h,-10)
        site({...loc,x,z},b,fine,random).watch(h+1,i===1?57:37,true)
      }else mast(10,h,22,21)
      prior=post
    }else if(area===0 && [1,4,7,8].includes(i) || area===2 && [2,6,9].includes(i)){
      rock(0,0,h,28)
      rock(-23,6,h-14,13)
      rock(15,21,h-21,12,granite,false,true)
      lodge(h,area===0?({1:0,4:1,7:2,8:1})[i]:i===2?2:1)
      if(i===1||i===9)mast(-23,h-15,6,72)
    }else if(area===2 && [1,4,7,10].includes(i) || area===0 && i===10){
      rock(0,0,h,20)
      rock(15,7,h-17,13,granite,false,true)
      watch(h,i===1||i===10?67:38)
    }else{
      const m=h-17+random()*17
      const marked=area===2 || i===3
      rock(-6,3,m,14,granite,false,!marked)
      rock(7,6,m-12,11,granite,false,true)
      if(marked)mast(-6,m,3,26+i)
    }
  }
}
