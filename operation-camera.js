import * as T from 'three'
const { sin, cos } = Math
const V = (...p) => new T.Vector3(...p)

export function cinematicCamera(cam, def, reel, elapsed, duration, routes) {
  const forge = def.id === 'forge'
  const u = Math.min(1,elapsed/duration), a = u*u*u*(u*(6*u-15)+10)
  const eye = cam.position, at = V()
  let lens = 53
  if (reel==='wild'||reel==='back'){
    const path=routes[reel==='back'?3:u<.5?0:2].path
    const i=u<.5?0:2, f=u<.5?u*2:u*2-1
    eye.fromArray(path[i]).lerp(V(...path[i+1]),.04+.64*f)
    at.fromArray(path[i+1]).lerp(V(...path[i+2]),.09+.32*f)
    lens=67-9*f
  }else if (reel==='transfer'){
    // Two real locations along the new route. Stay inside the clear flight
    // envelope, including when the first turn doubles back on itself.
    const path=routes[u<.5?0:1].path
    const i=u<.5?0:2, f=u<.5?u*2:u*2-1
    eye.fromArray(path[i]).lerp(V(...path[i+1]),.12+.63*f)
    at.fromArray(path[i+1]).lerp(V(...path[i+2]),.23+.36*f)
    if(forge){
      if(u<.5)at.set(-223,92,34)
      else at.set(107,106,47)
    }
    lens=66-9*f
  }else if (def.id==='pass'){
    if(reel==='intro'){
      if(u<.5){
        eye.set(-79+63*a,76-14*a,163-12*a)
        at.set(0,68-23*a,-4)
        lens=67
      } else {
        eye.set(-8+10*a,42-12*a,125-10*a)
        at.set(6,27,95)
        lens=47
      }
    } else if(reel==='rescue'){
      eye.set(77-17*a,32+6*a,-47-13*a)
      at.set(60,36,-82)
      lens=47-8*a
    } else if(reel==='climax'){
      eye.set(-13+26*a,49+11*a,-111-19*a)
      at.set(0,58,-164)
      lens=56+8*a
    } else {
      eye.set(17-24*a,46-14*a,-186+20*a)
      at.set(-5+6*a,50-20*a,-148+6*a)
      lens=47
    }
  } else if (reel === 'intro') {
    if (forge) {
      if (u<.5) {
        const angle=1.34-a*2.4
        eye.set(sin(angle)*132,109-a*61,cos(angle)*132)
        at.set(0,39,0)
      } else {
        eye.set(-114+121*a,62-a*26,118)
        at.set(-58+46*a,33,0)
      }
    } else if (u<.5) {
      eye.set(-25+a*42,12+a*27,36-a*138)
      at.set(2,33,-156)
    } else {
      eye.set(35-a*43,52-a*33,26-a*31)
      at.set(0,20,-30)
      lens=58-a*11
    }
  } else if (reel === 'rescue') {
    if (forge) {
      eye.set(76-17*a,64-7*a,56+15*a)
      at.set(45-4*a,51,44)
      lens=47-a*7
    } else {
      eye.set(-3+19*a,37-14*a,-86-6*a)
      at.set(17,18,-134)
      lens=53-a*9
    }
  } else if (reel === 'climax') {
    at.set(...def.bossPos)
    const angle=(a-.5)*1.32
    eye.copy(at).add(V(sin(angle)*41,-9+a*14,cos(angle)*(55-21*a)))
    lens=50
  } else if (forge) {
    eye.set(113*cos(a*1.8),70+47*a,113*sin(a*1.8))
    at.set(0,36,0)
  } else {
    eye.set(-13+27*a,20+14*a,-160-52*a)
    at.set(0,34,-253)
  }
  // Handheld drift and a slow lens breath keep long shots alive; the offsets
  // stay under half a metre so they never leave the verified clear space.
  const hh = reel==='climax' ? .42 : .26, tt = elapsed
  eye.x += sin(tt*1.7)*hh + sin(tt*5.3)*hh*.22
  eye.y += cos(tt*1.3)*hh*.7 + sin(tt*4.1)*hh*.18
  eye.z += sin(tt*1.1+1)*hh*.6
  lens += sin(tt*.9)*.9 - (reel==='climax'||reel==='outro' ? u*3.5 : 0)
  cam.fov=lens
  cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
}
