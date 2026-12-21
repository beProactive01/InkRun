import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = (...xyz) => new T.Vector3(...xyz)
const sides = [-1, 1], { PI, abs, max, min } = Math
const ink = 0x14223b, navy = 0x23334d, steel = 0x476084, silver = 0x91aecb
const oxide = 0x901933, red = 0xe43d26, ember = 0xff7034, snow = 0xc6e6ff
const gold = 0xffab37, cream = 0xffedcc, cyan = 0x6bfaff, warm = 0xffdc84, glass = 0x1f4268
const ROAD = 1, PAINT = 2, ICE = 3, LIGHT = 4, CIRCUIT = 5, WARN = 6, WINDOW = 7, PLAZA = 8, WHEEL = 9

// Snow, red lead paint and road markings all use the same moonlit palette.
// Keep the emergency circuit independent of the moving restoration front.
const lighting = `
  uniform float clock,power,coachZ,signal;
  float current(float z){
    return smoothstep(-.045,.02,power-(142.-z)/276.);
  }
  float pulse(float z){
    return .35+.65*smoothstep(.55,.96,sin(clock*4.7+step(z,0.)*.64));
  }
`
function bridgeMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 tint;
      uniform float coachZ;
      varying vec3 P,N;
      varying vec4 C;
      void main(){
        vec3 local=position;
        N=normal; C=tint;
        if(tint.a==9.){
          vec2 axle=vec2(24.76,sign(position.z)*4.61);
          float angle=(95.-coachZ)/.76;
          mat2 rot=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
          local.yz=axle+rot*(local.yz-axle);
          N.yz=rot*N.yz;
        }
        P=(modelMatrix*vec4(local,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }
    `,
    fragmentShader:`
      varying vec3 P,N;
      varying vec4 C;
      ${lighting}
      void main(){
        vec3 n=normalize(N), eye=normalize(cameraPosition-P);
        float d=length(cameraPosition-P);
        float mode=floor(C.a+.5), lit=current(P.z);
        float moon=dot(n,normalize(vec3(.14,.4,-1.)));
        float rim=pow(1.-max(0.,dot(n,eye)),4.);
        float x=abs(P.x);
        vec3 color=C.rgb*(.72+.18*n.y+.14*step(-.18,moon)+.16*step(.32,moon));
        color+=vec3(.08,.15,.21)*rim*(.6+moon*.42);
        if(mode==1. && n.y>.8){
          float lane=abs(x-6.);
          float verge=smoothstep(8.,11.8,x);
          float ice=.5+.5*sin(P.x*3.+sin(P.z*.42+P.x)*.32);
          float track=smoothstep(.42,.9,abs(lane-1.16));
          color+=vec3(.06,.085,.13)*track*ice;
          color=mix(color,vec3(.57,.71,.87),verge*(.8+.12*ice));
          float gloss=pow(max(0.,-eye.z),8.);
          color+=vec3(.09,.21,.31)*gloss*mix(.14,.85,track);
          color+=vec3(.27,.12,.065)*exp(-abs(abs(P.z-4.)-74.)*.10);
          float lamp=abs(mod(P.z+12.,24.)-12.);
          color+=lit*vec3(.31,.21,.065)*exp(-lamp*.12-abs(x-9.)*.18);
          color*=1.-.42*smoothstep(11.,12.8,x);
          vec2 offset=P.xz-vec2(6.,coachZ);
          vec2 shadow=max(abs(offset)-vec2(1.72,6.66),vec2(0.));
          color*=1.-.69*exp(-length(shadow)*1.8);
          float dz=offset.y+10.;
          color+=vec3(.44,.46,.29)*exp(-abs(dz)*.20-abs(abs(offset.x)-1.18)*.86)*(1.-smoothstep(1.,3.8,dz));
          color+=vec3(.41,.063,.03)*exp(-abs(offset.y-7.8)*.49-abs(abs(offset.x)-1.4)*1.21);
        }else if(mode==8. && n.y>.8) {
          float bank=smoothstep(0.,1.,.5+.34*sin(P.x*1.5+sin(P.z*.74))+.26*sin(P.z*.41+P.x*.32));
          float track=abs(abs(mod(P.x+3.,6.)-3.)-1.43);
          float bare=smoothstep(15.,27.,x)*(1.-smoothstep(38.,48.,x));
          color=mix(vec3(.49,.63,.82),vec3(.70,.84,.98),bank);
          color-=bare*(.11+.14*(1.-smoothstep(.16,.50,track)));
          color*=1.-.34*smoothstep(39.,49.,x);
          float lamp=length(vec2(x-43.,mod(P.z+4.,8.75)-4.));
          color+=vec3(.31,.18,.04)*exp(-lamp*.28);
          vec2 coach=vec2(P.x+30.,P.z-154.);
          if (P.z<0.) coach=vec2(P.x-33.,P.z+172.);
          color*=1.-.65*exp(-length(max(abs(coach)-vec2(1.83,6.8),vec2(0.)))*1.9);
        }else if(mode==2.){
          color=C.rgb*(.66+.22*step(-.3,moon)+.1*step(.28,moon)+.1*n.y);
          color+=vec3(.18,.28,.4)*rim+vec3(.0,.018,.066);
          color+=vec3(.22,.12,.055)*exp(-abs(P.y-26.)*.12)*(.3+lit);
        }else if(mode==3.){
          color=C.rgb*vec3(.94,.96,1.)*(.72+.28*max(0.,n.y)+.08*moon);
        }else if(mode==4.)color=C.rgb;
        else if(mode==5.)color=mix(vec3(.16,.2,.31),C.rgb*(1.+signal*.42),lit);
        else if(mode==6.)color=C.rgb*pulse(P.z);
        else if(mode==7.){
          float side=abs(n.z)>.5?P.x:P.z;
          vec2 q=vec2(side*.35,P.y*.29);
          float room=fract(sin(dot(floor(q),vec2(48.6,23.4)))*543.11);
          float open=step(.09,fract(q.x))*step(.13,fract(q.y));
          color=mix(vec3(.075,.16,.27),mix(vec3(.19,.42,.59),C.rgb*(.80+.24*fract(q.y)),step(.26,room)),open);
        }
        float fog=1.-exp(-d*d*.00001024);
        color=mix(color,vec3(.325,.373,.62),fog);
        gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
        #include <colorspace_fragment>
      }
    `,
  })
}

// Stamp in world space so the static collision mesh carries no local offsets.
function bridgeKit(scene, solids, uniforms, material) {
  const hull = {xyz:[],rgba:[]}, trim = {xyz:[],rgba:[]}
  const base = new T.Matrix4(), local = new T.Matrix4(), matrix = new T.Matrix4()
  const block = new T.BoxGeometry(), round = new T.CylinderGeometry(1,1,1,10)
  const up = V(0,1,0), p = V(), q = new T.Quaternion(), color = new T.Color()
  const lamps = []
  function at(x=0,y=0,z=0,yaw=0) { base.makeRotationY(yaw).setPosition(x,y,z) }
  function stamp(geo,c,center,scale,mode,solid) {
    matrix.multiplyMatrices(base,local.compose(center,q,scale))
    const { xyz,rgba } = solid ? hull : trim
    color.setHex(c,T.LinearSRGBColorSpace)
    for(let i=0;i<geo.index.count;i++) {
      p.fromBufferAttribute(geo.attributes.position,geo.index.getX(i)).applyMatrix4(matrix)
      xyz.push(p.x,p.y,p.z)
      rgba.push(color.r,color.g,color.b,mode)
    }
  }
  function box(c,x,y,z,w,h,d,mode=0,solid=false,roll=0,pitch=0) {
    q.setFromEuler(new T.Euler(pitch,0,roll))
    stamp(block,c,V(x,y,z),V(w,h,d),mode,solid)
  }
  function beam(c,start,end,w,d=w,mode=0,solid=false,curved=false) {
    const a=V(...start), b=V(...end), delta=b.clone().sub(a)
    q.setFromUnitVectors(up,delta.clone().normalize())
    stamp(curved?round:block,c,a.lerp(b,.5),V(w,delta.length(),d),mode,solid)
  }
  function glow(c,x,y,z,size,mode=LIGHT) {
    lamps.push({p:V(x,y,z).applyMatrix4(base),c,size,mode})
  }
  function finish() {
    for(const batch of [hull,trim]){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(batch.xyz,3))
      geo.setAttribute('tint',new T.Float32BufferAttribute(batch.rgba,4))
      geo.computeVertexNormals()
      const mesh=new T.Mesh(geo,material)
      const parent=batch===hull?solids:scene
      parent.add(mesh)
    }
    const xyz=[],rgba=[],corners=[]
    for(const lamp of lamps) {
      color.setHex(lamp.c,T.LinearSRGBColorSpace)
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]) {
        xyz.push(...lamp.p.toArray())
        rgba.push(color.r,color.g,color.b,lamp.mode)
        corners.push(x*lamp.size,y*lamp.size,lamp.size)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('corner',new T.Float32BufferAttribute(corners,3))
    geo.setAttribute('tint',new T.Float32BufferAttribute(rgba,4))
    const materialGlow=new T.ShaderMaterial({
      uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec4 tint;
        attribute vec3 corner;
        varying vec4 C;
        varying vec2 xy;
        ${lighting}
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          v.xy+=corner.xy;
          v.z+=.3;
          xy=corner.xy/corner.z;
          float gain=tint.a==6.?pulse(position.z):tint.a==5.?current(position.z):1.;
          C=vec4(tint.rgb,gain*exp(-v.z*v.z*.000016)*(1.+step(abs(tint.a-5.),.1)*signal));
          gl_Position=projectionMatrix*v;
        }
      `,
      fragmentShader:`
        varying vec4 C;
        varying vec2 xy;
        void main(){
          float r=length(xy);
          float f=pow(max(0.,1.-r),3.)*.49+exp(-r*21.);
          f+=.14*exp(-abs(xy.y)*48.-abs(xy.x)*3.);
          gl_FragColor=vec4(C.rgb,C.a*f);
          #include <colorspace_fragment>
        }
      `,
    })
    scene.add(new T.Mesh(geo,materialGlow))
  }
  return {at,box,beam,glow,finish}
}

function span({at,box,beam,glow}) {
  at()
  box(ink,0,22.7,5,26,2.6,270,ROAD,true)
  box(navy,0,19.45,5,21.9,3.4,270,0,true)
  for(const s of sides) {
    box(gold,s*.21,24.035,5,.16,.055,270)
    box(cream,s*9.6,24.04,5,.22,.06,269)
    box(ink,s*12.27,24.69,5,1.4,1.38,270,0,true)
    box(snow,s*12.28,25.45,5,1.53,.19,270,ICE)
    box(cyan,s*11.54,25.12,5,.1,.25,270,CIRCUIT)
    box(red,s*12.44,21.36,5,1.54,1.16,270,PAINT)
    box(oxide,s*12.4,17.72,5,1.35,1.02,270,PAINT)
    box(warm,s*13.22,21.64,5,.14,.31,270,CIRCUIT)
    for(let i=0;i<45;i++) {
      const z=-127+i*6
      beam(red,[s*12.4,18.1,z-3],[s*12.4,21,z+3],.59,.59,PAINT)
      box(oxide,s*12.4,19.55,z-3,.91,3.6,.43,PAINT)
      box(cream,s*3.23,24.043,z,.16,.06,2.54)
      box(steel,s*12.56,26.18,z,.27,1.78,.25)
    }
    for(const y of [26,26.9])box(silver,s*12.56,y,5,.21,.19,270)
    for(let i=-5;i<=5;i++){
      const z=i*24, x=11.92*s
      const circuit=i%3===0?LIGHT:CIRCUIT
      box(navy,x,28.28,z,.39,6.62,.39,0,true)
      beam(steel,[x,31.43,z],[x-s*2.2,32.96,z],.34)
      box(ink,x-s*3,32.96,z,2.48,.4,.82)
      box(warm,x-s*3,32.70,z,2.32,.19,.65,circuit)
      glow(warm,x-s*3,32.52,z,4.5,circuit)
      box(gold,x,26.6,z,.44,.9,.44)
      box(warm,x,26.65,z+.26,.4,.52,.12,LIGHT)
      box(navy,s*8.4,17.57,z,3,.66,1.54)
      box(cyan,s*8.4,17.21,z,2.7,.22,1.06,circuit)
      glow(cyan,s*8.4,16.9,z,5,circuit)
    }
  }
  for(const z of [-70,78]){
    box(ink,0,24.046,z,23.12,.082,1.92)
    for(let j=-2;j<=2;j++)box(silver,0,24.1,z+j*.36,23.08,.056,.14)
  }
}

function tower({at,box,beam,glow}, z) {
  at(0,0,z)
  for(const s of sides) {
    const x=s*19
    box(navy,x,-5.6,0,10.8,31.6,13.6,0,true)
    box(silver,x,-15.3,0,13,6,16,0,true)
    for(const y of [3,8.6])box(ink,x,y,0,11.3,1.3,14.22)
    box(snow,x,10.27,0,11.07,.32,13.92,ICE)
    box(oxide,x,57,0,6.8,94,7.4,PAINT,true)
    box(red,x,57,0,5.8,94.2,7.86,PAINT)
    for(const k of sides){
      box(red,x+k*3,57,0,.88,94.4,8.4,PAINT)
      box(ember,x+k*3,57,4.26,.43,94.4,.18,PAINT)
      box(ink,x,57,k*4.02,3.88,92,.28)
      box(oxide,x,57,k*4.19,2.88,92,.18,PAINT)
      box(ember,x,57,k*4.31,.48,92,.12,PAINT)
      box(ink,x+k*3.46,57,0,.16,92,4.6)
      box(red,x+k*3.62,57,0,.22,92,3.23,PAINT)
    }
    for(let i=0;i<10;i++){
      const y=14+i*9.4
      box(oxide,x,y,0,7.38,1.02,8.86,PAINT)
      box(red,x,y+.44,0,7.43,.39,8.95,PAINT)
      for(const k of sides)box(i%3?red:cream,x,y,k*4.51,2.86,.61,.12,PAINT)
    }
    for(const y of [24,62,85,103.3]){
      box(ink,x,y,0,8.26,1.14,9.34,0,true)
      box(snow,x,y+.62,0,8.37,.16,9.45,ICE)
      for(const k of sides) {
        box(0xff4324,x,y,k*4.8,3.18,.66,.37,WARN)
        glow(0xff371f,x,y,k*5.1,6.4,WARN)
      }
    }
    box(red,x,105.72,0,5.75,4.11,6,PAINT,true)
    box(snow,x,107.86,0,6.15,.52,6.32,ICE)
    box(ink,x,110.9,0,.32,6,.32)
    box(0xff391d,x,114,0,.85,.94,.85,WARN)
    glow(0xff2a15,x,114,0,7.1,WARN)
    beam(red,[s*15.7,78,0],[s*10.9,85.9,0],1.52,4.64,PAINT,true)
    beam(oxide,[s*15.7,9,0],[s*9.3,17.5,0],2.4,5.3,PAINT,true)
    for(const k of sides) {
      for(const y of [30,74]){
        box(warm,x,y,k*4.6,1.33,.42,.56,LIGHT)
        glow(warm,x,y,k*4.97,3.7)
      }
    }
  }
  for(const y of [16.3,86.6,99.8]){
    box(oxide,0,y,0,33,3.5,5.8,PAINT,true)
    for(const s of sides){
      box(red,0,y,s*2.9,33,2.14,.25,PAINT)
      if(y>80)box(warm,0,y-.68,s*3.04,29,.26,.18,CIRCUIT)
    }
    box(snow,0,y+1.86,0,32,.32,5.99,ICE)
  }
  for(let i=-3;i<3;i++) {
    beam(red,[i*5.3,88,0],[(i+1)*5.3,98.5,0],1.06,2.4,PAINT,true)
    beam(oxide,[i*5.3,98.5,0],[(i+1)*5.3,88,0],.92,1.8,PAINT,true)
  }
}

function suspension({at,beam,box,glow}) {
  at()
  // The hangers are paired outside the two transverse flight corridors.
  const height=z=>z>78?104-(z-78)*.91:z< -70?104+(z+70)*.87:52+52*((z-4)/74)**2
  for(const s of sides){
    const x=s*18.32
    const stops=[-151,-124,-103,...Array.from({length:21},(_,i)=>-70+i*7.4),100,124,152]
    for(let j=1;j<stops.length;j++){
      const z=stops[j-1],end=stops[j]
      beam(oxide,[x,height(z),z],[x,height(end),end],1.05,1.05,PAINT,true,true)
      beam(red,[x-s*.36,height(z)+.28,z],[x-s*.36,height(end)+.28,end],.88,.88,PAINT,false,true)
      beam(snow,[x,height(z)+1,z],[x,height(end)+1,end],.34,.34,ICE,false,true)
      beam(warm,[x-s*.56,height(z)-.76,z],[x-s*.56,height(end)-.76,end],.17,.17,CIRCUIT)
    }
    for(let i=0;i<5;i++) {
      const z=4+(i-2)*7.4
      box(ink,x,height(z),z,2.7,2.87,.93)
      box(warm,x,height(z)-1.45,z,2.1,.25,.79,CIRCUIT)
    }
    for(const z of [-125,-113,-55.2,-47.8,-40.4,-33,-25.6,-18.2,-10.8,-3.4,4,11.4,18.8,26.2,31.4,63.2,91,101,111,121,131]) {
      const y=height(z)
      box(ink,x,y,z,2.56,2.72,1)
      box(ember,x,y,z,2.78,2.04,.66,PAINT)
      for(const k of sides)beam(red,[x+k*.57,y-1,z],[s*14.9+k*.47,22.22,z],.21,.21,PAINT,true,true)
      box(red,s*13.42,21.17,z,4.5,1.45,1.49,PAINT,true)
      box(ink,s*14.89,22.42,z,1.87,1.51,1.38)
      box(warm,s*14.89,23.19,z,1.55,.25,.95,CIRCUIT)
      glow(warm,s*14.89,23.5,z,3.6,CIRCUIT)
    }
    for(const z of [152,-151]) {
      box(oxide,x,30,z,5.66,12,9,PAINT,true)
      box(ink,x,24.81,z,6.22,1.62,9.69,0,true)
      box(steel,x,33,z,6.13,.88,9.51)
      for(const k of sides){
        box(red,x+k*2.75,30,z,.53,11,9.21,PAINT)
        box(ink,x,28,z+k*4.54,4.02,3.5,.26)
        for(let i=0;i<4;i++)box(silver,x,26.89+i*.69,z+k*4.72,3.85,.26,.22)
        box(warm,x,31,z+k*4.68,2.92,.42,.6,LIGHT)
        glow(warm,x,31,z+k*5,4.18)
      }
      box(snow,x,36,z,6,.65,9.4,ICE)
    }
  }
}

function coach({at,box,beam,glow},X,Z,yaw=0,c=gold) {
  at(X,24,Z,yaw)

  box(ink,0,1.93,0,3.42,2.94,13.45,0,true)
  box(c,0,1.42,0,3.55,1.64,13.6,0,true)
  box(navy,0,2.89,0,3.52,1.7,13.61,0,true)
  box(c,0,3.74,0,3.61,.39,13.65)
  box(snow,0,3.98,0,3.52,.19,13.56,ICE,true)
  box(steel,0,4.18,-1.65,2.45,.39,4.8)
  for(let j=0;j<7;j++)box(ink,0,4.4,-3.45+j*.57,2,.11,.22)
  for(const s of sides){
    box(cream,s*1.785,1.55,0,.04,.31,13.5)
    for(let i=0;i<8;i++){
      const z=i*1.62-5.69
      box(glass,s*1.77,2.83,z,.09,1.36,1.49)
      box(i===6?0x58d1ee:0xffbf5f,s*1.825,3.07,z,.04,.7,1.36,LIGHT)
      box(warm,s*1.85,3.32,z,.03,.14,1.36,LIGHT)
      if(i<6) {
        // Six rows, one silhouette on either side of the narrow centre aisle.
        const head=2.9+(i%3)*.057
        beam(ink,[s*1.82,head,z+.19],[s*1.85,head,z+.19],.181,.181,0,false,true)
        box(ink,s*1.84,head-.31,z+.14,.05,.38,.49,0,false,0,.14)
        box(navy,s*1.88,2.62,z-.22,.055,.64,.16,0,false,0,-.14)
      }
    }
    // Lower luggage lockers, marker lights and twin service doors.
    for(const z of [-2.52,-.92,.68,2.28])box(oxide,s*1.791,1.10,z,.03,.82,.04)
    for(const z of [-1.72,-.12,1.48])box(ink,s*1.81,1.32,z,.05,.069,.33)
    box(navy,s*1.79,.69,0,.09,.23,13.48)
    for(const z of [-5.81,5.81])box(warm,s*1.817,1.06,z,.08,.17,.28,LIGHT)
    if(s<0){
      box(navy,-1.84,2.05,3.24,.11,2.92,1.49)
      for(const z of [2.9,3.59]){
        box(glass,-1.92,2.16,z,.08,2.37,.58)
        box(warm,-1.97,2.91,z,.04,.9,.49,LIGHT)
        box(silver,-1.975,1.81,z,.04,.12,.53)
      }
    }
    for(const z of [-4.61,4.61]){
      beam(ink,[s*1.58,.76,z],[s*1.91,.76,z],.76,.76,0,false,true)
      beam(silver,[s*1.91,.76,z],[s*1.95,.76,z],.45,.45,0,false,true)
      for(let i=0;i<6;i++) {
        const a=i*PI/3
        box(navy,s*1.961,.76+.317*Math.cos(a),z+.317*Math.sin(a),.034,.11,.11,Z===0?WHEEL:0)
      }
      beam(ink,[s*1.95,.76,z],[s*2.01,.76,z],.23,.23,0,false,true)
    }
    box(glass,s*.79,2.73,6.84,1.46,1.15,.1)
    box(0x8aefff,s*.79,3.16,6.9,1.44,.18,.04,LIGHT)
    box(steel,s*1.21,2.87,6.907,.16,.51,.039,0,false,-.71)
    if(Z===0 && s===1) {
      beam(ink,[.73,2.84,6.9],[.73,2.84,6.93],.203,.203,0,false,true)
      box(ink,.73,2.51,6.919,.57,.38,.04)
    }
    box(ink,s*.72,2.33,6.96,1.08,.064,.062,0,false,.27)
    box(navy,s*.89,2.24,6.96,.6,.05,.056,0,false,.45)
    box(ink,s*1.85,3.45,6.27,.63,.12,.19)
    box(navy,s*2.13,3.06,6.27,.22,.83,.41)
    box(ink,s*1.18,1.25,6.86,.91,.55,.12)
    box(cream,s*1.18,1.3,6.96,.75,.3,.1,LIGHT)
    box(0xff3322,s*1.48,1.4,-6.84,.34,.9,.1,LIGHT)
    glow(warm,s*1.18,1.3,7.1,3.72)
    box(0xff552a,s*1.22,4.31,5.25,.61,.54,.84,WARN)
    glow(0xff4815,s*1.22,4.58,5.25,3.1,WARN)
  }
  box(glass,0,2.85,-6.85,2.97,1.25,.08)
  box(warm,0,3.34,-6.91,2.8,.16,.06,LIGHT)
  for(const s of sides){
    box(ink,s*.74,2.75,-6.9,.88,.82,.045)
    box(0xff2b1a,s*1.43,1.54,-6.95,.33,.37,.18,LIGHT)
    glow(0xff3414,s*1.43,1.54,-7.09,2.08)
    box(cream,s*.86,1.4,-6.87,.29,.68,.12,0,false,s*.45)
  }
  box(cream,0,1.52,-6.87,1.19,1.14,.13)
  box(0xe82225,0,1.52,-6.95,.87,.26,.08)
  box(0xe82225,0,1.52,-6.96,.26,.87,.08)
  box(navy,0,.72,-6.87,3.44,.33,.18)
  for(const rear of sides)box(ink,0,3.49,rear*6.909,2.57,.42,.081)
  box(ink,0,1.24,6.88,1.21,.55,.08)
  for(let i=0;i<3;i++)box(silver,0,1.04+i*.15,6.951,1.05,.047,.04)
  box(gold,0,.78,7.01,.65,.21,.051)
  box(silver,0,.73,6.86,3.3,.28,.22)
  box(cream,0,4.13,3.05,2.2,.1,2.2)
  for(const w of [.49,1.75])box(0xe82225,0,4.19,3.05,w,.05,2.24-w)
}

function terminal(kit,sign) {
  const {at,box,beam,glow}=kit
  const z=sign>0?158:-168
  at(0,0,z)
  box(steel,0,20.4,0,116,7,sign>0?56:92,0,true)
  box(snow,0,23.93,0,115,.055,sign>0?55:91,PLAZA)
  for(const s of sides) {
    for(const i of sides)box(navy,s*42,-1,i*19,13,37,11,0,true)
    box(ink,s*54,31,0,13,14,39,0,true)
    box(steel,s*43,24.35,0,10,.77,40,0,true)
    box(gold,s*38.8,24.75,0,.47,.04,39)
    for(let n=-2;n<=2;n++){
      const q=n*7.78
      box(glass,s*47.34,27.28,q,.51,5.14,6.72)
      for(const m of sides){
        box(warm,s*47.01,27.43,q+m*1.51,.21,3.04,2.86,WINDOW)
        box(steel,s*46.94,27.54,q+m*3.19,.47,5.76,.57)
      }
      if(n%2) {
        box(ink,s*44.52,25.23,q,1.03,1,3.96)
        box(gold,s*44.52,25.81,q,1.32,.29,4.42)
        box(ember,s*45.1,26.3,q,.25,.88,4.42)
      }
    }
    for(const k of sides){
      const axle=sign>0?24:39
      box(ink,s*35,18.07,k*axle,45,2.31,1.31)
      box(ink,s*35,24.75,k*axle,45,1.53,1.31,0,true)
      box(snow,s*35,25.61,k*axle,45.2,.24,1.44,ICE)
      for(let n=0;n<7;n++){
        box(warm,s*(15+n*6.53),25,k*axle,2.9,.37,1.49,CIRCUIT)
      }
      beam(steel,[s*42,-7,16*k],[s*26,17,16*k],2,3,0,true)
      box(ink,s*37,18.5,k*axle,40,2.18,1.7)
    }
    for(let n=0;n<=4;n++) {
      const bay=18+6*n
      box(cream,s*bay,24.024,0,.37,.06,18.2)
      box(gold,s*(bay+.91),24.03,-9,.16,.055,2.13)
      box(cream,s*(bay+.8),24.037,8.97,1.71,.047,.21)
    }
    box(gold,s*30,24.054,-9.05,24,.03,.32)
    box(ink,s*55,39.6,0,8.77,2.05,23.38,0,true)
    box(warm,s*55,40.61,0,9.16,1.33,23.55,WINDOW)
    for(const k of sides){
      box(oxide,s*55+k*2.87,42.38,0,6.55,.92,25,PAINT,true,-k*.37)
      box(snow,s*55+k*2.87,42.99,0,6.74,.63,25.37,ICE,false,-k*.37)
    }
    box(navy,s*54,47,-8,.41,10.4,.41,0,true)
    for(let i=0;i<3;i++)box(steel,s*54,48+i,-8,3.27-i*.65,.21,.24)
    box(0xff3328,s*54,52.29,-8,.65,.75,.65,WARN)
    glow(0xff3328,s*54,52.56,-8,5.1,WARN)
    box(warm,s*54,34,0,13.19,6,39.25,WINDOW)
    box(red,s*54,37.63,0,13.4,1.14,39.47,PAINT)
    box(snow,s*54,38.44,0,14.33,.77,40,ICE)
    box(navy,s*45,30,0,8,1.1,39,0,true)
    box(snow,s*45,30.8,0,8.44,.62,39.33,ICE)
    for(let i=-2;i<=2;i++){
      box(ink,s*43,27,8.75*i,.6,6,.6,0,true)
      box(warm,s*43,29.42,8.75*i,6,.24,.63,LIGHT)
      glow(warm,s*43,29.16,8.75*i,5)
    }
  }
}

export function buildBridge(scene,solids) {
  const uniforms={clock:{value:0},power:{value:-.1},coachZ:{value:95},signal:{value:0}}
  const material=bridgeMaterial(uniforms)
  const kit=bridgeKit(scene,solids,uniforms,material)
  span(kit)
  maintenanceCrane(kit)
  tower(kit,78)
  tower(kit,-70)
  suspension(kit)
  terminal(kit,1)
  terminal(kit,-1)
  for(const sign of sides){
    gallery(kit,sign)
    shelters(kit,sign)
    village(kit,sign)
  }
  const bus=new T.Group()
  scene.add(bus)
  const mobile=bridgeKit(bus,bus,uniforms,material)
  coach(mobile,6,0,PI)
  mobile.finish()
  bus.position.z=95
  coach(kit,-30,154,PI,0xe85b34)
  coach(kit,33,-172,0,0x5c9abc)
  kit.finish()
  lettering(scene,bus)
  let signalStart=null
  function update(t,stage=0,progress=0){
    // Two short flashes, then one long flash in the gunship sequence.
    if(stage!==3) signalStart=null
    else signalStart??=t
    const beat=(t-(signalStart??t))%4.35
    uniforms.signal.value=stage===3?max(0,1-abs(beat-.58)*4.6,1-abs(beat-1.23)*4.6,1-abs(beat-2.45)*1.45):0
    bus.position.z=95-227*(stage<2?0:stage===2?max(0,min(1,progress)):1)
    uniforms.coachZ.value=bus.position.z
    uniforms.clock.value=t
    uniforms.power.value=stage<1?-.1:stage>=3?1.1:(stage-1+max(0,min(1,progress)))*.5
  }
  return {update}
}

// Covered approaches tie the two aprons into the mouths of the avalanche galleries.
function gallery({at,box,beam,glow},s) {
  const start=s>0?140:-130, end=s>0?260:-282
  const length=abs(end-start)
  at(0,0,(start+end)/2)
  box(ink,0,22.48,0,26,3.04,length,ROAD,true)
  for(const k of sides){
    box(gold,k*.21,24.035,0,.16,.055,length)
    box(cream,k*9.6,24.04,0,.22,.06,length)
    for(let i=0;i<Math.floor(length/6);i++)box(cream,k*3.23,24.043,i*6-length*.5+3,.16,.06,2.54)
  }
  at(0,24,end,s>0?PI:0)
  const run=s>0?74:68
  box(steel,0,-5,run/2,26,6,run,0,true)
  for(const k of sides) {
    box(steel,k*12.52,1,run*.5,1,2,run,0,true)
    box(snow,k*12.52,2.13,run*.5,1.12,.33,run,ICE)
    box(ink,k*15,7.4,0,6,15,23.4,0,true)
    box(steel,k*15.7,7.4,11.94,6.86,15.2,2.32,0,true)
    box(red,k*13.5,7.5,13.16,1.73,15.3,.54,PAINT)
    for(let i=0;i<4;i++){
      const z=i*16+18
      box(navy,k*9.23,-25,z,5,36,6.31,0,true)
      box(warm,k*12.41,2.6,z,.4,.72,.5,LIGHT)
      glow(warm,k*12.41,2.85,z,3.8)
    }
    for(let i=0;i<5;i++) {
      const z=11-4*i
      box(warm,k*11.87,6,z,.32,8,.62,LIGHT)
      glow(warm,k*11.36,7,z,4.3)
    }
  }
  box(0x070e1b,0,6,-10,28,20,1,0,true)
  box(ink,0,16,0,38,5,27,0,true)
  box(snow,0,18.82,0,39,1.31,28,ICE)
  box(red,0,15.8,13.51,38,2.41,.75,PAINT)
  box(warm,0,14.49,14,32,.28,.28,LIGHT)
  for(const x of [-8,0,8]){
    for(let i=0;i<2;i++){
      const u=i?1:-1
      beam(cyan,[x,11.2,12.58],[x+u*1.3,12.53,12.58],.38,.31,LIGHT)
    }
    glow(cyan,x,11.7,12.86,3.8)
  }
}

function shelters({at,box,beam,glow},s){
  // Staging shelters with benches, relief supplies and striped end stops.
  const z=s>0?158:-168
  at(0,24,z)
  for(const k of sides) {
    const row=s>0?17:25
    box(navy,k*50,1.65,row,6,3.5,5,0,true)
    for(const sign of sides) {
      box(red,k*50,1.65,row+sign*2.48,6.2,3.69,.47,PAINT)
      for(let i=-2;i<=2;i++)box(oxide,k*50+i,1.59,row+sign*2.77,.3,3.21,.18)
    }
    box(snow,k*50,3.54,row,6.36,.53,5.68,ICE)
    box(ink,k*45,1.41,row,2.37,2.96,3.2,0,true)
    box(gold,k*45,1.7,row,2.53,.49,3.36)
    for(const d of sides){
      const edge=s>0?20:33
      box(navy,k*29,.67,d*edge,10,1.26,.9,0,true)
      box(cream,k*29,1.13,d*edge,10.13,.91,1.13)
      for(let i=-3;i<=3;i++)box(red,k*29+i*1.31,1.13,d*edge,.58,.87,1.23,PAINT,false,-.42)
      for(const a of sides){
        box(ink,k*29+4.5*a,1.93,d*edge,.32,.96,.32)
        box(gold,k*29+4.5*a,2.56,d*edge,.49,.43,.49,LIGHT)
        glow(gold,k*29+4.5*a,2.69,d*edge,2.5)
      }
    }
  }
}

function village({at,box,beam,glow},s){
  const z=s<0?73:-92, y=s<0?10:20
  for(let i=0;i<7;i++) {
    const rear=i>=4, x=(rear?146:123)*s
    const pz=z+(rear?(i-5)*19:(i-1.5)*16)
    at(x,y,pz,-s*PI*.5)
    const h=(rear?13:6)+(i%3)*1.2
    const wall=i%3===0?0xa04b34:0x634039
    box(wall,0,h/2,0,12,h,12,0,true)
    box(steel,0,.68,0,12.34,1.42,12.35)
    for(let j=0;j<(rear?3:1);j++) {
      for(const k of sides){
        box(warm,0,h-2.2-j*3.54,k*6.05,9,2.26,.26,WINDOW)
        box(warm,k*6.09,h-2.2-j*3.54,0,.21,2.26,9,WINDOW)
        box(ink,0,h-3.55-j*3.54,k*6.09,11.78,.36,.67)
      }
    }
    box(oxide,0,h+1.05,0,7,2.56,11.95,0,true)
    box(ink,3.4,1.65,6.2,2.11,3.61,.61)
    box(red,3.4,1.45,6.57,1.57,2.97,.21)
    box(warm,3.4,2.08,6.72,1.11,.8,.08,WINDOW)
    box(steel,3.4,.27,7.14,2.67,.71,1.65)
    box(snow,3.4,3.48,6.9,2.98,.36,2.26,ICE)
    if(!rear) {
      box(ink,0,.71,8.55,16.1,.25,.24)
      box(steel,0,1.47,8.55,16.1,.18,.21)
      for(let j=-2;j<=2;j++)box(navy,j*3.67,.88,8.55,.26,1.87,.25)
    }
    for(const k of sides){
      box(ink,k*3.32,h+1.57,0,7.78,.97,14.56,0,true,-k*.46)
      box(snow,k*3.32,h+2.17,0,7.95,.86,14.77,ICE,false,-k*.46)
      beam(ink,[k*6,h-.3,6.07],[0,h+2.99,6.07],.46)
    }
    box(navy,0,h+2.93,0,1.2,.91,11.98)
    box(warm,0,h+1.11,6.1,1.67,1.68,.46,LIGHT)
    box(ink,-3.56,h+2,-3,1.42,5.5,1.42,0,true)
    box(snow,-3.56,h+4.85,-3,1.69,.33,1.69,ICE)
    glow(warm,0,h+1,6.64,6.33)
    box(warm,3.39,3.24,7.43,1.56,.21,.42,LIGHT)
    glow(warm,3.39,3.09,7.5,3.82)
  }
}

// One atlas for the stop names, platforms and destination display. A separate
// pair of panels rides with the coach. Node collision checks need no canvas.
function lettering(scene,bus){
  if(typeof document==='undefined')return
  const atlas=document.createElement('canvas')
  atlas.width=1024
  atlas.height=1024
  const ctx=atlas.getContext('2d')
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(const [i,label] of ['雪山北站','雪山南站','1  号站台','2  号站台','救 援 车'].entries()){
    ctx.fillStyle=i<2?'#163c56':'#132133'
    ctx.fillRect(0,i*192,1024,192)
    ctx.fillStyle=i===4?'#ffcf64':'#ffe8a4'
    ctx.font='900 146px Arial, "PingFang SC", sans-serif'
    ctx.fillText(label,512,i*192+102,858)
    for(const k of sides)ctx.fillRect(504+k*462,i*192+28,16,136)
  }
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshBasicMaterial({map})
  const structures=[], vehicle=[]
  function plate(parts,row,x,y,z,width,angle) {
    const geo=new T.PlaneGeometry(width,width*.1875)
    const uv=geo.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setY(i,1.-((1.-uv.getY(i))*.182+row*.1875+.003))
    geo.rotateY(angle).translate(x,y,z)
    parts.push(geo)
  }
  for(const s of sides) {
    const z=s>0?158:-168
    for(const k of sides){
      plate(structures,s>0?1:0,k*47.34,34,z,17.25,-k*PI/2)
      plate(structures,k>0?3:2,k*40.92,30,z,9.26,-k*PI/2)
    }
    plate(vehicle,4,6,27.49,s*6.96,1.98,s>0?0:PI)
  }
  scene.add(new T.Mesh(mergeGeometries(structures),material))
  bus.add(new T.Mesh(mergeGeometries(vehicle),material))
}

// The maintenance cage hangs from a travelling hoist on the east bank.
function maintenanceCrane({at,box,beam,glow}){
  at(112,20,-81)
  box(navy,0,1.1,0,7,2.2,7,0,true)
  box(oxide,0,22,0,2.6,40,2.6,0,true)
  for(const z of sides){
    for(const x of sides)box(gold,x*2,22,z*2,.46,40,.46)
    for(let j=0;j<8;j++){
      const s=j%2?1:-1
      beam(ember,[s*2,2+5*j,z*2],[-s*2,7+5*j,z*2],.34)
      beam(gold,[z*2,2+5*j,s*2],[z*2,7+5*j,-s*2],.32)
    }
    box(gold,-24,44,z*1.75,65,.56,.54)
    box(red,-24,47,z*1.75,65,.61,.52)
    for(let j=0;j<16;j++){
      const a=j%2?44:47
      beam(j%2?gold:ember,[-56+4*j,a,z*1.75],[-52+4*j,91-a,z*1.75],.3)
    }
    beam(steel,[0,56,z*1.75],[-50,47,z*1.75],.21)
    beam(steel,[0,56,z*1.75],[7,47,z*1.75],.21)
    beam(gold,[0,56,z*1.75],[-3,47,z*1.75],.52)
    beam(gold,[0,56,z*1.75],[3,47,z*1.75],.52)
  }
  box(navy,-24,43.7,0,65,.63,3.3,0,true)
  box(steel,5,43.2,0,6,6,5,0,true)
  box(oxide,-3,41.7,0,5.8,4.2,5.6)
  box(warm,-5.96,41.8,0,.2,2.2,4.9,WINDOW)
  box(warm,-3,41.8,2.84,4.8,2.2,.2,WINDOW)
  for(const x of [0,-55]){
    const y=x?47.8:56.42
    box(red,x,y,0,1.3,.97,3.81,WARN)
    glow(ember,x,y,0,6,WARN)
  }
}
