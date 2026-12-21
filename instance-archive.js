import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildRescueCar } from './archive-rescue.js'
import { ARCHIVE_RESCUE } from './archive-route.js'

// The station is a dry pressure vessel. Three layers outside its glass
// (shoals, drifting medusae and deep water) give the windows real parallax.
export function buildArchive(scene) {
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const { sin, cos, PI } = Math, tau = 2 * PI
  let seed = 318
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const clock = { value: 0 }, resonance = { value: 0 }
  const [coachX,,coachZ]=ARCHIVE_RESCUE.inside[1]
  const uniforms = { clock, resonance, coach:{value:new T.Vector2(coachX,coachZ)} }
  const ink = 0x091526, navy = 0x15283e, steel = 0x30516a, silver = 0x88b3bc
  const cream = 0xefd9a2, rust = 0xbc6036, bronze = 0xb4723c, gold = 0xffb637
  const lamp = 0xffe795, ice = 0x72fff3, red = 0xef4937
  scene.background = new T.Color(0x062d48)
  scene.fog = new T.FogExp2(0x116078, .0042)
  scene.add(new T.HemisphereLight(0xd8ffff, 0x4581b0, 1.45))
  const sun = new T.DirectionalLight(0xffe6bb, 2.25)
  sun.position.set(-25, 45, 18)
  scene.add(sun)

  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  const solids = group(scene), details = group(scene), glow = group(scene)
  const castings = group(scene)
  const colorize = (g, hex) => {
    const c = new T.Color(hex), n = g.attributes.position.count
    const rgb = new Float32Array(n * 3)
    for (let i=0; i<n; i++) c.toArray(rgb, 3*i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    return g
  }
  function shape(p, geometry, hex, x=0, y=0, z=0) {
    const o = new T.Mesh(colorize(geometry,hex), null)
    p.add(o); o.position.set(x,y,z)
    return o
  }
  const box = (p,c,x,y,z,w,h,d) => shape(p,new T.BoxGeometry(w,h,d),c,x,y,z)
  const cyl = (p,c,x,y,z,r,h,r2=r,n=16) => shape(p,new T.CylinderGeometry(r,r2,h,n),c,x,y,z)
  const torus = (p,c,x,y,z,r,d,t=tau) => shape(p,new T.TorusGeometry(r,d,6,56,t),c,x,y,z)
  function strut(p,c,a,b,w,d=w) {
    const delta = b.clone().sub(a), mid = a.clone().lerp(b,.5)
    const o = box(p,c,mid.x,mid.y,mid.z,w,delta.length(),d)
    o.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize())
    return o
  }
  // Every batched mesh uses world-space vertices and an identity transform.
  function batch(p, mat) {
    p.updateMatrixWorld(true)
    const list = []
    p.traverse(o => {
      if (!o.isMesh) return
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      geo.applyMatrix4(o.matrixWorld)
      geo.deleteAttribute('uv')
      list.push(geo)
    })
    const merged = mergeGeometries(list)
    p.clear()
    p.add(new T.Mesh(merged, mat))
    return merged
  }
  function shader(common,vertex,fragment,options={},attributes='') {
    return new T.ShaderMaterial({
      uniforms, ...options,
      vertexShader: attributes+common+'\nvoid main(){vec3 p=position;'+vertex+
        '\ngl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: common+'\nvoid main(){'+fragment+
        '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    })
  }
  const solidMat = shader(`
    varying vec3 P,N,C;
    uniform vec2 coach;
    uniform float clock,resonance;`, 'P=position;N=normal;C=color;', `
    vec3 dir=cameraPosition-P;
    float d=length(dir);
    vec3 n=normalize(N);
    float day=dot(n, normalize(vec3(-.6,.82,.42)));
    vec3 eye=normalize(dir);
    float edge=pow(max(0.,1.-abs(dot(n,eye))),3.);
    vec3 c=C*(vec3(.38,.55,.67)+vec3(.28,.4,.48)*step(-.2,day)+vec3(.57,.54,.45)*step(.4,day));
    float bay=pow(.5+.5*cos((P.z-40.+P.y*.09)*.14784),3.);
    c*=.67+bay*.56;
    float pool=sin(P.z*.55+P.x*.21+sin(P.x+clock*.4)+clock*.74)+sin(P.x*.41-P.z*.27+cos(P.z*.26+clock*.55));
    float ripple=smoothstep(1.45,1.92,pool)*smoothstep(.2,.9,n.y);
    c+=vec3(.03,.19,.22)*(ripple+.55*edge)*(.42+bay);
    c+=vec3(.028,.116,.165)*smoothstep(25.,65.,P.y);
    // The glazed ceramic deck catches the vaulted skylight and its mullions.
    // Fade the narrow channels before they turn into moiré on the horizon.
    if(P.y<.14&&n.y>.9&&abs(P.x)<38.4&&d<145.) {
      float x=abs(P.x);
      float nearDeck=1.-smoothstep(60.,143.,d);
      vec2 tile=abs(mod(vec2(x,P.z+5.),vec2(6.,10.))-vec2(3.,5.));
      float seam=min(tile.x,tile.y);
      float pixel=min(.55,max(fwidth(P.x),fwidth(P.z)));
      float grout=1.-smoothstep(.038,.05+.52*pixel,seam);
      float lip=1.-smoothstep(.025,.04+.38*pixel,abs(seam-.14));
      float shade=.48+.52*smoothstep(.08,1.05,abs(x-11.8));
      float joint=abs(x-8.4);
      float grille=1.-smoothstep(.45,.52+pixel,joint);
      float rib=step(.69,fract(P.z*1.5))*(1.-smoothstep(.12,.45,pixel));
      c*=mix(1.,shade*(1.-grout*.78)*(1.-grille*.75),nearDeck);
      c+=vec3(.057,.104,.139)*nearDeck*(.33*lip+rib*grille+.4*(1.-smoothstep(.04,.09+pixel,abs(joint-.58))));
      // Approximate the reflection on the damp floor with a second,
      // perspective-correct intersection at the height of the vaulted ribs.
      vec2 roof=P.xz-eye.xz*72./max(.13,eye.y);
      float glaze=(1.-smoothstep(26.,54.,abs(roof.x)))*(.55+.45*cos(roof.y*.15));
      float skylight=.5+.5*cos(roof.x*.57);
      float railGlow=exp(-min(abs(x-14.),abs(x-20.))*1.35);
      c+=nearDeck*(vec3(.027,.129,.164)*glaze*(.52+.48*skylight)+vec3(.22,.102,.023)*railGlow);
    }
    if(C.r>.77&&C.g>.27)c+=C*.32;
    if(P.y<1.15) {
      vec2 offset=abs(P.xz-coach)-vec2(9.35,15.3);
      c*=.26+.74*smoothstep(0.,3.2,max(offset.x,offset.y));
    }
    if(P.z< -232.)c+=vec3(.56,.205,.024)*(resonance+.24)*edge;
    c=mix(c,vec3(.012,.152,.21),.86*(1.-exp(-d*d*.000022)));
    gl_FragColor=vec4(c,1.);
  `,{ vertexColors:true,side:T.DoubleSide })

  // A brushed bronze surface with bands of cool reflected window light
  // and tight gold highlights. The glints follow the viewer around the bell.
  const foundryMat = shader(`
    varying vec3 P,N,C;
    uniform float clock,resonance;`, 'P=position;N=normal;C=color;', `
    vec3 v=normalize(cameraPosition-P),n=normalize(N);
    if(dot(n,v)<0.) n=-n;
    vec3 rel=P-vec3(0.,0.,-253.);
    float a=atan(rel.x,rel.z);
    vec3 r=reflect(-v,n);
    float phi=atan(r.x,r.z);
    float ndv=max(0.,dot(n,v));
    float edge=pow(1.-ndv,3.);
    float facing=dot(n,normalize(vec3(-.75,.65,.6)));
    float strip=abs(sin(phi+.74+r.y*.33));
    float soft=1.-smoothstep(.08,.58,strip);
    float key=1.-smoothstep(.04,.115,strip);
    float pane=1.-smoothstep(.025,.18,abs(sin(phi-1.22-r.y*.22)));
    float lintel=1.-smoothstep(.035,.12,abs(r.y-.42));
    float warm=smoothstep(.23,.81,C.r);
    float shade=.39+.33*smoothstep(-.55,.18,facing)+.14*smoothstep(.15,.18,facing);
    vec3 c=C*shade*vec3(1.06,.88,.68);
    c+=vec3(.005,.024,.032)*(.8+.2*n.y);
    c+=(C*vec3(.64,.87,.82)+vec3(.085,.046,.012))*(soft*.63+key*.8+lintel*.68);
    c+=vec3(.135,.264,.31)*(pane*.61+edge*.87)*(.6+.4*warm);
    c+=vec3(.77,.34,.035)*edge*(.33+.44*resonance);
    if(abs(rel.x)<19.&&length(rel.xz)<19.&&P.y>21.&&P.y<57.){
      // Recessed tidal engraving between the lower cast mouldings.
      float band=abs(P.y-25.1);
      if(band<2.4) {
        float wave=.69*cos(a*24.);
        float etch=min(abs(band-1.49),abs(abs(P.y-25.1-wave)-.25));
        float aa=min(.4,fwidth(etch));
        float inlay=1.-smoothstep(.048,.085+aa,etch);
        c*=1.-.35*(1.-smoothstep(.09,.18+aa,etch));
        c=mix(c,vec3(.87,.46,.12)*(.8+soft*.5),inlay);
      }
      float recess=min(abs(P.y-47.),abs(P.y-31.));
      c*=.65+.35*smoothstep(.52,1.4,recess);
      float brushed=.5+.5*sin(P.y*19.+sin(14.*a));
      c*=1.-.054*brushed*(1.-smoothstep(.028,.14,fwidth(P.y)));
    }
    float d=length(cameraPosition-P);
    c=mix(c,vec3(.012,.152,.21),.86*(1.-exp(-d*d*.000022)));
    gl_FragColor=vec4(c,1.);
  `,{vertexColors:true,side:T.DoubleSide})

  // Deep sea and broken sunlight viewed through the pressure panes.
  const ocean = shader('varying vec3 P; uniform float clock;', 'P=position;', `
    vec3 v=normalize(P-cameraPosition);
    float h=clamp((P.y+24.)*.008,0.,1.);
    float q=P.z*.064+P.x*.021+P.y*.032;
    float a=.5+.5*sin(q+1.4*sin(q*1.4+clock*.21)+clock*.18);
    float b=.5+.5*sin(q*3.+sin(q*4.-clock*.24));
    float shaft=(pow(a,5.)*.64+pow(b,8.)*.23)*h;
    vec3 col=mix(vec3(.003,.042,.112),vec3(.004,.58,.58),h*h);
    col+=vec3(.21,.75,.68)*(shaft+.3*pow(h,5.));
    gl_FragColor=vec4(col,1.);
  `,{side:T.BackSide})
  const sea = new T.Mesh(new T.BoxGeometry(295,245,620),ocean)
  sea.position.set(0,17,-98); scene.add(sea)

  // Paving, service trenches and the inset gold induction rails.
  box(solids,navy,0,-1,-98,132,2,360)
  box(solids,ink,0,37,79,132,78,2)
  box(solids,ink,0,37,-276,132,78,2)
  for (const side of [-1,1]) {
    box(solids,steel,side*50,1.6,-98,23,3.2,354)
    box(solids,navy,side*61,5,-98,6,10,354)
    box(solids,ink,side*60,68,-98,8,16,354)
    box(details,silver,side*38.6,3,-98,.42,1,354)
    box(glow,ice,side*38.35,2.1,-98,.17,.24,354)
    box(details,ink,side*17,.08,-98,10,.16,354)
    for(const dx of [-4.9,4.9])box(details,steel,side*(17+dx),.14,-98,.32,.31,354)
    for (const dx of [-3,3]) {
      const x=side*(17+dx)
      box(solids,steel,x,.45,-98,.82,.88,354)
      box(details,ink,x,.41,-98,1.74,.26,354)
      for (const s of [-1,1]) box(details,silver,x+s*.65,.55,-98,.15,.12,354)
      box(details,gold,x,.96,-98,1.08,.24,354)
      box(glow,lamp,x,1.10,-98,.16,.035,354)
    }
    for(let z=75;z>-275;z-=5) {
      box(details,steel,side*17,.25,z,9,.25,1.05)
      box(details,z%10===0?cream:gold,side*36,.09,z,1.7,.14,2.5).rotation.y=.39*side
      if(z%10===0){
        box(details,ink,side*29,.025,z,12,.045,.21)
        box(details,ink,side*5.8,.025,z,11.5,.045,.21)
        box(details,steel,side*2,.08,z,4.65,.1,.78).rotation.y=-side*.55
      }
    }
    // Upper track: two iron carrier beams with ceramic insulators.
    box(solids,navy,side*35,64,-98,3,4,354)
    box(details,gold,side*35,62,-98,4,.7,354)
    box(details,ink,side*35,66,-98,4,.6,354)
    for(let z=65;z>-270;z-=21) {
      strut(solids,steel,V(35*side,64,z),V(49*side,75,z),1.1,1.3)
      box(details,silver,side*35,64,z,3.4,4.3,1.7)
    }
  }

  // Nine repeating pressure ribs frame a gradually opening nave.
  for (let i=0;i<9;i++) {
    const z=65-i*42
    for (const s of [-1,1]) {
      box(solids,navy,55*s,35,z,9,70,6.8)
      box(solids,ink,53*s,10,z,13,15,10)
      // Recessed flutes and bevelled shoes carry the arch down to the platform.
      const shoe=group(details,53*s,3.2,z)
      box(shoe,navy,0,1,0,13.45,2,10.48)
      box(shoe,steel,0,2.08,0,13.54,.2,10.58)
      box(shoe,steel,0,12.05,0,13.43,1.33,10.44)
      box(shoe,bronze,0,11.23,0,13.5,.27,10.52)
      for(let flute=-1;flute<=1;flute++) {
        const x=3.72*flute
        box(shoe,navy,x,6.72,5.04,3.25,8.24,.13)
        box(shoe,steel,x-1.5,6.72,5.14,.21,8.24,.12)
        box(shoe,navy,-6.55*s,6.72,3*flute,.12,8.24,2.6)
        box(shoe,steel,-6.64*s,6.72,3*flute+1.2,.12,8.24,.18)
      }
      for (const da of [-1,1]) {
        box(shoe,steel,da*6.17,6.72,4.89,.84,9.12,.87).rotation.y=PI/4
        box(shoe,bronze,da*6.17,6.72,5.47,.18,9.12,.18)
      }
      box(details,steel,52*s,32,z+3.7,5.2,45,1.2)
      box(details,bronze,49.3*s,34,z,1.7,45,5.3)
      box(details,ink,48.36*s,31,z,.34,23,3.1)
      box(details,steel,48.19*s,31,z,.18,22,1.9)
      box(glow,ice,48.06*s,31,z,.14,15,.24)
      for (const h of [13,18,43,48]) {
        box(details,steel,53*s,h,z,12,1.7,8.5)
        box(details,gold,53*s,h+1,z,12.2,.42,8.7)
      }
      for (const x of [48.25,51.2]) box(glow,ice,x*s,30.6,z+3.91,.35,21,.36)
      // Vault made of fitted, stepped voussoirs, with recessed brass inlay.
      const arc = u=>V(s*52*cos(u),37+35*sin(u),z)
      for(let j=0;j<10;j++){
        const a=arc(PI*j/20), b=arc(PI*(j+1)/20)
        strut(solids,j%2?navy:steel,a,b,4.1,5.2)
        strut(details,bronze,a.clone().add(V(0,-.9,2.72)),b.clone().add(V(0,-.9,2.72)),.7,.42)
        if(j>0)strut(glow, i===5?lamp:ice,a.clone().add(V(0,-2.42,0)),b.clone().add(V(0,-2.42,0)),.26,.55)
      }
      if (i===8) continue
      // Continuous rails anchor the tall casements.
      for (const dy of [11,59]) box(details,bronze,s*61,dy,z-21,3,1.2,40)
      for(const dz of [12,21,30]) {
        box(solids,navy,s*62,34,z-dz,2,52,1.12)
        box(details,silver,s*60.95,34,z-dz,.32,49,.33)
      }
      for (const dir of [-1,1]) {
        strut(details,steel,V(s*61,44,z-21+dir*17),V(s*61,60,z-21),1.15)
        strut(details,bronze,V(s*61,14,z-21+dir*17),V(s*61,9,z-21),.72)
      }
      // Archive cabinets and break boxes occupy the platform, out of the flight line.
      const n=2+Math.floor(random()*3)
      for(let j=0;j<n;j++) {
        const q=z-10-j*7,h=4+random()*6,x=(48+random()*6)*s
        box(solids,navy,x,3.2+h*.5,q,5,h,5.6)
        for(let k=0;k<4;k++) {
          box(details,steel,x-2.56*s,4+h*.21*k,q,.3,.7,4.9)
          box(glow,k===2?lamp:ice,x-2.78*s,4+h*.21*k,q+1.45,.19,.27,.79)
        }
        box(details,rust,x,3.3+h,q,5.2,.25,5.8)
      }
    }
    box(solids,ink,0,73.6,z,124,3,5)
    box(details,gold,0,70.1,z,6,4.5,5.9)
  }
  for(let x=-55;x<=55;x+=11)box(solids,steel,x,75,-98,1.2,2,354)

  // Ceramic platform markers. One painted atlas, one draw call for all
  // eight panels. Bake only the type so the frame still receives caustics.
  if (typeof document !== 'undefined') {
    const signs = group(scene)
    const atlas = document.createElement('canvas')
    atlas.width=1024; atlas.height=768
    const brush=atlas.getContext('2d')
    const titles=['海底站','档案室','维修区','钟楼']
    for(let i=0;i<4;i++) {
      const z=-19-i*84, c=i===2?'#f26c47':'#f9bb4d'
      brush.save(); brush.translate(i*256,0)
      brush.fillStyle='#0a1e31'; brush.fillRect(0,0,256,768)
      brush.fillStyle=c; brush.fillRect(0,0,256,202)
      brush.textAlign='center'; brush.fillStyle='#092037'; brush.font='900 148px Arial'
      brush.fillText('0'+(i+1),128,155)
      brush.fillStyle='#fff4d5'; brush.font='bold 96px sans-serif'
      for(const [n,glyph] of Array.from(titles[i]).entries())brush.fillText(glyph,128,321+n*109)
      brush.fillStyle=c
      for(let k=0;k<3;k++){
        brush.beginPath()
        brush.moveTo(50,625+k*36);brush.lineTo(128,606+k*36);brush.lineTo(206,625+k*36)
        brush.lineWidth=13;brush.strokeStyle=c;brush.stroke()
      }
      brush.fillRect(0,742,256,26)
      brush.restore()
      for(const s of [-1,1]) {
        box(details,ink,51.5*s,30,z+4.3,6.4,18.4,.85)
        const geo=new T.PlaneGeometry(5.6,16.8)
        const uv=geo.attributes.uv
        for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)*.994+i+.003)/4)
        shape(signs,geo,cream,51.5*s,30,z+4.76)
      }
    }
    const texture=new T.CanvasTexture(atlas)
    texture.colorSpace=T.SRGBColorSpace
    const enamel=new T.MeshBasicMaterial({map:texture})
    const meshes=signs.children.map(o=>o.geometry.translate(...o.position.toArray()))
    signs.clear()
    signs.add(new T.Mesh(mergeGeometries(meshes),enamel))
  }

  // One disabled shuttle has dropped a bogie and hangs askew from its cables.
  function car(s,z,y,pitch,roll,blackout) {
    const x=s*35, car=group(solids,x,y,z), trim=group(details,x,y,z), bulbs=group(glow,x,y,z)
    for(const g of [car,trim,bulbs])g.rotation.set(pitch,0,roll)
    box(car,cream,0,0,0,8.8,8,31)
    box(car,ink,0,-4,0,7.1,1.5,28)
    box(trim,navy,0,1,0,9,3.6,31.25)
    box(trim,rust,0,-2.7,0,9,.96,31.28)
    box(trim,steel,0,4.2,0,8,.62,31.1)
    for(const side of [-1,1]){
      for(let j=-3;j<=3;j++) {
        box(bulbs,blackout&&j%3!==0?0x163651:lamp,side*4.53,1,j*4,.09,2.4,3.45)
      }
      box(trim,steel,side*2,1,15.75,3.6,2.45,.3)
      box(bulbs,blackout?red:lamp,3*side,-1.8,15.8,1.34,.75,.3)
      const a=V(0,4.2,side*10).applyEuler(car.rotation).add(car.position)
      strut(solids,ink,a,V(x,62,z+10*side),.72)
      box(solids,steel,x,61,z+10*side,5,2.2,5)
      if(blackout){
        const points=[V(3*side,-4,11),V(4*side,-6.5,5),V(2*side,-5.9,-3),V(3*side,-4,-10)]
        shape(trim,new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.14,5),ink)
        for (let i=0;i<5;i++) {
          box(trim,gold,4.56*side,-1.57,8+1.04*i,.12,1.23,.52).rotation.x=-.53
        }
        strut(trim,steel,V(side*4.67,2.3,2),V(side*4.67,-.3,5),.32)
      }
    }
  }
  car(-1,-2,55,-.047,.035,false)
  car(1,-57,54,.14,-.09,true)
  car(-1,-134,55,-.073,.067,true)
  car(1,-174,55,.04,0,false)
  // Spilled archival cases below the derailed cars.
  for (const [x,z] of [[43,-53],[-43,-130]]){
    for(let j=0;j<6;j++){
      const item=group(solids,x+random()*4-2,4.1,z+j*2.9)
      item.rotation.y=random()*1.65
      box(item,j%3?rust:steel,0,0,0,2.8,1.8,1.8)
      for (const dx of [-.85,.85])box(item,ink,dx,0,0,.2,1.87,1.95)
      box(item,cream,0,.2,.94,1,.64,.1)
    }
  }

  // A monumental cast bell and striker under the rose window.
  const end=-253
  box(solids,bronze,0,70,end,44,6,7)
  for(const y of [67.46,72.54])box(castings,gold,0,y,end,45,.68,7.5)
  for(const side of [-1,1]){
    cyl(solids,navy,side*21,34,end,2.6,67,3.7)
    for(let h=5;h<=65;h+=10){
      cyl(castings,bronze,side*21,h,end,3.8,1.2,3.8,32)
      for (const sy of [-.6,.6])cyl(castings,gold,side*21,h+sy,end,3.9,.16,3.9,32)
    }
    for(let k=0;k<12;k++){
      const a=k*PI/6
      const flute=group(details,side*21,0,end)
      flute.rotation.y=a
      strut(flute,steel,V(0,5,3.69),V(0,65,2.69),.25,.25)
    }
    for(let i=0;i<10;i++){
      const ring=shape(castings,new T.TorusGeometry(1.35,.38,8,20),bronze,side*13,67-2*i,end)
      ring.rotation.y=i%2*.5*PI
    }
  }
  cyl(solids,ink,0,64,end,3.8,12)
  const profile=[[0,57],[6,57],[10,55],[12,51],[12.4,44],[13,33],[14.3,28],[17.8,23],[18,21],[16.4,20],[14.8,22],[11.4,29],[10.2,48],[7,53],[0,53]]
  shape(solids,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),bronze,0,0,end)
  // Keep the original collision silhouette and wrap a finer spun shell around it.
  const skin=profile.slice(0,10).map(([r,h])=>new T.Vector2(r+.08,h))
  shape(castings,new T.LatheGeometry(skin,112),bronze,0,0,end)
  for(const [h,r] of [[54,11],[51,12],[47,12.36],[31,13.6],[28,14.5],[22,18]]){
    shape(castings,new T.TorusGeometry(r,.53,12,96),gold,0,h,end).rotation.x=PI/2
  }
  for(const [h,r] of [[49.8,12.25],[48.4,12.39],[29.7,13.99],[20.75,17.94]]){
    shape(castings,new T.TorusGeometry(r,.13,6,96),cream,0,h,end).rotation.x=PI/2
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24, g=group(castings,0,0,end)
    g.rotation.y=a
    strut(g,rust,V(0,31,13.42),V(0,47,12.28),.72,.44)
    strut(g,gold,V(0,31,13.68),V(0,47,12.54),.21,.17)
    for(const [y,d] of [[33,13.09],[45,12.53]]){
      cyl(g,ink,0,y,d+.12,.83,.29,.9,12).rotation.x=PI/2
      shape(g,new T.SphereGeometry(.7,12,7,0,PI),gold,0,y,d+.26).scale.z=.68
    }
    if(i%3===0){
      // A compass rose in black enamel, backed by a stepped brass bezel.
      for(const [size,d,c] of [[5.1,13.31,ink],[4.83,13.52,gold],[4.17,13.74,navy]]){
        box(g,c,0,39,d,size,size,.28).rotation.z=PI/4
      }
      shape(g,new T.TorusGeometry(1.85,.125,6,32),gold,0,39,13.96)
      for (let k=0;k<8;k++){
        const tip=group(g,0,39,14.05)
        tip.rotation.z=k*PI/4
        const h=k%2?.96:1.68
        cyl(tip,k%2?bronze:gold,0,.56+h*.5,0,0,h,.375,4)
      }
      shape(g,new T.SphereGeometry(.72,14,8),gold,0,39,14.1).scale.z=.72
      shape(g,new T.SphereGeometry(.51,14,8),0x26ddd0,0,39,14.39).scale.z=.82
    }
  }
  cyl(solids,ink,0,19,end,1,13)
  shape(solids,new T.SphereGeometry(3.1,16,10),gold,0,13,end)
  shape(castings,new T.SphereGeometry(3.13,38,24),gold,0,13,end)
  torus(castings,bronze,0,13,end,3.14,.19).rotation.x=PI/2
  torus(glow,lamp,0,20.6,end,16.8,.38).rotation.x=PI/2
  for(const r of [27,31,34])torus(details,bronze,0,37,-272,r,1)
  for(let i=0;i<36;i++){
    const a=i*tau/36
    const pin=group(glow,0,37,-271)
    pin.rotation.z=a
    box(pin,i%3?ice:lamp,0,29,0,i%3?1.3:2.8,i%3?6:11,.44)
    if(i%3===0)box(pin,ice,0,19,0,2,8,.44)
  }
  // Radial bronze pavement in the final chamber.
  for(const r of [25,30,35])torus(details,gold,0,.14,-204,r,.22).rotation.x=PI/2
  const rescue=buildRescueCar(scene,{solids,details,glow,group,shape,box,cyl,batch,clock})
  batch(solids,solidMat)
  solids.add(rescue.glass)
  batch(castings,foundryMat)
  batch(details,solidMat)
  batch(glow,new T.MeshBasicMaterial({vertexColors:true}))
  const glass = group(solids)
  for (const s of [-1,1])box(glass,ice,s*64.25,38,-98,.5,80,355)
  box(glass,ice,0,76.25,-98,129,.5,355)
  batch(glass,new T.MeshBasicMaterial({visible:false}))
  solids.add(glass.children[0])
  solids.remove(glass)

  // The shoals follow off-axis currents beyond the glass. Several depths
  // keep the small schools moving relative to one another as the pilot banks.
  const shoals=group(scene)
  // A gently keeled body and forked tail read in silhouette through the glass.
  const shoalProfile=new T.BufferGeometry()
  shoalProfile.setAttribute('position',new T.Float32BufferAttribute([
    0,.04,-1.65, 0,.41,-.76, 0,.49,-.16, 0,.07,1.18, 0,.56,2.09, 0,0,1.87,
    0,-.56,2.09, 0,-.07,1.18, 0,-.37,-.17, 0,-.28,-.94, .24,0,-.38, -.24,0,-.38,
    0,.68,.19, 0,.29,.34,
  ],3))
  shoalProfile.setIndex([
    0,1,10, 1,2,10, 2,3,10, 3,7,10, 7,8,10, 8,9,10, 9,0,10,
    1,0,11, 2,1,11, 3,2,11, 7,3,11, 8,7,11, 9,8,11, 0,9,11,
    3,4,5, 3,5,7, 5,6,7, 2,12,13,
  ])
  shoalProfile.setAttribute('flex',new T.Float32BufferAttribute([0,0,0,.1,1,.85,1,.1,0,0,0,0,0,0],1))
  for(const s of [-1,1])for(let k=0;k<9;k++){
    const baseZ=66-k*47, baseY=16+random()*29
    for(let i=0;i<28;i++){
      const w=.55+random()*1.2
      const fish=group(shoals,s*(79+22*random()),baseY+13*(random()-.5),baseZ+35*(random()-.5))
      fish.rotation.x=Math.sin(i)*.16
      const tint=i%7===0?ice:0x073e57
      shape(fish,shoalProfile.clone(),tint).scale.setScalar(w)
    }
  }
  batch(shoals,shader('uniform float clock; varying vec3 C;',`
    p.x+=flex*.46*sin(clock*8.4+p.x*1.14+p.z*.2);
    p.y+=2.4*sin(clock*.87+p.z*.09);
    p.z-=16.*sin(clock*.31+p.x*.035); C=color;
  `, 'gl_FragColor=vec4(C,1.);',{vertexColors:true,side:T.DoubleSide},'attribute float flex;'))

  const medusae=[]
  const jellyMaterial=shader('uniform float clock; varying vec3 C,N,P,L; varying float phase;',`
    L=position;
    phase=clock*1.65+modelMatrix[3].z;
    float wave=.5+.5*sin(phase);
    float swell=smoothstep(-2.,2.,p.y);
    p.xz*=1.+.055*wave*swell-.075*wave*(1.-swell);
    p.y+=.9*wave*swell;
    p.x+=sin(p.y*.32+clock*1.12)*smoothstep(1.,11.,-p.y)*.85;
    p.z+=sin(p.y*.45+clock*1.3)*smoothstep(1.,11.,-p.y)*.92;
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=normalize(mat3(modelMatrix)*normal); C=color;
  `,`
    float edge=pow(1.-abs(dot(normalize(cameraPosition-P),normalize(N))),2.);
    vec3 c=C*(.38+1.7*edge)+vec3(.07,.12,.22);
    float alpha=.74;
    if(C.g>.92) {
      // The tide of light follows the ribs down to the scalloped fringe.
      float a=atan(L.z,L.x);
      float rib=.5+.5*cos(a*14.);
      float h=L.y-.49*(1.-rib)*smoothstep(0.,1.55,1.55-L.y);
      float pulse=.5+.5*cos(phase+h*.97);
      float vein=smoothstep(.90,.995,rib)*smoothstep(1.5,4.,length(L.xz));
      float rim=1.-smoothstep(.045,.32,abs(h+.58));
      c=mix(vec3(.08,.18,.54),vec3(.06,.72,.92),smoothstep(-.6,4.8,L.y));
      c+=vec3(.31,.82,.95)*(1.5*edge+vein*(.12+.32*pulse)+rim);
      alpha=.48+.24*edge+.25*rim+.1*vein;
    } else if(C.r<.56) {
      alpha*=smoothstep(.06,1.7,-L.y);
    }
    gl_FragColor=vec4(c,alpha);
  `,{vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
  const jelly = group(scene)
  const mantle=new T.SphereGeometry(7.5,56,10,0,tau,0,PI*.54)
  const fringe=mantle.attributes.position
  for(let i=0;i<fringe.count;i++) {
    const y=fringe.getY(i), a=Math.atan2(fringe.getZ(i),fringe.getX(i))
    fringe.setY(i,.76*y+.245*(1-cos(14*a))*T.MathUtils.smoothstep(2-y,0,2))
  }
  mantle.computeVertexNormals()
  shape(jelly,mantle,0x79f9ff)
  shape(jelly,new T.SphereGeometry(4.3,14,8),0xc681ff).scale.y=.68
  for(let i=0;i<14;i++){
    const a=tau*i/14, w=4+random()*2.6
    const pts=[]
    for(let j=0;j<=8;j++){
      const h=j*(1.1+.55*sin(a*3))
      const r=2.6+(w-2.6)*T.MathUtils.smoothstep(j,0,3)
      pts.push(V(r*cos(a)+.48*sin(j+a),-h,r*sin(a)+.92*sin(j*.9+a)))
    }
    const path=new T.CatmullRomCurve3(pts)
    const arm=new T.TubeGeometry(path,16,i%2?.16:.36,4)
    const v=arm.attributes.position, point=V()
    for(let k=0;k<=16;k++) {
      const t=k/16
      path.getPointAt(t,point)
      for(let l=k*5;l<k*5+5;l++) {
        const p=V().fromBufferAttribute(v,l).lerp(point,.94*t*t)
        v.setXYZ(l,p.x,p.y,p.z)
      }
    }
    shape(jelly,arm,i%2?0x6fe2ff:0xbc91ff)
  }
  batch(jelly,jellyMaterial)
  for (const s of [-1,1])for(let i=0;i<5;i++){
    const body=i===0&&s===-1?jelly:jelly.clone()
    const z=18-i*73+s*18
    body.position.set(s*(76+random()*15),24+random()*21,z)
    body.scale.setScalar(.85+random()*.94)
    scene.add(body)
    medusae.push({body,y:body.position.y,z})
  }

  // Soft-edged cones of caustic light project from gaps in the station roof.
  const shafts=group(scene)
  for(let i=0;i<8;i++){
    const sign=i%2===0?1:-1
    const start=V(sign*41,78,45-42*i), end=V(-sign*11,-6,24-42*i)
    const mid=start.clone().lerp(end,.5)
    const o=shape(shafts,new T.CylinderGeometry(4,16,start.distanceTo(end),24,1,true),ice,...mid.toArray())
    o.quaternion.setFromUnitVectors(V(0,1,0),start.sub(end).normalize())
  }
  const beams=shader('uniform float clock; varying vec3 P,N;', 'P=p; N=normal;', `
    float angle=abs(dot(normalize(cameraPosition-P),normalize(N)));
    float haze=smoothstep(-8.,74.,P.y);
    float streak=.65+.35*sin(P.z*1.73-P.y*.43+clock*.65);
    gl_FragColor=vec4(.20,.89,1.,(.1+.9*haze)*angle*.38*streak);
  `,{transparent:true,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})
  batch(shafts,beams)
  const dust=new T.BufferGeometry()
  const pos=[]
  for(let i=0;i<2050;i++)pos.push((random()-.5)*120,random()*72,76-random()*351)
  dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const sparks=new T.Points(dust,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`uniform float clock; varying float intensity;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+clock*(1.+.6*cos(p.x)),72.);
        p.x+=sin(clock*.42+p.z);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(122./max(1.,-mv.z),1.,7.);
        intensity=(.42+.31*cos(clock+p.z))*smoothstep(0.,8.,-mv.z);
      }`,
    fragmentShader:`varying float intensity;
      void main(){gl_FragColor=vec4(.59,1.,.98,intensity*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`,
  }))
  scene.add(sparks)
  const chime = new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const echo = new T.Mesh(new T.TorusGeometry(16.8,.39,6,72),chime)
  echo.rotation.x=PI/2
  scene.add(echo)

  // One punched ticket per passenger. Four rail streams rise along the
  // two sides of the bell, then settle into the minute marks of its dial.
  // Drive the whole procession from reel time so skips never leave stragglers.
  const departure = { value: 0 }
  const passengers = 317
  const tickets = new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{departure},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float departure;
      varying vec2 paper;
      varying float alpha,tint;
      float hash(float n){return fract(sin(n*13.562)*7324.47);}
      void main(){
        float id=float(gl_InstanceID),side=mod(id,2.)*2.-1.;
        float seed=hash(id+7.),lane=mod(floor(id*.5),2.);
        float u=clamp((departure-.32*seed)/(.50+.08*hash(id+6.)),0.,1.);
        float settle=smoothstep(.2,1.,u);
        float rise=sin(u*3.141593);
        float ring=mod(floor(id*.5),3.)-1.;
        float angle=-1.570796+3.141593*id/${passengers}.+side*(departure-.8)*.62;
        float radius=19.8+ring*1.42+.38*sin(angle*6.+departure*12.);
        vec3 finish=vec3(side*cos(angle)*radius,35.+sin(angle)*(radius-.9),-240.-side*cos(angle)*5.);
        vec3 origin=vec3(side*(14.+lane*6.),1.4,-197.-hash(id+19.)*33.);
        vec3 p=mix(origin,finish,settle);
        p.x+=side*rise*(4.6+3.1*sin(id+9.*u));
        p.y+=rise*(9.+hash(id+9.)*16.);
        p.z+=rise*3.*cos(11.*u+id);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float turn=mix(id+u*3.6,side*(angle+1.570796),settle);
        float size=mix(.84+seed*.52,.59,settle);
        paper=(uv-.5)*5.;
        eye.xy+=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*paper*size;
        gl_Position=projectionMatrix*eye;
        alpha=smoothstep(0.,.11,u)*(.84+.16*sin(8.*departure+id));
        // Leave the lower-left title card readable until it dissolves.
        vec2 screen=eye.xy/(-eye.z)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        alpha*=1.-.94*(1.-smoothstep(.43,.52,departure))*
          (1.-smoothstep(-.5,-.35,screen.x))*(1.-smoothstep(-.43,-.28,screen.y));
        tint=hash(id+29.);
      }`,
    fragmentShader:`
      varying vec2 paper;
      varying float alpha,tint;
      void main(){
        vec2 q=abs(paper);
        float edge=max(q.x-.50,q.y-.255);
        float stamp=1.-smoothstep(-.035,.035,edge);
        stamp*=smoothstep(.049,.071,length(vec2(paper.x-.21,q.y-.25)));
        stamp*=.5+.5*smoothstep(.012,.033,abs(paper.x-.21));
        float halo=exp(-2.05*dot(paper,paper));
        vec3 amber=vec3(1.,.14+.14*tint,.014);
        vec3 core=mix(vec3(1.,.26,.015),vec3(1.,.66,.22),tint);
        gl_FragColor=vec4(core*stamp+amber*.51*halo,alpha);
      }`,
  }),passengers)
  tickets.geometry.addEventListener('dispose',()=>tickets.dispose())
  tickets.frustumCulled=false
  tickets.renderOrder=4
  scene.add(tickets)
  function update(t,stage=0,progress=0,rescueRoute) {
    clock.value=t
    rescue.update(rescueRoute)
    departure.value=progress
    tickets.visible=stage===3
    resonance.value=stage===3 ? progress : stage===2 ? .55+.45*Math.sin(t*2.8) : .16*progress
    const wave=(t*.55)%1
    echo.visible=stage>=2
    echo.position.set(0,20.6-16*wave,end)
    echo.scale.setScalar(1+wave*1.62)
    chime.opacity=(1-wave)*.88
    for (const {body,y,z} of medusae) {
      body.position.y=y+2.8*Math.sin(t*.55+z)
      body.position.z=z+8*Math.cos(t*.21+y)
    }
  }
  update(0)
  return {solids,update}
}
