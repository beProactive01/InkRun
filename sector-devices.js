// Hardware is built from the same shared, operation-scoped meshes as the
// rescue equipment. Keep the navigational aperture open at suit height.
export function sectorDevice(kind,o,halo,{put,box,ball,pipe,cube,ring,hoop,hot,snow}) {
  const cyan=0x77ffff, pale=0xede9cd, amber=0xffbd42, graphite=0x202d41
  const red=0xff4635, trim=hot?0xf9732c:snow?0xe84a28:0xe6aa34
  const arc=(parent,geometry,color,r,z=0,lit=false)=>{
    const rim=put(parent,geometry,color,0,0,z,lit)
    rim.scale.setScalar(r)
    return rim
  }
  function hub(color,r,z,depth,lit=true){
    const body=put(o,pipe,color,0,0,z,lit)
    body.rotation.x=Math.PI/2
    body.scale.set(r,depth,r)
  }
  function radial(parent,n,r,fn){
    for(let i=0;i<n;i++){
      const angle=i*Math.PI*2/n
      fn(Math.cos(angle)*r,Math.sin(angle)*r,angle,i)
    }
  }
  switch(kind){
    case 'guide':
      arc(o,ring,cyan,7.95)
      arc(halo,ring,0xbaffff,7.4,-.4)
      radial(o,8,8.1,(x,y,a,i)=>{
        const w=i%2?.34:.83
        box(o,graphite,x,y,0,w,2.08,1.4).rotation.z=a
        box(o,i%2?pale:trim,x,y,.48,w+.12,1.8,.63).rotation.z=a
        const m=put(o,cube,cyan,x,y,.84)
        m.scale.set(.21,1.34,.13);m.rotation.z=a
      })
      radial(halo,4,7.28,(x,y,a)=>{
        const m=put(halo,cube,amber,x,y)
        m.scale.set(.45,1.36,.17);m.rotation.z=a
      })
      break
    case 'scout':
      hub(graphite,1.74,0,4)
      for(const s of [-1,1]){
        box(o,trim,s*2.87,0,-.4,5.4,.82,2.8).rotation.z=s*.22
        box(o,graphite,s*4.19,1,-.84,1.24,1.53,4)
        put(o,ball,amber,s*4.19,1,-2.95).scale.set(.54,.6,.37)
      }
      arc(halo,ring,amber,5.64)
      break
    case 'beacon':{
      const light=snow?amber:cyan
      const post=put(o,pipe,graphite,0,-1,0,true)
      post.scale.set(1.32,5.5,1.32)
      for(let k=0;k<3;k++)put(o,pipe,k===1?trim:pale,0,-3+k,0,true).scale.set(1.41,.88,1.41)
      put(o,ball,light,0,2.2).scale.set(1.21,2.32,1.21)
      for(const s of [-1,1]){
        box(o,trim,s*1.65,1.56,0,.36,4.55,1.61).rotation.z=-s*.19
        const rim=arc(halo,ring,light,3.1)
        rim.rotation.x=1.34*s
        rim.position.y=2.14
      }
      break
    }
    case 'recorder':
      box(o,graphite,0,0,0,3.72,2.56,1.6)
      box(o,trim,0,0,.82,3.44,2.3,.16)
      for(const s of [-1,1]){
        box(o,graphite,1.83*s,0,0,.3,2.84,1.88)
        box(o,pale,1.83*s,-.54,.96,.22,.68,.08)
        const reel=arc(o,hoop,pale,.57)
        reel.position.set(.76*s,.23,1)
        arc(reel,ring,graphite,.46)
        for(let i=0;i<3;i++){
          const a=i*2.094
          box(reel,graphite,.67*Math.cos(a),.67*Math.sin(a),0,.39,.25,.14).rotation.z=a
        }
      }
      box(o,graphite,0,-.78,.99,2.71,.38,.2)
      put(o,ball,red,-1.07,-.78,1.15).scale.setScalar(.16)
      for(let i=0;i<7;i++)box(o,pale,-.52+.24*i,-.78,1.1,.12,.19,.06)
      arc(halo,ring,amber,3.18)
      break
    case 'case':
      box(o,trim,0,0,0,3.35,2.4,2.3)
      for(const s of [-1,1]){
        box(o,graphite,s*1.16,0,0,.44,2.65,2.58)
        box(o,pale,s*1.16,.15,1.31,.32,1,.25)
      }
      box(o,graphite,0,.21,1.18,1.81,.79,.15)
      put(o,cube,cyan,0,.28,1.29).scale.set(1.34,.29,.11)
      arc(halo,ring,amber,3.18)
      break
    case 'charge':
      put(o,ball,graphite,0,0,0,true).scale.setScalar(1.91)
      radial(o,8,1.96,(x,y,a)=>{
        box(o,trim,x,y,0,1.46,.58,.86).rotation.z=a
        put(o,ball,red,x*1.35,y*1.35,0).scale.setScalar(.39)
      })
      arc(halo,ring,red,2.2,.66)
      arc(o,hoop,red,1.2,1.6)
      put(o,ball,red,0,0,1.76).scale.setScalar(.63)
      break
    case 'probe':
      hub(graphite,1.43,0,1.74)
      hub(pale,1.6,.72,.36)
      hub(graphite,1.15,.96,.21)
      arc(o,hoop,cyan,.94,1.13)
      put(o,ball,cyan,0,0,1.13).scale.set(.69,.69,.33)
      for(const s of [-1,1]){
        box(o,trim,s*1.91,0,0,.65,2.29,1.77)
        put(o,cube,cyan,s*1.91,.1,.91).scale.set(.22,1.53,.16)
      }
      arc(halo,ring,cyan,3.75)
      break
    case 'relay':
    case 'clamp':{
      hub(graphite,2.14,0,2.1)
      hub(trim,2.33,.89,.45)
      hub(graphite,1.64,1.13,.59)
      arc(o,hoop,0xff652d,1.26,1.46)
      put(o,ball,red,0,0,1.48).scale.set(.92,.92,.56)
      arc(halo,ring,red,3.24)
      radial(o,kind==='clamp'?4:6,2.54,(x,y,a,i)=>{
        box(o,i%2?graphite:pale,x,y,.12,1.47,1.06,1.9).rotation.z=a
        const bar=put(o,cube,0xff592d,x,y,1.16)
        bar.rotation.z=a;bar.scale.set(.81,.34,.17)
      })
      if(snow){
        for(const sign of [-1,1]){
          box(o,graphite,sign*3.59,0,-.49,3.1,.43,.44)
          for(let i=0;i<3;i++)box(o,pale,sign*(3.52+i*.74),0,-.49,.19,3-i*.53,.19)
        }
      }
      break
    }
    case 'captain':
      hub(graphite,2.81,0,3.4)
      hub(trim,2.42,1.82,.81)
      hub(graphite,1.88,2.2,.76)
      arc(o,hoop,red,1.67,2.61)
      arc(halo,ring,0xff8746,2.85,1.74)
      put(o,ball,red,0,0,2.4).scale.set(1.26,1.26,1.09)
      put(o,ball,0xffdd7a,0,0,3.32).scale.set(.58,.58,.25)
      for(const sign of [-1,1]){
        const x=sign*3.88
        box(o,graphite,x,.04,-.2,5.2,1.45,1.8).rotation.z=sign*.28
        box(o,trim,x,.82,-.24,4,1.31,2.4).rotation.z=sign*.28
        box(o,pale,x*1.24,1.36,-.27,1.73,1.35,2.53).rotation.z=sign*.36
        box(o,graphite,x*1.51,1.66,-.57,.53,3.14,2.2).rotation.z=-sign*.3
        for(const y of [-.45,.52]){
          const gun=put(o,pipe,graphite,x,y,1.55,true)
          gun.rotation.x=1.57;gun.scale.set(.47,3.98,.47)
          put(o,ball,red,x,y,3.49).scale.set(.36,.36,.19)
        }
        for(let k=0;k<4;k++)box(o,graphite,sign*(.8+k*.57),-2.29,-.23,.38,1.4,1.8).rotation.z=sign*.39
      }
      break
    default:return false
  }
  return true
}
