// Set pieces are constructed in local space then baked into the two district
// batches. Structures and major branches collide. Only filigree is decorative.
import { Vector3 } from 'three'

const {sin,cos,PI,min,sqrt}=Math
const tau=2*PI, sides=[-1,1]
const ink=0x192a42, steel=0x344c64, salt=0xf5dec2, rust=0x99403a, red=0xe5452e
const brass=0xf29a3b, bronze=0xb16237, teal=0x2a7582, green=0x369c89
const gold=0xffb443, honey=0xffe69a, ice=0x69ffed, blue=0x35aaca
const blend=(a,b,t)=>a+(b-a)*t

function frame(b,fine,loc,bearing,scale,heel,random){
  const c=cos(bearing),s=sin(bearing)
  function p(u,v,w){
    const x=u*cos(heel)-v*sin(heel),y=v*cos(heel)+u*sin(heel)
    return [loc.x+scale*(s*x+c*w),loc.y+y*scale,loc.z+scale*(s*w-c*x)]
  }
  function loop(n,fn){
    return Array.from({length:n},(_,i)=>fn(tau*i/n,i))
  }
  function rod(a,d,r,col,k=0,end=r,n=6,group=fine){
    group.rod(p(...a),p(...d),r*scale,col,k,n,end*scale)
  }
  function pile(tip,r,end){
    const [x,y,z]=p(...tip)
    b.rod([x,-12,z],[x,y,z],r*scale,steel,0,8,end*scale)
  }
  // Cast bases below the lowest seabed even on the steep side of a ridge.
  // The crown remains level with the tilted hull, tower or bone resting on it.
  function reefFoot(x,y,z,size){
    const ring=(r,h)=>loop(11,(a,i)=>{
      const k=size*r*(1+.13*sin(4*a+x)+.07*cos(i*2.5+y))
      return p(x+k*cos(a),y+h-size*.126*(1+cos(3*a+y)),z+k*sin(a))
    })
    const top=ring(.67,0),edge=ring(.95,-size*.4)
    const floor=edge.map(([x,,z])=>[x,-13,z])
    b.join(floor,edge,0x334a62,5)
    b.join(edge,top,0x446278,5)
    b.cap(top,0x567583,5)
  }
  function block(x,y,z,w,h,d,col,k=0,group=b){
    const at=t=>sides.flatMap(sign=>sides.map(dir=>p(x+sign*w/2,t,z+sign*dir*d/2)))
    const lo=at(y-h/2),hi=at(y+h/2)
    group.join(lo,hi,col,k);group.cap(lo,col,k,true);group.cap(hi,col,k)
  }
  function rim(x,y,z,r,n=16){
    return loop(n,a=>p(x+r*cos(a),y,z+r*sin(a)))
  }
  function drum(x,y,z,r,h,col,k=0,r2=r,n=16,group=b){
    const lo=rim(x,y-h/2,z,r,n),hi=rim(x,y+h/2,z,r2,n)
    group.join(lo,hi,col,k);group.cap(lo,col,k,true);group.cap(hi,col,k)
  }
  function ball(x,y,z,w,h,d,col,k=0,n=8,group=fine){
    const base=p(x,y-h,z),peak=p(x,y+h,z)
    let row
    for(const f of [-.65,.04,.72]){
      const r=sqrt(1-f*f)
      const next=loop(n,a=>p(x+w*r*cos(a),y+h*f,z+d*r*sin(a)))
      if(row)group.join(row,next,col,k)
      else next.forEach((v,j)=>group.triangle(base,v,next[(j+1)%n],col,k))
      row=next
    }
    row.forEach((v,j)=>group.triangle(peak,row[(j+1)%n],v,col,k))
  }
  // Sweep a single tube along the tangent so the ribs and cable runs have
  // continuous silhouettes and no exposed cut faces at the bends.
  function arc(steps,fn,r,end,c,k=0,g=fine,n=5){
    const path=Array.from({length:steps+1},(_,i)=>new Vector3(...fn(i/steps)))
    const axis=new Vector3(),u=new Vector3(),v=new Vector3()
    let last
    for(let i=0;i<=steps;i++){
      const here=path[i]
      axis.subVectors(path[i+1]||here,path[i-1]||here).normalize()
      if(i===0)u.set(0,0,1)
      if(Math.abs(axis.dot(u))>.99)u.set(1,0,0)
      v.crossVectors(axis,u).normalize()
      u.crossVectors(v,axis)
      const radius=blend(r,end,i/steps)
      const row=loop(n,a=>{
        const du=cos(a)*radius,dv=sin(a)*radius
        return p(here.x+du*u.x+dv*v.x,here.y+du*u.y+dv*v.y,here.z+du*u.z+dv*v.z)
      })
      if(last)g.join(last,row,c,k)
      else g.cap(row,c,k,true)
      last=row
    }
    g.cap(last,c,k)
  }
  return {p,loop,rod,block,pile,reefFoot,drum,ball,arc,b,fine,random}
}

// Gorgonians grow as planar fans. Side branches curve back towards the
// current, then split into pale, rounded, luminous polyps.
function coral(g,x,y,z,size,angle,palette,depth=4){
  const {random,b,fine,arc,ball}=g
  const dx=cos(angle), dz=sin(angle)
  function limb(start,theta,len,r,level){
    const f=level/depth
    const top=level===depth
    const lateral=sin(theta)*len
    const sway=(random()-.4)*len*.33
    const tip=[start[0]+dx*lateral-sway*dz,start[1]+len*cos(theta),start[2]+dz*lateral+sway*dx]
    const tint=palette[min(palette.length-1,Math.floor(f*palette.length))]
    const curl=(theta-.08)*len*.21
    arc(top?2:3,t=>[
      blend(start[0],tip[0],t)+dx*curl*sin(t*PI),
      blend(start[1],tip[1],t),
      blend(start[2],tip[2],t)+dz*curl*sin(t*PI)
    ],r,r*.67,tint,top?6:0,level<3?b:fine,top?5:7)
    if(top){
      ball(...tip,r*.86,r*1.19,r*.86,palette.at(-1),2,5)
      return
    }
    const next=theta*.66-.08
    const spread=.31+.39*random()
    for(const s of sides)limb(tip,next+s*spread,len*(.62+.24*random()),r*.694,level+1)
    if(level===1||level===2&&random()>.66)limb(tip,next-.12,len*.62,r*.52,level+1)
  }
  limb([x,y,z],(random()-.5)*.41,size,size*.191,0)
}

// Wavy, overlapping shelves with scalloped living edges. Tube sponges have
// actual hollow centres shaded down to the base, not flat caps.
function garden(g,tall){
  const {loop,p,b,fine,random,drum,reefFoot}=g
  const base=tall?44:14
  reefFoot(0,13,0,24)
  drum(0,base*.42,0,19,base+23,0x38455b,5,12,9)
  for(let i=0;i<8;i++){
    const d=15+i*2.48,r=7+random()*10
    const x=cos(d)*11,z=sin(d)*11,h=base-13+i*2.8
    const edge=(size,dy)=>loop(22,a=>{
      const k=size*r*(1+.083*cos(a*7+d)+.14*sin(3*a+d))
      return p(x+k*cos(a),h+dy+size*(2.34*sin(a*3)+1.44*cos(a*5)-2*sin(a*2+d)),z+k*sin(a))
    })
    const center=edge(.29,-5),rim=edge(.91,1),tip=edge(1,1.42)
    b.join(center,rim,i%3===0?0xf77559:0xad4372)
    fine.join(rim,tip,i%3===0?0xffb563:0xff8e91,2)
    b.cap(center,0x633758)
  }
  for(let i=0;i<6;i++){
    const a=i*2.39,r=3.3+random()*3.4
    const x=cos(a)*16,z=sin(a)*16,h=base+20+random()*(tall?46:20)
    const at=(f,s)=>loop(12,d=>p(x*(.6+f)+s*r*cos(d),f*(h+2*cos(3*d)),z*(.6+f)+s*r*sin(d)))
    const wall=at(.77,.9),outer=at(1,1.1),inner=at(1,.79)
    b.join(at(0,1.27),wall,i%2?0x64408d:0xb05088)
    b.join(wall,outer,i%2?0x9446ae:0xe46c96)
    fine.join(outer,inner,i%2?0xffa2dc:honey,2)
    fine.join(inner,at(.58,.55),0x421645)
  }
}

function shoal({p,fine,random},x,y,z,count){
  for(let j=0;j<count;j++){
    const u=x+(random()-.5)*51,v=y+sin(u*.16)*3+random()*13,w=z+random()*12
    const l=1+random()*2.14
    const tip=p(u+l,v,w),base=p(u-.94*l,v,w),mid=p(u,v+.48*l,w+.12*l)
    fine.triangle(base,tip,mid,j%5?blue:gold,2)
    fine.triangle(base,tip,p(u,v-.37*l,w-.18*l),steel)
    fine.triangle(base,p(u-l*1.45,v+.43*l,w),p(u-l*1.45,v-.4*l,w),green)
  }
}

const palettes=[
  [0x8b2549,0xee3850,0xff7150,0xffc670],
  [0x582a76,0x844491,0xe76dba,0xffb8c8],
  [0x72354d,0xce5027,0xff943d,0xffde86],
  [0x146378,0x22999b,0x46ddd2,0x92ffef],
]
function reef(g,i){
  const tall=i%3===0
  garden(g,tall)
  const h=tall?20:32
  coral(g,-9,-9,0,h,.14,palettes[(i-1)%4])
  coral(g,13,-7,-6,h*.73,.98,palettes[i%4],3)
  if(!tall)coral(g,4,-8,11,h*.88,-.81,palettes[(i+1)%4],3)
  if(i%2)shoal(g,5,h*2.4,12,22)
}

// Fishery boats sit at different angles of heel. The bow, keel and stern
// are distinct cross-sections, with a stepped bridge aft and net booms forward.
function trawler(g,i){
  const {p,rod,b,fine,block,drum,arc,random}=g
  const hull=i===1?red:i===2?teal:i===6?0x8d4459:rust
  g.reefFoot(-5,10,0,43)
  const sections=[[-49,13,3],[-34,17,1],[-9,18,0],[18,17,0],[36,12,2],[47,6,5],[54,.6,8]]
  const belt=(h,width)=>[...sections.map(([x,r,k])=>p(x*width,33+h+k,r*width)),
    ...sections.toReversed().map(([x,r,k])=>p(x*width,33+h+k,-r*width))]
  const stripes=[[-38,.58,ink],[-23,.88,rust],[-17,.96,ink],[-14,.99,hull],[-3,1,salt],[-1,1.02,steel],[2,1.02,0]]
  for(let j=1;j<stripes.length;j++){
    b.join(belt(...stripes[j-1]),belt(...stripes[j]),stripes[j-1][2],j<5?5:0)
  }
  b.cap(belt(2,1.02),0x8f694f)
  for(const s of sides){
    for(let j=-4;j<4;j++){
      const x=j*8
      block(x,27,s*(17.29-.002*x*x),4.84,3.62,1.9,ink,0,fine)
      block(x,27,s*(17.55-.002*x*x),3.48,2.46,2,j%3===0?gold:blue,2,fine)
      const broken=(i+j)%4===0||(i===6&&j<0)
      const y=broken?37:40
      rod([x,35,s*15],[x+(broken?2:0),y,s*15],.42,salt)
      if(j<3&&!broken)rod([x,y,s*15],[x+8,40,s*15],.39,salt)
      if((i+j)%2===0){
        const depth=s*(17.96-.002*x*x)
        const drop=6+5*sin(x+i)
        // Torn kelp attached to the gunwale and the portholes.
        arc(6,t=>[x-2+3.3*sin(t*4+i),35-t*(9+drop),depth+s*2.8*sin(t*2)],1.18,.26,green,5)
      }
    }
    for(let j=0;j<5;j++)block(-37+j*6.1,55,s*11.45,4.75,5.69,.71,(j+i)%3?0x244b66:gold,(j+i)%3?0:2,fine)
  }
  for(const s of sides)for(let j=0;j<3;j++){
    const x=6+j*6,z=s*(17.78-j*.37)
    const mark=(u,y)=>p(x+u,y,z+s*.71)
    b.triangle(mark(-4,21),mark(1,21),mark(3,14+j),bronze,5)
    b.triangle(mark(-3,30),mark(-2,27),mark(3,28),rust,5)
  }
  block(-24,43,0,28,17,21,salt)
  block(-25,51,0,34,2.16,24,ink)
  block(-25,55,0,31,8,22.42,steel)
  block(-25,60,0,34,2.64,25.4,hull)
  for(let j=0;j<4;j++)block(-9.1,55,-8+j*5.3,1,5.3,3.8,ice,2,fine)
  for(const [y,h,r,c] of [[62,23,5.66,ink],[71,6,5.8,red],[76,4,6.05,steel]])drum(-35,y,0,r,h,c)
  for(let j=0;j<3;j++)block(5+j*9,38,-7,7.9,7,12,[brass,green,red][j])
  const m=i%3===0?8:17,top=i===8?67:103
  rod([m,35,0],[m-6,top,0],1.72,bronze,0,.84,8,b)
  rod([m-15,top-10,0],[m+6,top-10,0],.87,salt)
  rod([m-6,top-23,-19],[m-6,top-23,19],.91,ink)
  for(const s of sides){
    rod([m,37,s*4],[m+18,66,s*16],1.28,brass,0,.89,6,b)
    rod([m+18,66,s*16],[m+18,59,s*16],.36,ink)
    rod([m-6,top,0],[m+18,66,s*16],.27,gold)
    arc(8,t=>[blend(m-6,-35,t),blend(top,61,t)-8*sin(t*PI),s*10*t],.18,.18,steel)
  }
  arc(10,t=>[blend(m-6,47,t),blend(top,42,t)-11*sin(t*PI),0],.31,.27,gold)
  drum(m-6,top+1,0,1.4,3,red,6)
  // The captain's trawler carries 北岸 in illuminated lettering.
  if(i===6) {
    for(const s of sides)block(-22,43,10.81*s,22,12,.68,ink,0,fine)
    block(-49.1,29,0,1,12,22,ink,0,fine)
    const strokes=[
      [[-8,2],[-6,2]], [[-6,4],[-6,-4]], [[-9,-3],[-6,-2]],
      [[-4,4],[-4,-3],[-1,-3],[-1,-1]], [[-1,2],[-4,1]],
      [[2,4],[2,2],[9,2],[9,4]], [[5.5,4.8],[5.5,2]],
      [[9,.5],[2,.5],[1.9,-2],[1,-4]], [[3,-1],[8,-1]],
      [[3,-2.6],[9,-2.6]], [[5.7,-1],[5.7,-4.8]],
    ]
    const faces=[
      ([u,v])=>[u-22,v+43,11.3],
      ([u,v])=>[-u-22,v+43,-11.3],
      ([u,v])=>[-49.82,v+29,u],
    ]
    for(const point of faces)for(const line of strokes)for(let j=1;j<line.length;j++){
      rod(point(line[j-1]),point(line[j]),.34,honey,2)
    }
  }
  if(i%2)shoal(g,0,51,20,28)
  coral(g,24,26,13,5+random()*2,.6,palettes[i%4],3)
}

function anchor({rod,arc,block,drum,p,fine,reefFoot}){
  reefFoot(0,10,0,32)
  block(0,9,0,58,26,23,steel)
  for(let j=-2;j<=2;j++)block(j*11,24,0,9,6,17,j%2?rust:teal)
  arc(18,t=>[9*cos(t*tau),76+9*sin(t*tau),0],2.8,2.8,bronze)
  rod([0,15,0],[0,69,0],4.26,steel,0,3.25,9)
  rod([-24,58,0],[24,58,0],2.8,brass)
  for(const s of sides){
    arc(8,t=>[s*33*sin(t*1.29),13+26*(1-cos(1.58*t)),0],4.55,2.47,ink)
    fine.triangle(p(s*18,42,0),p(s*34,53,0),p(s*34,31,0),bronze)
    drum(s*24,58,0,4.8,8,red)
  }
}

// Articulated vertebrae follow the old animal's centreline. Uneven and
// snapped ribs climb from the joints, leaving a recognisable curved cavity.
function skeleton(g,i){
  const {arc,ball,rod,reefFoot,random,b}=g
  const fossil=0xffe0ae,aged=0xc6a176
  const complete=i===1||i===5||i===9
  const n=complete?14:8
  const phase=i*.85
  const spine=t=>[(t-.5)*(complete?108:70),13+7*sin(t*PI)+6*t,12*sin(t*PI+phase)]
  for(const t of [.13,.37,.58,.82]){
    const [x,y,z]=spine(t)
    reefFoot(x,y+2,z,25)
  }
  for(let j=0;j<n;j++){
    const t=j/n,base=spine(t)
    const [x,y,z]=base
    const r=5.36+2*sin(PI*t)
    rod(base,spine((j+1)/n),r*.78,aged,5,r*.78,8,b)
    ball(x,y,z,3.87,r,r*1.54,fossil,5,9,b)
    rod(base,[x-6,y+18,z],3.18,aged,5,.71)
    for(const s of sides){
      if(!complete&&j%3===1&&s<0)continue
      const broken=random()>.76
      const angle=broken?.91+random():2.32+.49*random()
      const w=(19+17*sin(t*PI))*(.82+.19*random())
      const h=w*(complete?1.67:1.24)
      const at=f=>[x+13*f*f+(t-.5)*f*14,y+h*(1-cos(f*angle)),z+s*w*sin(f*angle)]
      arc(11,at,4.18,broken?2.98:.52,j%4?fossil:0xeac493,5,b,7)
      if(broken)ball(...at(1),2.9,1.77,2.82,ice,6)
    }
  }
  if(complete)shoal(g,11,47,9,52)
  coral(g,10,5,16,11,.45,palettes[3],3)
}

function skull(g,i){
  const {b,p,rod,arc,ball,reefFoot}=g
  // Raised occipital plate with hollow eye sockets, nasal ridges and two
  // long bowed mandibles half buried in the floor of the trench.
  const bone=0xf7d5a3
  reefFoot(-16,19,0,34)
  ball(-18,33,0,25,29,24,bone,5,15,b)
  for(const s of sides){
    ball(-16,37,s*21,11,12,5,ink,0,12,b)
    arc(14,t=>[-16+12*cos(t*tau),37+12.6*sin(t*tau),s*24],3.1,3.1,bone,5,b,7)
    rod([-38,38,s*9],[-49,65,s*33],7.8,bone,5,.84,10,b)
    const jaw=t=>[-21+t*78,23-6*sin(PI*t),s*(21-18*t*t)]
    const beak=t=>[-8+t*67,39-13*t,s*(15-14*t*t)]
    arc(9,jaw,6,1.76,bone,5,b,8)
    arc(9,beak,8.25,2,bone,5,b,8)
    for(let j=0;j<13;j++){
      const t=j/14
      const a=beak(t),d=jaw(.2+t*.8)
      rod(a,[d[0]-1,blend(a[1],d[1],.58),d[2]],1.24,0xffecc9,0,.16)
    }
    b.triangle(p(-11,52,s*9),p(43,31,s*5),p(-18,36,s*18),0xeac086,5)
  }
  coral(g,-20,51,0,9,.4,palettes[i%3],3)
  shoal(g,-9,68,14,19)
}

function fishery(g,i){
  const {b,rod,drum,ball,random,arc}=g
  const n=20, h=i===1?101:66+i*4
  const point=(j,k)=>{
    const a=j*tau/n
    const r=26+10*k+1.53*sin(5*a+k)
    return [r*cos(a)+4*sin(PI*k),13+h*k+3*sin(3*a+k)+6*cos(a+i),r*sin(a)]
  }
  for(let j=0;j<n;j++){
    const tip=point(j,1)
    if(j%4===0){
      g.pile(tip,2.04,1.25)
      drum(tip[0],tip[1]+4,tip[2],2.2,7,j%8===0?gold:ice,2)
      arc(6,t=>[tip[0]*(1+.34*t),blend(tip[1],-11,t)-7*sin(PI*t),tip[2]*(1+.34*t)],.51,.55,steel)
    }
    const gap=(i===3&&j>11&&j<16)||(i===7&&j>16)
    if(!gap)rod(tip,point(j+1,1),1.52,brass,0,1.5,7,b)
    if(j%2===0&&!gap)ball(...tip,2.76,3.58,2.76,j%4?red:salt,2)
    for(let k=0;k<5;k++){
      if(gap&&k>0)continue
      const v=k/5,w=v+.2
      const start=point(j,v),end=point(j,w)
      rod(start,end,.56,steel)
      rod(start,point(j+1,v),.42,k%3===0?teal:blue,k%3===0?2:0)
      rod(start,point(j+1,w),.3,0x88cecf)
      rod(end,point(j+1,v),.3,0x88cecf)
    }
  }
  shoal(g,1,h*.55,2,42+Math.floor(random()*27))
}

function station(g,i){
  const {rod,block,arc,drum,b}=g
  const h=47+i*3
  for(const x of [-24,24])for(const z of [-16,16]){
    g.pile([x,h,z],2.47,2.47)
    rod([x,2,z],[-x,h,z],1.13,red)
  }
  block(0,h,0,62,4.27,42,ink)
  block(-9,h+13,-3,32,23,23,green)
  block(-9,h+26,-3,36,4,25,brass)
  for(let j=0;j<4;j++)block(-20+j*7.3,h+16,9,5.44,6.2,1,j%2?gold:ice,2)
  for(const s of sides){
    rod([16,h+4,s*4],[16,h+36,s*4],1.92,bronze,0,1.46,6,b)
    rod([16,h+36,s*4],[42,h+62,1.6*s],1.54,brass)
    rod([16,h+21,s*4],[42,h+62,1.6*s],1.21,brass)
  }
  arc(9,t=>[blend(2,42,t),h+31+29*t-8*sin(PI*t),0],.47,.42,ink)
  rod([42,h+62,0],[42,h+17,0],.61,steel)
  block(42,h+14,0,8,6,14,red)
  drum(16,h+39,0,2.5,3,gold,6)
}

function lantern(g,i){
  const {drum,rod,ball,b,arc}=g
  const h=52+i*2
  g.reefFoot(0,7,0,31)
  drum(0,8,0,26,36,0x334e67,5,16,9)
  for(const s of sides){
    arc(8,t=>[s*18*(1-t),15+(h-14)*t-6*sin(PI*t),0],1.44,.87,ink)
    rod([s*9,h,0],[s*12,h+31,0],1.88,rust,0,.62,8,b)
    drum(s*12,h+32,0,1.21,4,honey,6)
  }
  drum(0,h,0,13,9,steel,0,14)
  drum(0,h+6,0,11,3,red,2)
  drum(0,h+12,0,8,9,salt,0,5)
  drum(0,h+17,0,6,1.48,ink)
  ball(0,h+24,0,5,7.56,5,i%3?gold:ice,6,10,b)
  if(i%3===0)coral(g,-11,14,0,12,.3,palettes[1],3)
}

function lighthouse(g,i){
  const {rod,drum,block,ball,b}=g
  const h=i===10?142:104
  g.reefFoot(0,7,0,49)
  drum(0,2,0,39,26,0x253c55,5,31,14)
  drum(0,16,0,32,9,0x617685,5,26,20)
  for(let j=0;j<7;j++){
    const r=26-j*2
    drum(0,20+(h-20)*(j+.5)/7,0,r,(h-20)/7,j%2?salt:red,5,r-2,24)
    drum(0,20+(h-20)*j/7,0,r+.52,1.26,bronze,0,r+.32,24)
    for(let k=0;k<3;k++){
      const a=k*tau/3+.5*j
      const x=(r-.25)*cos(a),z=(r-.25)*sin(a)
      const y=20+(h-20)*(j+.46)/7
      ball(x,y,z,2.79,4.13,2.79,ink)
      ball(x*1.061,y,z*1.061,1.92,2.85,1.92,k===1?teal:gold,2)
    }
  }
  drum(0,h,0,13.8,9,steel,0,22.3,24)
  drum(0,h+5,0,23,2.3,bronze,0,23,24)
  drum(0,h+7,0,21,1.03,ice,2,21,24)
  const gallery=(at,r,count)=>{
    for(let j=0;j<count;j++){
      const pt=(k,y)=>[r*cos(tau*k/count),at+y,r*sin(tau*k/count)]
      rod(pt(j,0),pt(j,5.2),.48,steel)
      rod(pt(j,5.2),pt(j+1,5.2),.57,brass)
      rod(pt(j,2.4),pt(j+1,2.4),.35,steel)
    }
  }
  gallery(h+6,21.8,24)
  drum(0,h+11,0,14,6,ink)
  for(let j=0;j<8;j++){
    const r=8.8+3.1*sin(j/7*PI)
    drum(0,h+15+j*2.24,0,r,2.03,j%2?gold:honey,2,r-.81,24)
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12
    rod([13*cos(a),h+13,13*sin(a)],[13*cos(a),h+34,13*sin(a)],.78,steel,0,.66,7,b)
  }
  drum(0,h+32,0,17,3.86,steel)
  drum(0,h+35,0,18,4,red,0,16)
  drum(0,h+40,0,16,7,green,0,13)
  drum(0,h+46,0,13,6,teal,0,5)
  drum(0,h+50,0,5,2.41,brass)
  drum(0,h+59,0,1.27,16,steel)
  ball(0,h+67,0,2.46,2.69,2.46,red,6)
  block(19,24,16,18,32,20,salt)
  block(19,41,16,21,3,24,red)
  for(const x of [14,21])block(x,32,26.5,4,5,1,gold,2)
  coral(g,-18,14,14,12,.54,palettes[0],3)
}

// Use the incoming heading to turn the broad side of each landmark toward
// the approach. Independent local seeds keep edits to one reef from moving
// the wreck sites, lights, or fish in any other district.
export function reefLandmarks({area,path,place,b,fine}){
  let seed=3156+area*147
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=1;i<=10;i++){
    const ship=[1,2,4,6,8].includes(i)
    const whale=[1,5,9].includes(i)
    const light=i===1||i===10
    const extent=[i===1?36:52,ship?67:42,whale?87:64,53,light?49:36][area]
    const loc=place(i,extent)
    if(!loc)continue
    const [px,,pz]=path[i-1]
    const bearing=Math.atan2(pz-loc.z,px-loc.x)
    const lean=area===1&&ship?[0,-.24,.18,0,-.11,0,.12,0,.38][i]:.032*sin(i)
    const yaw=area===1&&i===6?.01:(random()-.5)*1.23
    const scale=[i===1?1:.7+.37*random(),ship?1.07:.8,whale?1:.79+.2*random(),.78+.23*random(),light?1:.89][area]
    const g=frame(b,fine,loc,bearing+yaw,scale,lean,random)
    if(area===0)reef(g,i)
    if(area===1) {
      if(ship)trawler(g,i)
      else if(i===3||i===9)anchor(g)
      else garden(g,i===5)
    }
    if(area===2) {
      if(i%2)skeleton(g,i)
      else if(i===2||i===6||i===10)skull(g,i)
      else garden(g,true)
    }
    if(area===3) {
      if(i===2||i===6||i===10)station(g,i)
      else if(i===4||i===8)lantern(g,i)
      else fishery(g,i)
    }
    if(area===4){
      if(light)lighthouse(g,i)
      else if(i===5)station(g,i)
      else if(i===2||i===6||i===8)lantern(g,i)
      else garden(g,false)
    }
  }
}
