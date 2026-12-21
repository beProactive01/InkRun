// Volcanic terrain and the abandoned waterworks. All geometry is baked in
// the two batches for each area. Distances are metres in the flight map.
import { ring } from './sector-pass-kit.js'
import { carveDen } from './quarry-den.js'

const {sin,cos,PI,hypot}=Math
const tau=PI*2
const basalt=0x302338, coal=0x221d33, ash=0x685067, shale=0x513547
const iron=0x354260, coalIron=0x242441, trim=0x9b9599, red=0xc14529
const paint=0xf08332, straw=0xfccf72, cream=0xf1e4bf, light=0xffad3c, blue=0x76e1ec
const hot=0xff6723
const strata=[basalt,shale,0x673749,0x48324a,coal,0x654252]
const stone=i=>strata[i%strata.length]
const mix=(a,b,f)=>a.map((n,j)=>n+(b[j]-n)*f)

// Local X runs along the slope and +Z faces the approach. Rotate the
// bearings with the valley so lanterns, cabs and headframes face the pilot.
function local({x,z,a}){
  const yaw=-a-PI/2,s=sin(yaw),c=cos(yaw)
  const p=(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v]
  function block(g,u,y,v,w,h,d,color,kind=0){
    g.block(...p(u,y,v),w,h,d,color,kind,yaw)
  }
  return {p,block}
}

// Leaning, fractured columns. The cut across the top follows one tilted
// fracture plane, shared by all the small slivers in each outcrop.
function crag(b,x,z,top,r,lean,phase,k,glow=false){
  const n=6
  const wall=(y,width,f)=>ring(x+f*lean[0],y,z+f*lean[1],width,n,phase)
  const low=wall(-15,r*1.39,0)
  const mid=wall(top*.77,r*.99,.62)
  const crest=wall(top,r*.72,1)
  const lip=wall(top-2.6,r*.81,.97)
  for(let j=0;j<n;j++){
    const dy=r*.48*cos(j*tau/n+phase)
    crest[j][1]+=dy;lip[j][1]+=dy
  }
  b.join(low,mid,stone(k),5)
  b.join(mid,lip,stone(k+2),5)
  b.join(lip,crest,glow?hot:shale,glow?6:5)
  b.cap(crest,k%3?ash:shale,5)
}

function scarp({b,fine,random},loc,r,h,crown=false){
  const {x,z,a}=loc
  const n=crown?47:23
  const off=a+PI
  const rim=[],levels=[]
  // Torn lip, inset lava basin and stepped break in the wall. No
  // cascades are coplanar with the stone beneath.
  for(let j=0;j<n;j++){
    const t=off+tau*j/n
    rim.push({dx:cos(t),dz:sin(t),f:.88+random()*.12,
      lip:1+.062*sin(3*t)-.04*cos(t*7)+.085*random()})
  }
  const sections=crown?[[0,1],[.34,.87],[.59,.68],[.65,.73],[.84,.44],[1,.34],[.95,.27],[.89,.23]]:
    [[0,1],[.5,.89],[.68,.75],[.73,.79],[.94,.62],[1,.61],[.94,.43],[.89,.39]]
  for(const [k,[u,w]] of sections.entries()){
    const layer=rim.map(({dx,dz,f,lip},j)=>{
      const d=r*f*w
      const y=k===0?-14:k===7?h*.89:h*u*lip
      return [x+d*dx,y,z+d*dz]
    })
    if(k)for(let j=0;j<n;j++){
      const next=(j+1)%n,lower=levels[k-1]
      const color=k===6?0x98452e:stone(k+Math.floor(j*.43))
      b.wall(lower[j],lower[next],layer[next],layer[j],color,5)
    }
    levels.push(layer)
  }
  b.cap(levels[7],hot,4)
  const falls=crown?[0,7,13,22,31,36,44]:[0,3,12]
  for(const [idx,first] of falls.entries()){
    const width=idx===0?2:1
    // Follow the individual rock faces. Narrow streams branch off from
    // the lip as the main flow fans out towards the valley floor.
    let prev
    for(let k=6;k>=0;k--){
      const pieces=1+Math.floor(Math.abs(sections[k+1][0]-sections[k][0])*h/16)
      for(let step=k===6?0:1;step<=pieces;step++){
        const f=step/pieces
        const span=[]
        for(let m=0;m<=width;m++){
          const j=first+m
          const [u,v,w]=mix(levels[k+1][j],levels[k][j],f)
          span.push([u+1.9*rim[j].dx,v+1.1,w+1.9*rim[j].dz])
        }
        const left=span[0],right=span[width]
        const phase=left[1]*.097+off+idx*5.8
        span[0]=mix(left,span[1],.17+.125*sin(phase)+.035*cos(phase*4.2))
        span[width]=mix(right,width===1?left:span[1],.22+.14*cos(phase*.79)+.06*sin(phase*2.1))
        const branch=mix(left,width===1?right:span[1],.027)
        if(prev){
          for(let m=0;m<width;m++)fine.wall(prev[m],span[m],span[m+1],prev[m+1],hot,4)
          if(k<=4)fine.rod(prev[width+1],branch,.59,hot,6,4,.43)
        }
        span.push(branch)
        prev=span
      }
    }
  }
  const count=crown?31:12
  for(let i=0;i<count;i++){
    const t=tau*(i+.05+random()*.51)/count+off
    const d=r*(.75+random()*.14),q=r*(.1+random()*.085)
    const y=h*(.37+random()*.44)
    crag(b,x+d*cos(t),z+d*sin(t),y,q,[-cos(t)*q*.4,-sin(t)*q*.4],t,i,i%7===2)
  }
}

export function river(env){
  const {b,fine,random,place,path}=env
  // A real continuous water main follows the south bank. Offset its
  // bends along Z, outside the flight corridor and under the rock arcs.
  const points=path.map(([x,y,z])=>[x,80+.29*y,z+81])
  for(let i=1;i<points.length;i++){
    const from=points[i-1],to=points[i]
    b.rod(from,to,5.6,iron,0,12)
    fine.rod(from.map((v,j)=>j===1?v+5.3:v),to.map((v,j)=>j===1?v+5.3:v),.68,blue,2)
    for(const t of [0,.25,.5,.75]){
      const p=mix(from,to,t),q=mix(from,to,t+.019)
      b.rod(p,q,6.51,t===0?paint:trim,0,12)
      if(t===0||t===.5){
        b.drum(p[0],p[1]/2-8,p[2],6.61,p[1]+9,coalIron,0,9,3.74)
        b.block(p[0],p[1]-6,p[2],13,4.1,15,red)
      }
    }
  }
  for(const i of [1,4,7,9]){
    const loc=place(i,59)
    if(loc)scarp(env,loc,54,loc.y+61+random()*64)
  }
  // Wind-cut spans with eroded ends and an irregular underside.
  for(const i of [2,6]){
    const [x,y,z]=path[i]
    const p=local({x,z,a:PI}).p
    for(const s of [-1,1]){
      crag(b,x,z+s*107,y+89,31,[3,-s*14],i*.76,3)
      crag(b,x+17,z+s*108,y+46,24,[4,-s*16],i*.62,5,true)
    }
    let prior
    for(let j=0;j<=16;j++){
      const f=j/16,u=(f-.5)*201,k=sin(f*PI)
      const h=y+36+53*k+random()*5
      const loop=[]
      for(let v=0;v<8;v++){
        const a=tau*v/8,w=1+random()*.19
        loop.push(p(u,h+15*w*cos(a),9*sin(3*f)+20*w*sin(a)))
      }
      if(j)b.join(prior,loop,j%4?shale:basalt,5)
      if(j%3===1)fine.rod(loop[4],[x+6,h-26,z-u],3.8,shale,5,5,.31)
      prior=loop
    }
  }
}

function wheel({b,fine},{p,block},x,y,z,r){
  // Teeth on both sides of a hollow bucket-wheel, with exposed spokes,
  // scoops, counterweight, lattice boom and paired suspension cables.
  const at=(a,s,d)=>p(x+r*s*cos(a),y+r*s*sin(a),z+d)
  const n=16
  for(const side of [-1,1]){
    const d=side*3.8
    for(let k=0;k<n;k++){
      const a=k*tau/n,c=(k+1)*tau/n
      b.rod(at(a,1,d),at(c,1,d),1.9,paint,0,5)
      fine.rod(at(a,.82,d),at(c,.82,d),.84,trim,0,4)
      fine.rod(at(a,.87,d),at(a+.12,.19,d),.74,k%2?trim:iron,0,4)
      if(k%2===0)fine.rod(at(a,.9,d),at(a,1.08,d),.56,straw,2,4)
    }
  }
  for(let j=0;j<n;j++){
    const a=j*tau/n
    b.rod(at(a,1.01,-4.5),at(a,1.01,4.5),2.45,coalIron,0,5)
    fine.wall(at(a,1.05,4.8),at(a,1.05,-4.8),at(a+.13,1.17,-4.8),at(a+.13,1.17,4.8),cream)
    fine.wall(at(a,1.05,4.8),at(a+.1,1.11,4.8),at(a+.1,1.11,-4.8),at(a,1.05,-4.8),red)
  }
  b.rod(p(x,y,z-9),p(x,y,z+7),r*.23,iron,0,12)
  fine.rod(p(x,y,z+7),p(x,y,z+8),r*.16,straw,2,12)
  block(b,-12,y-21,-7,26,12,24,iron)
  block(fine,-12,y-14,-7,29,2,26,paint)
  for(const s of [-1,1]){
    const pivot=p(-14,y+33,-7+s*6)
    for(const k of [-24,0])b.rod(p(k,y-17,-7+s*6),pivot,1.55,red,0,5)
    fine.rod(pivot,p(x,y+4,z-7),.42,trim,0,4)
    fine.rod(pivot,p(-47,y-8,z-7),.55,coalIron,0,4)
    for(const dz of [0,-8])b.rod(p(-48,y-9+dz,z-9+s*2),p(x,y+dz,z-9+s*2),1.66,paint)
  }
  block(b,-42,y-18,z-8,16,21,16,red)
  block(fine,-42,y-14,z+1,13,4,1,cream)
  block(fine,-14,y+34,-7,3,3,16,light,2)
}

export function quarry(env){
  carveDen(env)
  const {b,fine,place,random}=env
  for(const i of [1,2,3,4,5,6,7,8,9]){
    const loc=place(i,64)
    if(!loc)continue
    const {x,y,z,a}=loc
    const frame=local(loc),{p,block}=frame
    const excavator=i===1||i===5||i===8
    // Broad benches are cut into one another. Amber working lights pick
    // out the edge of each cut, in contrast to the garnet-bearing seam.
    const level=y+(excavator?37:43+random()*72)
    let base=ring(x,-18,z,61,10,a)
    for(let j=0;j<4;j++){
      const r=58-j*8
      const h=level*(.46+j*.18)
      const next=ring(x,h,z,r,10,a)
      b.join(base,next,stone(j+2),5);b.cap(next,ash,5)
      for(let k=0;k<4;k++){
        const u=next[(4+k)%10],v=next[(5+k)%10]
        if((k+j+i)%3)fine.rod(u,v,.45,light,6,4)
      }
      base=ring(x,h,z,r-6,10,a)
    }
    if(excavator){
      block(b,-12,level+8,-7,18,19,19,coalIron)
      wheel(env,frame,24,level+36,16,i===1?29:24)
      continue
    }
    if(i%2){
      block(b,-9,level+8,0,37,16,18,iron)
      block(b,-9,level+18,0,40,4,20,red)
      for(let k=0;k<7;k++)block(fine,k*4-21,level+10,9.12,2.8,4,.58,k===3?blue:straw,2)
    }
    for(let k=0;k<11;k++){
      const t=k*2.4+a,d=8+random()*22
      const r=4+random()*7,h=level+8+random()**1.7*61
      const xx=x+d*cos(t),zz=z+d*sin(t)
      const lean=7+random()*11
      const lo=ring(xx,level-26,zz,r,5,t)
      const mid=ring(xx+lean*cos(t),h-9,zz+lean*sin(t),r*.78,5,t+.17)
      const tip=[mid[1][0],h+random()*8,mid[1][2]]
      for(let v=0;v<5;v++){
        const next=(v+1)%5
        const tint=[0xa44950,0x592d47,0x3c2744,0xe67350,0x722e42][(v+k)%5]
        b.wall(lo[v],lo[next],mid[next],mid[v],tint,5)
        b.triangle(mid[v],mid[next],tip,v===1?0xee9566:tint)
        if(v===2&&k%3===0)fine.rod(mid[v],mix(mid[v],lo[v],.29),.6,hot,6,4,.15)
      }
    }
  }
}

export function railway({b,fine,path}){
  // The track centreline stays on the north side of the entire valley.
  // Both rails share their endpoints at every bend of the viaduct.
  const pts=path.map(([x,,z],i)=>[x,155-3*i,z-87])
  pts.unshift([-1114,158,-1182])
  pts.push([886,122,-1366])
  // The rails disappear under two stone portals. An inset shutter keeps
  // the mouth readable as a closed service tunnel from the flight path.
  for(const s of [-1,1]){
    const [x,y,z]=pts.at(s<0?0:-1)
    const {block,p}=local({x,z,a:s<0?PI:0})
    for(let j=-3;j<=3;j++){
      const d=26+13*cos(j*2.1)
      crag(b,x+s*(d+30),z+23*j,y+28+7*j+35*cos(1.45*j),32,[0,j*3],j,4)
    }
    block(b,0,y*.5-9,0,68,y+18,40,shale,5)
    block(b,0,y+14,-9,38,32,17,coalIron)
    for(const k of [-1,1]){
      block(b,17*k,y+12,3,7,27,19,iron)
      block(fine,17*k,y+14,12.8,1.2,19,.82,paint)
      block(fine,17*k,y+21,13,1.5,4,.9,light,2)
    }
    block(b,0,y+27,4,44,6,20,iron)
    block(fine,0,y+29,14,41,1.44,1,red)
    for(let j=0;j<7;j++)fine.rod(p(-13,y+2+j*3,0),p(13,y+2+j*3,0),.42,iron)
  }
  for(let i=1;i<pts.length;i++){
    const from=pts[i-1],to=pts[i]
    const yaw=-Math.atan2(to[2]-from[2],to[0]-from[0])
    const len=hypot(to[0]-from[0],to[2]-from[2])
    const p=(f,h=0,v=0)=>{
      const [x,y,z]=mix(from,to,f)
      return [x,y+h,z+v]
    }
    function box(g,t,h,z,u,v,w,c,k=0){g.block(...p(t,h,z),u,v,w,c,k,yaw)}
    for(const side of [-1,1]){
      const z=side*9
      b.wall(p(0,0,z),p(1,0,z),p(1,-4,z),p(0,-4,z),coalIron)
      fine.rod(p(0,-1,z+.2),p(1,-1,z+.2),.57,paint,0,4)
      b.rod(p(0,.65,z*.46),p(1,.65,z*.46),.65,trim,0,5)
      const low=i%3===0?-31:-18
      let end
      for(let j=0;j<10;j++){
        const t=j/10,s=(j+1)/10
        const a=end||p(t,low,z)
        end=p(s,low+sin(s*PI)*(i%3===0?21:4),z)
        b.rod(a,end,1.4,red)
        fine.rod(j%2?p(s,-4,z):p(t,-4,z),j%2?a:end,.75,iron,0,4)
        if(j%2===0)fine.rod(a,p(t,-4,z),.62,trim,0,4)
      }
      for(let j=0;j<=4;j++){
        const v=p(j/4,0,z)
        fine.rod(v,p(j/4,2.9,z),.31,iron,0,4)
        if(j%2===0)box(fine,j/4,3,z,2,.86,.89,light,2)
      }
      fine.rod(p(0,2.66,z),p(1,2.66,z),.3,trim,0,4)
    }
    b.wall(p(0,0,-9),p(1,0,-9),p(1,0,9),p(0,0,9),iron)
    b.wall(p(0,-4,-9),p(1,-4,-9),p(1,-4,9),p(0,-4,9),coalIron)
    for(let j=0;j<18;j++)box(fine,(j+.5)/18,.19,0,1.51,.63,13.5,shale)
    for(const t of (i===pts.length-1?[0,1]:[0])){
      const [x,y,z]=p(t)
      b.drum(x,y*.5-12,z,14,y+5,0x604852,5,8,8)
      b.drum(x,y-23,z,9.7,19,coalIron,0,8,14)
      b.block(x,y-12,z,23,19,23,iron)
      for(const dy of [21,13,6])fine.block(x,y-dy,z,24,2,24,dy===13?paint:red)
      if(i%3===1&&i>1){
        for(const s of [-1,1]){
          const peak=[x,y+49,z+12*s]
          b.rod([x,y-21,z+10*s],peak,2.4,red,0,6,1.68)
          for(const anchor of [pts[i-2],to]){
            const foot=mix(from,anchor,.34)
            foot[2]+=s*9
            fine.rod(peak,foot,.48,trim,0,4)
          }
        }
        b.block(x,y+49,z,6,4.8,30,cream)
        fine.block(x,y+52,z,4.1,2.2,4.1,red,6)
      }
    }
    if(i===3||i===4||i===9){
      for(let j=0;j<6;j++){
        const t=(j+.5)/6
        const engine=j===0&&i!==4
        const length=len/6-2
        box(b,t,3.9,0,length+1.3,3.65,11,coalIron)
        for(const s of [-1,1]){
          const ax=p(t+s*.041,2,0)
          fine.rod([ax[0],ax[1],ax[2]-5],[ax[0],ax[1],ax[2]+5],1.66,iron,0,7)
        }
        if(engine){
          box(b,t,10,0,length,10,11,red)
          box(b,t-.028,16,0,12,4.3,11,iron)
          box(fine,t-.03,13.6,.16,11,3.7,11.4,blue,2)
          box(fine,t,8.3,0,length,1.04,11.7,cream)
          b.drum(...p(t+.045,17,0),2.8,6,coalIron)
          const [cx,cy,cz]=p(t)
          const {p:at,block}=local({x:cx,z:cz,a:-yaw-PI/2})
          const nose=-length*.5
          block(fine,nose-.28,cy+13,0,1.2,5,10.6,coalIron)
          block(fine,nose-.86,cy+15.82,0,2.35,.63,11.7,iron)
          block(fine,nose-.63,cy+9.5,0,1.3,1.52,10.9,red)
          block(fine,nose-.78,cy+5.6,0,1.6,1.7,11.6,coalIron)
          for(const s of [-1,1]){
            block(fine,nose-.95,cy+13.21,s*2.46,.27,3.14,4.14,blue,2)
            block(fine,nose-1.34,cy+9.58,s*3.96,.28,.86,2.14,cream,2)
            block(fine,nose-1.64,cy+5.61,s*3,.27,.93,1.59,paint)
            block(fine,5,cy+12,s*5.56,8,4.32,.31,coalIron)
            for(let k=0;k<6;k++)block(fine,2+k*1.2,cy+12,s*5.78,.39,3.46,.36,trim)
            for(const u of [0,5,10])block(fine,u,cy+7.65,s*6.36,.21,3.9,.24,cream)
            fine.rod(at(-.2,cy+9.61,s*6.36),at(10.2,cy+9.61,s*6.36),.19,cream,0,4)
            block(fine,5,cy+5.91,s*6,11,.38,1.8,iron)
          }
        }else{
          const c=i===9?0x974633:0x6c879b
          b.rod(p(t-.065,11,0),p(t+.065,11,0),6.1,c,0,12)
          for(const f of [-.051,0,.051])fine.rod(p(t+f-.004,11),p(t+f+.004,11),6.38,f?iron:straw,0,12)
          b.drum(...p(t,17,0),2,2.4,red,0,8)
        }
      }
    }
  }
}

export function waterworks({b,fine,place,random}){
  for(const i of [1,2,3,4,6,7,8,9,10]){
    const loc=place(i,66)
    if(!loc)continue
    const {x,y,z}=loc,{p,block}=local(loc)
    const level=y+32
    b.drum(x,level/2-7,z,58,level+14,basalt,5,11,48)
    b.drum(x,level,z,48,3,iron,0,11)
    if(i===2||i===4||i===7||i===10){
      // Hyperbolic cooling shell on V-shaped piers with a hollow lip.
      const h=79+random()*50
      const n=21
      const sections=[[.12,36],[.24,31.1],[.48,23.7],[.68,20.4],[.83,21.4],[.96,24.7],[1,26.1],[1,22],[.81,18.1]]
      let bottom
      for(let k=0;k<sections.length;k++){
        const [f,r]=sections[k],loop=ring(x,level+f*h,z,r,n)
        if(bottom)b.join(bottom,loop,k===5?red:k>5?iron:k===3?0xcbb2a0:0x99888e,0)
        else for(let j=0;j<n;j++){
          const foot=mix(loop[j],loop[(j+1)%n],.5)
          foot[1]=level
          for(const edge of [j,(j+1)%n])b.rod(foot,loop[edge],1.04,trim,0,4)
        }
        bottom=loop
      }
      b.cap(bottom,coalIron)
      for(let j=0;j<7;j++){
        const a=j*tau/7
        fine.drum(x+cos(a)*24,level+h+1,z+sin(a)*24,.83,2,hot,6,6)
      }
      continue
    }
    block(b,-7,level+16,-9,54,33,36,iron)
    for(let j=0;j<3;j++){
      const x=j*15-22
      block(b,x,level+37,-12,15,13+j*4,23,j?red:iron)
      const top=level+62+(i===3?34:0)+random()*38
      const [u,,v]=p(x,0,-12)
      b.drum(u,(top+level+30)/2,v,4.8,top-level-30,coalIron,0,9,3.2)
      fine.drum(u,top-5,v,4.62,7,red,0,9)
      fine.drum(u,top-1,v,4.66,1.3,light,2,9)
      for(let k=0;k<3;k++)block(fine,x+4*k-4,level+24,9.1,2.9,6,.55,k%2?blue:light,2)
    }
    for(const s of [-1,1]){
      const [u,,v]=p(s*21,0,22)
      const h=19+random()*16
      b.drum(u,level+h*.5,v,12,h,trim,0,14)
      b.drum(u,level+h,v,12,4,red,0,14,7)
      fine.drum(u,level+h-.55,v,12.3,1.4,blue,2,14)
      b.rod(p(s*21,level+h+3,22),p(s*21,level+h+13,22),1.77,iron)
      b.rod(p(s*21,level+h+13,22),p(s*21,level+h+13,-8),1.77,iron)
      b.rod(p(s*21,level+h+13,-8),p(s*21,level+26,-8),1.77,iron)
    }
  }
}

export function crater(env){
  const {b,fine,place,random}=env
  // The route folds around a single large volcanic cone. It stays visible
  // across the turns, so its glowing rim provides an orientation landmark.
  scarp(env,{x:-135,z:-433,a:0},149,353,true)
  for(const i of [1,3,5,6,7,8,10]){
    const loc=place(i,61)
    if(!loc)continue
    const {x,y,z,a}=loc
    if(i===3||i===6||i===8){
      scarp(env,loc,56,y+87+random()*67)
    }else if(i===10){
      const {p,block}=local(loc)
      const top=y+101
      for(const s of [-1,1]){
        const [u,,v]=p(s*31,0,0)
        b.drum(u,top/2-9,v,17,top+18,iron,0,9,12)
        b.drum(u,top-14,v,13.5,17,red,0,9)
        b.drum(u,top-5,v,13.5,1.6,light,2,9)
        fine.drum(u,top+2,v,3.6,6,trim)
      }
      block(b,0,top-15,0,66,13,19,coalIron)
      block(b,0,(top-32)/2,0,52,top+4,17,trim)
      for(let j=0;j<12;j++){
        const h=top-29-j*9
        block(fine,0,h,10,51,3,3,iron)
        if(j%3===1)for(const s of [-1,1])block(fine,18*s,h,11.6,9,.96,.4,paint)
      }
      for(const s of [-1,1]){
        const x=31*s
        b.rod(p(x,top-45,10),p(x,8,42),4,iron,0,6,8)
        block(fine,x,top-30,13.4,3,26,1,red)
        block(fine,x,top+5,0,5,1,5,hot,6)
        for(const r of [0,1,2])block(fine,x,top-17-r*4,14,2.3,2,1,light,2)
      }
      block(b,0,top-3,1,24,11,14,iron)
      block(fine,0,top+3,1,27,2,17,red)
      for(let j=-2;j<=2;j++)block(fine,j*4.3,top-2,8,3.6,4,1,cream,2)
      block(fine,0,top-14,10,42,2,1,blue,2)
    }else{
      const teeth=6+i%5
      for(let j=0;j<teeth;j++){
        const t=a+tau*j/teeth,w=8+random()*10
        const d=24+random()*13
        const h=y+32+random()**1.6*103
        crag(b,x+cos(t)*d,z+sin(t)*d,h,w,[9*cos(t),9*sin(t)],t,j,j%4===0)
      }
      b.drum(x,y*.5,z,31,y+17,shale,5,11,26)
      b.drum(x,y+9,z,22,3,hot,4,11)
    }
  }
}
