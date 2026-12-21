import * as T from 'three'
import {kit,tau,V} from './sector-archive-kit.js'
const {sin,cos,PI,abs}=Math
const ink=0x0d2035,navy=0x162f4c,steel=0x477690,silver=0x92bdca,teal=0x147378
const brass=0xd38c4f,gold=0xffb739,cream=0xffe3a0,ice=0x65fff1,red=0xe24d30
const sides=[-1,1]

export function station({solid,art,track,opaque,scene,animate}){
  const at=(...p)=>{solid.at(...p);art.at(...p)}
  function rotor(model,x,y,z,angle=0){
    const o=model.flush(scene,opaque)
    o.position.set(x,y,z)
    o.rotation.order='YXZ'
    o.rotation.y=angle
    return o
  }
  function beacon(i,s){
    const p=track(i+.5)
    const x=p.x+61*s,z=p.z, h=40+(i*31)%84
    const col=i<6?0x356b82:i<12?0x665991:0xd3933e
    at(x,0,z)
    const neck=(a,b,r,m,c,k=0)=>{
      solid.pipe(c,V(0,a,0),V(0,b,0),r,k,16,m)
    }
    neck(-2,16,15,12,navy)
    neck(16,h-13,10,6,steel)
    neck(h-13,h-7,7,13,brass,1)
    neck(h-7,h+6,12,12,navy)
    neck(h+6,h+11,12,5,col)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      const pos=(r,b,y)=>V(r*cos(b),y,r*sin(b))
      art.face(pos(12.22,a,h-4),pos(12.22,a+.45,h-4),pos(12.22,a+.45,h+3),pos(12.22,a,h+3),j%5?cream:steel,j%5?2:0)
      art.beam(steel,pos(12.3,a,h-5),pos(12.3,a,h+6),.88)
      art.beam(ink,pos(10.3,a,15),pos(6.8,a,h-13),1.4)
      if(j%2)art.beam(ice,pos(11,a,16),pos(7.1,a,h-13),.49,.51,3)
    }
    for(const y of [h-7,h+5,15]){
      art.pipe(brass,V(0,y-1,0),V(0,y+1,0),13.3,1,20)
      art.pipe(ice,V(0,y,0),V(0,y+.48,0),13.48,2,20)
    }
    art.pipe(steel,V(0,h+8,0),V(0,h+25,0),1.18,0,8)
    art.pipe(red,V(0,h+25,0),V(0,h+27,0),1.27,7,10)
    if(i>=6&&i<12){
      const dish=kit()
      dish.pipe(ink,V(0,0,-5),V(0,0,0),3,0,12,7)
      dish.ring(brass,0,0,.3,7,1,1.5,1,22)
      dish.ring(ice,0,0,.87,5.8,.7,.71,2,22)
      for(let j=0;j<4;j++){
        const a=j*PI*.5
        dish.beam(silver,V(0,0,5),V(cos(a)*7,sin(a)*7,0),.68)
      }
      dish.pipe(ice,V(0,0,4),V(0,0,6),1.2,2)
      const o=rotor(dish,x,h+18,z)
      o.rotation.x=-.38
      animate.push(t=>{o.rotation.y=t*.57+i})
    }
    at()
  }

  // Passenger cars hang off the failed upper line. The windscreens,
  // clerestory, steps, passenger windows, doors and suspension are
  // modelled on all sides so flying below a carriage still reads clearly.
  function carriage(i,s,h,pitch,roll,cross=false){
    const p=track(i+.5),m=track(i).x-track(i+1).x
    const x=p.x+s*60,z=p.z,y=h
    const a=Math.atan2(m,57)+(cross?PI/2:0)
    at(x,y,z,pitch,a,roll)
    const cut=(z,w,h,r)=>{
      return [V(w-r,h,z),V(-w+r,h,z),V(-w,h-r,z),V(-w,-h+r,z),
        V(-w+r,-h,z),V(w-r,-h,z),V(w,-h+r,z),V(w,h-r,z)]
    }
    const l=cross?40:30
    solid.slab(cut(-l,10,10,2),cut(l,10,10,2),i%2?0xbc4933:0xd78e38)
    solid.box(navy,0,-10.7,0,17,3.5,l*1.96)
    art.box(ink,0,10.4,0,14.5,1.51,l*1.88)
    for(const side of sides){
      const w=side*10.15
      art.box(cream,w,-2.8,0,.56,2.16,l*2)
      art.box(navy,w,-6.4,0,.59,2.83,l*2)
      art.box(brass,w,6.88,0,.5,1.04,l*2,1)
      art.box(ink,w,2.41,0,.51,6.73,l*1.99)
      const count=cross?11:9
      for(let k=0;k<count;k++){
        const dz=(k-(count-1)*.5)*2*l/count
        if(k===2||k===count-3){
          art.box(steel,w*1.025,-.24,dz,.94,13.28,6.1)
          for(const j of sides)art.box(cream,w*1.08,2.32,dz+j*1.33,.28,5,1.97)
          art.box(silver,w*1.09,-6.77,dz,1.8,.6,7.3)
        }else{
          const lit=(i+k)%5!==2
          art.box(lit?cream:steel,w*1.024,2.41,dz,.63,5.2,5.76,lit?2:0)
          art.box(navy,w*1.064,3.51,dz,.27,.36,5.73)
          if(k%4===0)art.beam(steel,V(w*1.07,5,dz-2.54),V(w*1.07,.06,dz+1.5),.39,.32)
        }
      }
      const dz=l*side
      art.box(ink,0,1.84,dz,16,9.56,1.32)
      for(const j of sides){
        art.box(0x376b7b,j*3.76,2.12,side*(l+.68),6.84,7.14,.26)
        art.box(brass,j*6.8,-3.8,side*(l+.78),4.52,2.86,1.46,1)
        art.box(side>0?cream:red,j*6.8,-3.8,side*(l+1.67),3.41,1.83,.56,side>0?2:7)
        art.box(silver,j*5.8,-7.15,side*(l+.93),6.38,1.91,2.2)
        for(const k of sides){
          const q=side*(l-7)+k*2.6
          art.pipe(ink,V(j*6,-12,q),V(j*9.5,-12,q),2.86,0,12)
          art.pipe(steel,V(j*9.6,-12,q),V(j*9.94,-12,q),1.5,0,12)
        }
      }
      art.box(gold,0,7.7,dz,14.5,1.88,1.23)
      art.box(ink,0,-8.1,dz,5.37,3,5)
      art.box(steel,0,11.76,side*(l-10),11,1.35,12)
      for(let j=-3;j<=3;j++)art.box(ink,0,12.56,side*(l-10)+j*1.34,9,.37,.65)
    }
    at()
    // Suspended cars hang by the same hardpoints as the overhead crane.
    const rotation=new T.Euler(pitch,a,roll,'YXZ')
    for(const j of sides){
      const b=V(0,8,j*l*.56).applyEuler(rotation).add(V(x,y,z))
      if(h>52){
        const top=V(b.x,185,b.z)
        solid.beam(steel,b,top,1.26,1.26)
        art.box(gold,b.x,176,b.z,5.3,4.1,5.8)
        art.pipe(red,V(b.x,171,b.z),V(b.x,174,b.z),1.7,7,9)
      }else{
        solid.box(navy,b.x,h*.4,b.z,13,h*.87,8)
        art.box(gold,b.x,h*.56,b.z,14,1.31,9)
      }
    }
  }
  function depot(i){
    const p=track(i)
    for(const s of sides){
      const q=(x,y,z=0)=>V(p.x+s*x,y,p.z+z)
      solid.beam(i%2?red:gold,q(77,12),q(77,164),6,7)
      solid.beam(steel,q(77,129),q(50,164),4,6)
      for(let j=0;j<8;j++){
        const h=j*17+18
        art.box(ink,p.x+s*77,h,p.z,9,4,9.7)
        art.box(gold,p.x+s*77,h+.74,p.z,9.43,1.66,10.08)
        art.beam(silver,q(71,h,-3),q(71,h+17,3),1.6)
      }
      for(const h of [45,104,131]){
        art.box(steel,p.x+s*78,h,p.z,16,2,21)
        art.box(red,p.x+s*70,h,p.z,1.6,.89,13,7)
      }
      art.beam(brass,q(70,13),q(70,159),2.16,2.16,1)
    }
    solid.box(navy,p.x,164,p.z,153,9,9)
    art.box(gold,p.x,165,p.z,152,3.63,9.74)
    for(let j=-10;j<=10;j++)art.box(cream,p.x+j*6.52,159,p.z,4.19,1.37,2,2)
    const cars={
      12:[1,79,.4,-.35],13:[-1,35,.2,.22],14:[1,105,-.86,-.25],
      15:[0,134,.11,.15,true],16:[1,31,-.2,.34],17:[-1,96,-1.02,.22],
    }
    carriage(i,...cars[i])
  }

  function pumps(i){
    const p=track(i+.5)
    const slope=Math.atan2(track(i).x-track(i+1).x,57)
    for(const s of sides){
      const y=s===(i%2?1:-1)?track(i+.5).y:153-track(i+.5).y*.72
      const x=p.x+s*70,z=p.z,a=slope-s*PI*.5
      at(x,y,z,0,a)
      // The grille is solid. Its rotor spins entirely behind the grille.
      solid.pipe(ink,V(0,0,-12),V(0,0,5),26.5,0,36)
      solid.ring(teal,0,0,2,27,6,13,0,40)
      for(const [r,w,d,c,k] of [[29,.98,9,gold,1],[26,1.8,9.3,brass,1],[24,1.3,8.8,ice,3],[17,.81,4.94,steel,0]]){
        art.ring(c,0,0,d,r,w,1.5,k,44)
      }
      for(let j=0;j<12;j++){
        const u=tau*j/12,pt=(r,z)=>V(r*cos(u),r*sin(u),z)
        art.pipe(cream,pt(26,10),pt(26,11),.84,2,6)
        if(j%3===0)art.beam(steel,pt(5,10),pt(25,10),1.48)
        art.beam(gold,pt(30,3),pt(32,3),4.44,8)
      }
      art.pipe(brass,V(0,0,8),V(0,0,12),6,1,24,5)
      art.pipe(cream,V(0,0,12),V(0,0,12.4),2.27,3)
      const wheel=kit()
      for(let j=0;j<9;j++){
        const a=tau*j/9
        const blade=b=>[V(4,0,b),V(17,-3,b),V(22,-1,b),V(21,6,b),V(7,2,b)]
        wheel.at(0,0,0,0,0,a)
        wheel.slab(blade(-.6),blade(.8),j%3?0x478aa1:gold)
        wheel.beam(silver,V(6,1.9,1),V(21,6,1),.38,.48)
        wheel.beam(cream,V(20.9,-.9,1),V(20.9,5.6,1),.91,.49,3)
      }
      const o=rotor(wheel,x+sin(a)*7,y,z+cos(a)*7,a)
      let previous=0
      animate.push((t,index,progress)=>{
        const active=index>3||(index===3&&progress>(i-18)*.13+.13)
        o.rotation.z+=s*Math.min(.12,Math.max(0,t-previous))*(active?-1.74:.76)
        previous=t
      })
      for(const j of sides){
        const px=j*16
        solid.pipe(j>0?gold:teal,V(px,-y,0),V(px,183-y,0),4.27,0,10)
        for(let h=15;h<=180;h+=21){
          art.pipe(steel,V(px,h-y-2,0),V(px,h-y+2,0),5.71,0,12)
          art.pipe(cream,V(px,h-y,0),V(px,h-y+.7,0),5.87,3,12)
        }
      }
      at()
    }
  }


  function gate(){
    const x=36,y=87,z=-1368
    at(x,y,z)
    solid.pipe(navy,V(0,0,-8),V(0,0,-2),79,0,72)
    solid.ring(ink,0,0,0,67,18,14,0,72)
    for(const [r,w,d,c,k] of [[76,2,7,steel,0],[73,.74,8,ice,3],[67,7,7,brass,1],
      [62,1.6,7,cream,3],[59,3,5,gold,1],[54,6,9,steel,0],[50,2,9,brass,1],
      [48,1,9,ice,3],[44,3,8,ink,0]]){
      art.ring(c,0,0,d,r,w,2.5,k,76)
    }
    const key=kit()
    for(let i=0;i<48;i++){
      const a=i*tau/48, pt=(r,z)=>V(r*cos(a),r*sin(a),z)
      art.pipe(steel,pt(67,8),pt(67,10),1.35,0,7)
      art.beam(i%4?silver:cream,pt(55,11),pt(i%4?53:51,11),i%4?.77:2.14,.85,i%4?0:2)
      if(i%4===0)art.beam(brass,pt(61,4),pt(76,4),6,13,1)
      key.beam(i%4?brass:gold,pt(44,0),pt(46,0),i%4?1.22:3.17,1.3,1)
    }
    key.ring(brass,0,0,0,42.5,2.77,2.41,1,80)
    const wheel=rotor(key,x,y,z+10)
    // The luminous circular pressure pane stays behind two sliding
    // leaves. The retaining wall itself never moves into the arena.
    art.pipe(0x7acfd2,V(0,0,-1.8),V(0,0,-1.1),43,2,64)
    for(let i=0;i<16;i++){
      const r=i*.69
      art.ring(i%2?cream:ice,0,0,-.66,r+7,.77,.59,2,48)
    }
    for(const s of sides){
      const door=kit()
      const lo=s>0?-PI/2:PI/2
      const half=z=>Array.from({length:35},(_,j)=>V(43*cos(lo+PI*j/34),43*sin(lo+PI*j/34),z))
      door.slab(half(0),half(1),teal)
      for(const r of [13,22,37,41])door.ring(r===22?cream:brass,0,0,2,r,r===22?1:2.67,1.97,r===22?3:1,36,lo,PI)
      door.ring(ink,0,0,1.7,29,9.32,1.25,0,30,lo,PI)
      for(let i=0;i<8;i++){
        const a=lo+(i+.5)*PI/8,pt=r=>V(cos(a)*r,sin(a)*r,3.1)
        door.beam(i%2?brass:steel,pt(23.54),pt(35.11),5,2,1)
        door.pipe(cream,pt(29),pt(29).add(V(0,0,1.5)),1.02,2,8)
      }
      door.box(navy,s*2,0,4,4,83,4)
      door.box(cream,s*1.43,0,6,.64,79,1.27,3)
      for(let i=0;i<2;i++)door.beam(gold,V(0,i?9:-9,6),V(s*8,0,6),2,2,1)
      const leaf=rotor(door,x,y,z)
      animate.push((t,index,progress)=>{
        const f=T.MathUtils.smoothstep(index+progress,4.79,4.96)
        leaf.position.x=x+s*f*41
        wheel.rotation.z=PI*f+t*.066
      })
    }
    at()
  }

  return function place(i) {
    if(i===1||i===3||i===5)beacon(i,i===3?1:-1)
    if(i>=6&&i<12)beacon(i,i%2?1:-1)
    if(i>=12&&i<18)depot(i)
    if(i>=18&&i<24)pumps(i)
    if(i>=24&&i<30){
      const p=track(i)
      for(const s of sides){
        const x=p.x+s*69,z=p.z
        solid.pipe(teal,V(x,0,z),V(x,187,z),10.2,0,12)
        for(let j=0;j<6;j++){
          const y=23+j*27
          art.pipe(brass,V(x,y,z),V(x,y+4,z),12.7,1,14)
          art.pipe(ice,V(x,y+1,z),V(x,y+2.3,z),12.9,3,14)
          art.beam(steel,V(x+s*13,y,z),V(x+s*13,y+28,z),4.7)
        }
        for(const d of [-1,1]){
          art.box(steel,x+d*7.27,94,z+10,3,124,3)
          art.box(gold,x+d*7.27,94,z+11.8,1,104,1,1)
        }
        solid.box(navy,x,95,z,26,28,26)
        art.ring(brass,x,95,z+13,10,2.7,3,1,28)
        for(let q=0;q<12;q++){
          const a=tau*q/12
          art.beam(cream,V(x+9*cos(a),95+9*sin(a),z+14),V(x+6*cos(a),95+6*sin(a),z+14),.78,.68,3)
        }
        art.beam(red,V(x,95,z+15),V(x+5*s,100,z+15),1.61,1.34,7)
      }
    }
    if(i===30)gate()
  }
}

