// A cut into the quarry below the original overflight route. All placement
// (including the stalker's foot plane) shares this approach-relative frame.
import { Vector3 } from 'three'

export function denFrame(path) {
  const centre=new Vector3(...path[4])
  const back=new Vector3(...path[3]).sub(centre).setY(0).normalize()
  const right=new Vector3(back.z,0,-back.x)
  centre.y-=49
  const point=(x,y,z)=>centre.clone().addScaledVector(right,x).addScaledVector(back,z).setY(centre.y+y)
  return {point,back,right,centre}
}

export function carveDen({b,fine,path}){
  const {point,back}=denFrame(path)
  const yaw=Math.atan2(back.x,back.z)
  const p=(...a)=>point(...a).toArray()
  const block=(batch,x,y,z,w,h,d,c,k=0)=>batch.block(...p(x,y,z),w,h,d,c,k,yaw)
  const rod=(a,c,r,color,k=0)=>fine.rod(p(...a),p(...c),r,color,k,7)
  const {sin,cos,PI}=Math
  const shale=0x503544,black=0x241f35,ash=0x966b66,lip=0xbd7560,
    seam=0xff6523,warning=0xffbd40,aqua=0x6ffcef,steel=0x393653
  function loop(x,h,z,w,d,n,seed,rough=0){
    return Array.from({length:n},(_,j)=>{
      const t=2*PI*j/n+seed,f=1+.037*sin(5*t+seed)
      return p(x+w*f*cos(t),h+rough*cos(3*t+.7),z+d*f*sin(t))
    })
  }
  // Cut terraces, a flat walking surface and a hot vein in the cliff face.
  let last
  for(const [y,a,r,tint,k] of [[-80,61,58,black],[-25,57,55,shale],[-19,59,54,black],
      [-18,59,54,seam,6],[-15,58,54,shale],[-11,52,51,black],[-6,52,50,shale],
      [-5.4,53,50,lip],[-.8,50,48,shale],[0,49,47,ash]]){
    const next=loop(0,y,0,a,r,24,.12,y< -6?2:0)
    if(last)b.join(last,next,tint,k??5)
    last=next
  }
  b.cap(last,0x745865,8)
  for(const s of [-1,1]){
    // Two sheltering rock faces. Their tops stay clear of the flight line.
    for(const [x,z,r,h] of [[28,5.5,6.9,19],[35,6,4.8,14],[31,10,3.4,8],[40,0,3.6,10],
            [29,-31,5,11],[35,-28,3,6],[25,25,3.1,5],[37,17,3.7,7]]){
      const ledge=(y,f,rough=0)=>loop(s*(x+y*.07),y,z,f*r,1.04*f*r,8,x,rough)
      const foot=ledge(-1,1.2),mid=ledge(h*.68,.96,1.2),rim=ledge(h*.84,1,1.2),top=ledge(h,.73,1.4)
      b.join(foot,mid,shale,9);b.join(mid,rim,black,9);b.join(rim,top,shale,9);b.cap(top,lip,9)
      for(let j=0;j<8;j++){
        const k=(j+1)%8
        const a=mid[j],c=mid[k]
        if(j%3===0)fine.rod(a,c,.13,seam,6,4)
        // Garnets growing in the fractures of the basalt.
        if(j%3===1)continue
        const q0=x+1.09*r*cos(j*PI*.25+x),v0=z+1.09*r*sin(j*PI*.25+x)
        for(let m=0;m<3;m++){
          const t=j*2.4+m*1.47+x,xx=q0+cos(t)*.72,zz=v0+sin(t)*.72
          const w=.14+.37*(1+cos(t*1.11)),h0=.21+w*(1.9+sin(t*4.8))
          const stem=loop(s*xx,-.31,zz,w,w,5,t), head=loop(s*xx+cos(t)*.7,h0,zz+sin(t)*.7,w*.77,w*.77,5,t)
          const point=p(s*xx+cos(t)*.94,h0+w,zz+sin(t)*.94)
          for(let n=0;n<5;n++){
            const next=(n+1)%5
            fine.wall(stem[n],stem[next],head[next],head[n],[0x9a2b35,0xae3747,0x543568,0x40284c,0x582947][n])
            fine.triangle(head[n],head[next],point,n===2?0xff7044:0xae4356,n===2?2:0)
          }
        }
        if(j%2)continue
        const q=x+r*cos(j*.83),v=z+r*sin(j*.83)
        const root=loop(s*q,-.5,v,1.2,1.2,5,j)
        const tip=p(s*(q+1),h*(.24+.14*cos(j*x)),v+1)
        for(let a=0;a<5;a++)fine.triangle(root[a],root[(a+1)%5],tip,[0x653650,0xa0453d,0xcc5844,0xfa935c,0x391933][a])
      }
    }
    // Rails and sleepers bend out of the tunnel toward the loading bay.
    let prev
    for(let i=0;i<=27;i++){
      const z=-44+i*3, x=1.95*s+Math.max(z+7,0)**2*.005
      const edge=[x,.12,z]
      if(prev)rod(prev,edge,.105,0xd4b3aa)
      if(s<0)block(fine,x+1.95,.024,z,5.3,.048,.46,0x322d39)
      block(fine,x,.075,z,.65,.07,.44,steel)
      block(fine,x+s*.22,.14,z,.09,.09,.14,ash)
      prev=edge
    }
    // Excavated walls around the covered mine entrance.
    const stone=loop(16*s,-12,-35,13,11,10,.6)
    const crest=loop(15*s,14,-36,11,8,10,.6,2.8)
    b.join(stone,crest,shale,5);b.cap(crest,black,5)
    for(let i=0;i<4;i++){
      const z=-28-i*4.8
      block(b,s*8,5,z,1.6,10,1.2,steel)
      block(fine,s*8,1.65,z,1.7,3.23,1.31,0xe88839)
      for(let j=0;j<4;j++)block(fine,s*8,.6+j*.7,z+.69,1.72,.31,.07,black)
      rod([s*8,7,z+.6],[s*5,11,z+.6],.39,0xad5535)
      block(fine,s*6.3,10.55,z,.45,.18,2.55,aqua,2)
      if(s===1)block(b,0,11.6,z,18,1.7,1.29,steel)
    }
    for(let j=0;j<7;j++){
      const z=-24+j*9
      // Mark the exposed edge without fencing in a low-flying pilot.
      const x=s*(43-.009*z*z)
      block(fine,x,.63,z,.5,1.25,.56,black)
      block(fine,x,1.32,z,.41,.18,.45,warning,2)
      for(let i=0;i<4;i++){
        const a=1.2*j+5*i,k=.17+.08*sin(7*a)
        fine.drum(...p(x+sin(a)*2,k*.28,z+cos(a)*2),.65+sin(a)*.32,k,ash,5,5,.29)
      }
    }
  }
  block(b,0,13,-37,33,2.5,19,shale,5)
  block(b,0,6,-45,16,12,2,0x110f20)
  block(b,0,13.7,-27,24,2.3,1.7,steel)
  for(let x=-10;x<=10;x+=2)block(fine,x,13.7,-26.11,1.23,.52,.1,Math.abs(x)<5?aqua:warning,2)
}
