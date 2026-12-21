import { Vector3 } from 'three'
import { LAMP, GLASS, BLINK } from './sector-pass-kit.js'

export function wreckFrame(path){
  const centre=new Vector3(...path[8])
  const back=new Vector3(...path[7]).sub(centre).setY(0).normalize()
  const right=new Vector3(back.z,0,-back.x)
  const point=(x,y,z)=>centre.clone().addScaledVector(right,x).addScaledVector(back,z).setY(centre.y+y)
  return {point,back,masts:[point(-22,0,38),point(22,0,38)]}
}

// The collision mesh stops the strike. Only a hit on either striped
// cylinder can catch the arm. Rails and rigging have no gameplay volume.
export function mastAxis(wreck,p){
  for(const m of wreck.masts){
    const dy=p.y-m.y
    if(dy>=-40&&dy<=14&&Math.hypot(p.x-m.x,p.z-m.z)<=3.9)return m.clone().setY(p.y)
  }
}

export function buildWreckMasts({path,b,fine}){
  const {point,back,masts}=wreckFrame(path)
  const xyz=(...v)=>point(...v).toArray()
  const yaw=Math.atan2(back.x,back.z)
  const enamel=8
  const steel=0x3a5869, dark=0x18283d, rust=0xa4472a, gold=0xffbe32, ivory=0xefe4bf
  const block=(batch,x,y,z,w,h,d,c,k=0)=>batch.block(...xyz(x,y,z),w,h,d,c,k,yaw)
  const cable=(a,c,r=.12,paint=dark)=>fine.rod(xyz(...a),xyz(...c),r,paint)
  // The broken bow has settled nose down. Keep its deck directly under
  // the crossing so the recovered recorder stays accessible from above.
  const ribs=[[-23,-28],[23,-28],[31,12],[31,55],[25,72],[12,90],[0,97],[-12,90],[-25,72],[-31,55],[-31,12]]
  const section=(y,k)=>ribs.map(([x,z])=>xyz(x*k,y,z*k+30*(1-k)))
  const deck=section(-43,1), lip=section(-44.1,1.006)
  b.cap(deck,steel)
  b.join(lip,deck,ivory)
  b.join(section(-52,.99),lip,dark)
  b.join(section(-55,.97),section(-52,.99),rust)
  b.join(section(-76,.7),section(-55,.97),steel)
  b.join(section(-83,.36),section(-76,.7),dark)
  b.cap(section(-83,.36),dark,0,true)
  // Rock shelf under the keel, sunk into the existing seabed.
  for(const [x,z,r,h] of [[-10,27,15,-66],[9,4,15,-70],[4,44,13,-62],[0,62,8,-64]]){
    b.drum(...xyz(x,(h-170)/2,z),r*1.72,h+170,0x334d64,5,9,r)
  }
  for(let i=0;i<ribs.length;i++){
    const [x,z]=ribs[i], [xx,zz]=ribs[(i+1)%ribs.length]
    for(const h of [-40.9,-42])cable([x,h,z],[xx,h,zz],.115,ivory)
    const n=Math.ceil(Math.hypot(xx-x,zz-z)/5)
    for(let j=0;j<n;j++){
      const a=x+(xx-x)*j/n,c=z+(zz-z)*j/n
      cable([a,-43,c],[a,-40.8,c],.13,steel)
      if(j%2===0)fine.drum(...xyz(a,-40.7,c),.25,.46,0xffb34b,LAMP,6)
    }
  }
  // Broken wheelhouse and two recessed cargo doors.
  block(b,0,-40,-14,34,6,14,0x9cb9b8)
  block(b,0,-36.5,-14,36,1.2,16,dark)
  for(let i=-4;i<=4;i++)block(fine,i*3.5,-39,-6.9,2.95,2.3,.4,0x53bbd4,GLASS)
  for(const s of [-1,1]){
    block(b,10*s,-42,21,14,2,36,dark)
    block(fine,10*s,-40.94,21,13,.17,35,0x8e5244)
    for(let i=0;i<9;i++)block(fine,10*s,-40.78,5+4*i,13.7,.25,.65,steel)
    block(fine,3.9*s,-42.85,59,.5,.4,33,gold)
  }
  for(const [i,m] of masts.entries()){
    const x=i?22:-22,s=i?1:-1
    const drum=(y,r,h,c,k=0,solid=false,r2=r)=>(solid?b:fine).drum(m.x,m.y+y,m.z,r,h,c,k,24,r2)
    drum(-40.5,5.6,5,steel,0,true,4)
    drum(-12,3.26,52,dark,enamel,true)
    // Broad reflective bands, studded iron flanges and copper cable guides.
    for(let j=0;j<7;j++){
      const y=-35.5+j*7.4
      drum(y,3.3,4.65,gold,enamel)
      drum(y+2.32,3.37,.24,ivory)
      drum(y-2.35,3.41,.33,steel)
      drum(y+3.2,3.38,.46,0xffba38,LAMP)
      for(let a=0;a<10;a++){
        const theta=a*Math.PI/5
        fine.drum(...xyz(x+3.37*Math.sin(theta),y-2.35,38+3.37*Math.cos(theta)),.135,.41,rust,0,6)
      }
    }
    for(const y of [-29,-6,12.6]){
      drum(y,3.76,1.4,steel,0,true)
      drum(y+.73,3.65,.22,0xffcf62,LAMP)
      drum(y-.77,3.56,.24,rust)
    }
    // Two staggered rows of black diagonal warning stripes and a visible
    // steel joint on each side of the span, inside the collision collar.
    for(const j of [3,5]){
      const y=-35.5+j*7.4
      for(let i=0;i<32;i++){
        const edge=(h,k)=>{
          const a=(i+k)*Math.PI/16+.125*h
          return xyz(x+3.35*Math.cos(a),y+h,38+3.35*Math.sin(a))
        }
        if(i%4<2)for(let h=-2;h<2;h++){
          fine.wall(edge(h,0),edge(h+1,0),edge(h+1,1),edge(h,1),dark,enamel)
        }
      }
    }
    drum(14,3.44,.44,dark)
    drum(14.84,1.87,1.2,0xffa632,BLINK)
    drum(15.6,2.13,.45,steel)
    drum(17,.25,2.8,ivory)
    for(const h of [-14,9]){
      block(fine,x+s*5,h,38,8,.75,1.2,rust)
      cable([x+s*3,h-3.4,38],[x+s*7.8,h,38],.25,steel)
      block(fine,x+s*8.3,h+.6,38,1,.7,1.1,0xffaf3d,LAMP)
    }
    for(const z of [9,67]){
      cable([x+s*2,11,38],[s*26,-42,z],.15,ivory)
      cable([x+s*8,8.7,38],[s*25,-42,z],.11,steel)
    }
    for(let h=-36;h<11;h+=1.2)cable([x+s*3.48,h,37],[x+s*3.48,h,39],.13,steel)
    for(const z of [37,39])cable([x+s*3.48,-38,z],[x+s*3.48,12,z],.14,ivory)
  }
}
