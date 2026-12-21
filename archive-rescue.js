import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ARCHIVE_RESCUE } from './archive-route.js'

// The rolling stock uses the station's bronze, porcelain and marine enamel.
// Join static parts to the same world batches. Only moving light, glass and
// painted lettering need their own materials.
export function buildRescueCar(scene, { solids, details, glow, group, shape, box, cyl, batch, clock }) {
  const [x, aisle, z]=ARCHIVE_RESCUE.inside[1]
  const car=group(solids,x,0,z), trim=group(details,x,0,z), bulbs=group(glow,x,0,z)
  const half=16.5
  const ink=0x0a1728, navy=0x17354c, steel=0x386076, silver=0x89afbb
  const ivory=0xe6dcbf, orange=0xe8502b, gold=0xffb637
  const ice=0x64fff6, lamp=0xffeca7
  const floor=aisle-8, roof=aisle+8
  const octagon=(w,low,high,b)=>[
    [-w+b,low],[w-b,low],[w,low+b],[w,high-b],[w-b,high],[-w+b,high],[-w,high-b],[-w,low+b],
  ]
  function press(parent,c,points,center,length,r=.06,opening=null) {
    const path=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)))
    if (opening) path.holes.push(new T.Path(opening.map(([a,b])=>new T.Vector2(a,b))))
    const geo=new T.ExtrudeGeometry(path,{depth:length-2*r,bevelThickness:r,bevelSize:r,bevelSegments:1})
    return shape(parent,geo,c,0,0,center-length/2+r)
  }
  // A sealed, hollow pressure shell with open end doors. All projecting
  // door jambs and the low service benches belong to the static BVH.
  press(car,navy,octagon(10.42,1.89,floor-.05,.82),0,31.8,.05)
  press(car,ivory,octagon(10.09,roof+.05,21.58,.72),0,31.8,.05)
  for(const q of [-10,10])box(car,steel,0,1.65,q,13.1,1.22,6.44)
  box(car,ink,0,1.54,0,8.1,.85,32.9)
  for (const s of [-1,1]) {
    box(car,ivory,s*9.93,6,0,1.22,4.18,31.5)
    box(car,orange,s*9.93,18.3,0,1.22,3.62,31.5)
    box(trim,navy,s*9.91,8.15,0,1.41,.47,31.5)
    box(trim,navy,s*9.91,16.42,0,1.41,.58,31.5)
    box(trim,orange,s*10.58,5.57,0,.14,1.57,31.5)
    box(trim,gold,s*10.6,6.65,0,.15,.24,31.5)
    box(trim,navy,s*10.54,18.3,0,.17,.86,31.5)
    box(trim,steel,s*10.4,3.45,0,.34,.47,31.5)
    box(trim,silver,s*10.47,19.77,0,.37,.24,31.5)
    box(trim,steel,s*9.24,17.3,0,.29,1.25,31.48)
    // A pair of closed side doors distinguishes the service bay. Small
    // high windows look through the same laminated pane as the seat bays.
    box(trim,ink,s*10.67,6.9,0,.08,6.2,6.08)
    box(trim,ink,s*10.67,16.99,0,.08,2.36,6.08)
    box(car,navy,s*9.93,12.14,0,1.53,8.9,.51)
    for(const dir of [-1,1]){
      const q=dir*1.56
      box(trim,ivory,s*10.74,7.02,q,.16,6.15,2.78)
      box(trim,ivory,s*10.74,16.81,q,.16,2.5,2.78)
      box(trim,orange,s*10.86,5.52,q,.1,1.47,2.78)
      box(trim,navy,s*10.83,12.64,dir*2.88,.21,13.5,.36)
      box(trim,ink,s*10.85,8.65,dir*.54,.21,1.66,.34)
      box(trim,gold,s*10.97,8.65,dir*.54,.14,1.24,.17)
      box(trim,steel,s*10.76,12.64,dir*.27,.16,5.42,.26)
      for(const k of [-1,0,1])box(trim,steel,s*10.66,18.36,dir*(12.38+k*.58),.11,.79,.29)
      box(bulbs,lamp,s*10.65,18.31,dir*5.85,.14,.21,2.95)
      box(trim,ink,s*10.68,5.46,dir*9.35,.17,1.17,3.91)
      for(let k=-2;k<=2;k++)box(trim,gold,s*10.8,5.46,dir*(9.35+k*.74),.11,1.04,.33).rotation.x=-dir*.49
    }
    // The rack joins roof and wall with a diagonal underside.
    box(car,navy,s*8.85,19.34,0,1.8,1.6,31.6).rotation.z=s*Math.PI/4
    box(trim,ivory,s*8.03,18.8,0,1.07,.3,31.6).rotation.z=s*Math.PI/4
    box(bulbs,lamp,s*7.7,18.95,0,.19,.21,31.6)
    for(let j=-2;j<=2;j++) {
      const q=j*6.2
      // Four narrow strips frame an actual glass pane.
      for(const h of [8.52,16.05])box(trim,silver,s*9.9,h,q,1.39,.19,5.57)
      for(const dir of [-1,1]){
        box(trim,silver,s*9.91,12.29,q+dir*2.7,1.39,7.52,.14)
        box(trim,steel,s*9.84,12.28,q+dir*2.95,1.53,8.3,.37)
      }
      if(j!==0)box(trim,gold,s*9.15,9.22,q,.27,.24,5.86)
      box(trim,navy,s*9.07,17.37,q,.34,.79,5.59)
      box(bulbs,j===0?lamp:ice,s*8.86,17.34,q-1.92,.13,.26,.9)
      if(j===0) {
        // Clear landing between the seat banks for the sliding side doors.
        box(trim,ink,s*8.26,4.08,0,2.09,.13,5.86)
        for(let k=-3;k<=3;k++)box(trim,gold,s*8.26,4.16,k*.76,1.42,.08,.36).rotation.y=-.39*s
        for(const dir of [-1,1]){
          box(trim,orange,s*9.23,7.09,dir*1.49,.26,5.84,2.74)
          box(trim,steel,s*9.31,12.57,dir*.24,.38,5.19,.32)
          box(trim,gold,s*9.09,8.91,dir*.52,.22,1.42,.2)
        }
      } else {
        box(car,navy,s*8.39,5.16,q,1.94,2.32,5.45)
        box(trim,steel,s*8.35,6.3,q,1.98,.38,5.56)
        for (let k=-1;k<=1;k++){
          const canvas=j===1?orange:0x1b858e
          box(trim,canvas,s*8.30,6.5,q+k*1.83,1.99,.36,1.68)
          box(trim,canvas,s*9,7.26,q+k*1.83,.45,1.33,1.68).rotation.z=-s*.2
        }
        box(bulbs,lamp,s*7.39,4.67,q,.09,.15,4.5)
      }
      box(trim,steel,s*8.91,21.56,q,1.52,.34,5.73)
      for(let k=-2;k<=2;k++)box(trim,ink,s*8.91,21.75,q+k*.89,1.22,.11,.36)
    }
    for(let j=-2;j<=3;j++) {
      const q=(j-.5)*6.2
      box(car,navy,s*9.95,12.31,q,1.25,8.65,.78)
      box(trim,orange,s*10.61,12.31,q,.15,8.65,.27)
      cyl(car,gold,s*8.32,11.73,q,.14,14.96)
      for(const h of [5.5,17.44])cyl(trim,navy,s*8.32,h,q,.215,.72)
    }
    // Suspended grab loops. Nest them above the pilot's wing clearance.
    cyl(trim,steel,s*6.95,19.04,0,.13,31.4).rotation.x=Math.PI/2
    for(let j=-3;j<=3;j++){
      const q=j*4.12
      cyl(trim,ink,s*6.95,18.43,q,.11,1.3)
      shape(trim,new T.TorusGeometry(.43,.11,6,14),gold,s*6.95,17.51,q)
    }
    for (const q of [-10,10]) {
      for (const dir of [-1,1]){
        cyl(trim,ink,3*s,1.91,q+dir*1.7,.93,1.64,.93,16).rotation.z=Math.PI/2
        cyl(trim,silver,6.63*s,1.88,q+dir*1.7,.67,.51,.67,16).rotation.z=Math.PI/2
      }
      box(trim,ink,s*7.42,2.25,q,1.44,1.17,6.5)
      box(trim,orange,s*8.18,2.27,q,.17,.55,5.42)
    }
  }
  // Long channels in the deck, roof hatches and ventilation grilles.
  for(let j=-2;j<=2;j++) {
    const q=j*6.2
    box(trim,steel,0,floor+.035,q,14.65,.07,6.06)
    box(trim,navy,0,floor+.078,q,9.45,.045,5.89)
    box(trim,silver,0,21.64,q,15.84,.08,5.95)
    box(trim,steel,0,21.71,q,12.86,.08,5.65)
    box(trim,steel,0,roof-.08,q,12.86,.19,5.91)
    box(trim,navy,0,roof-.25,q,5.82,.32,4.87)
    box(bulbs,lamp,0,roof-.44,q,4.21,.09,3.42)
    for(const s of [-1,1]) {
      box(trim,ink,s*5.39,roof-.24,q,.77,.24,5.8)
      box(bulbs,ice,s*5.39,roof-.37,q,.21,.07,5.04)
      box(trim,ink,s*5.49,floor+.11,q,.72,.18,5.84)
      box(trim,ink,s*5.49,21.78,q,.72,.15,5.59)
    }
  }

  // Open rescue hatch at both ends with a continuous luminous gasket.
  const lamps=group(scene,x,0,z)
  const front=octagon(10.82,1.8,21.72,2.35)
  const throat=octagon(8.07,4.13,19.52,1.74)
  for(const s of [-1,1]){
    const q=s*(half-.51)
    press(car,orange,front,q,1.02,.085,throat)
    press(trim,ivory,octagon(10.56,2.15,21.45,2.21),q+s*.56,.16,.04,octagon(8.98,3.06,20.2,2.08))
    press(trim,ink,octagon(9.06,2.95,20.27,2.13),q+s*.65,.16,.04,throat)
    press(lamps,ice,octagon(8.54,3.62,19.91,1.86),q+s*.76,.09,.02,octagon(8.24,3.97,19.66,1.79))
    press(lamps,ice,octagon(8.54,3.62,19.91,1.86),q-s*.6,.09,.02,octagon(8.24,3.97,19.66,1.79))
    box(trim,ink,0,20.74,q+s*.69,9.18,1.56,.41)
    if(s<0)box(car,ink,0,19.21,q-s*.66,6.77,1.16,.33)
    box(trim,steel,0,1.73,q+s*.74,3.51,1.19,.77)
    box(trim,ink,0,1.73,q+s*1.15,2.49,.86,.39)
    box(trim,silver,0,1.72,q+s*1.36,1.58,.48,.17)
    for(const side of [-1,1]){
      const X=side*9.74
      box(trim,navy,X,11.8,q+s*.61,1.11,11.99,.34)
      box(bulbs,ice,X,12.15,q+s*.83,.24,8.52,.12)
      for (const h of [5.44,17.95]){
        cyl(trim,ink,X,h,q+s*.69,.72,.39,.72,16).rotation.x=Math.PI/2
        cyl(bulbs,lamp,X,h,q+s*.94,.51,.17,.51,16).rotation.x=Math.PI/2
      }
      box(trim,ink,side*5.7,2.47,q+s*.61,3.68,.74,.38)
      for(let k=-2;k<=2;k++)box(trim,gold,side*(5.7+k*.67),2.47,q+s*.83,.3,.72,.09).rotation.z=-side*.48
      box(lamps,gold,side*6.92,20.84,q+s*.82,2.69,.27,.19)
    }
  }
  // The interior uses cool light and the exposed roof uses amber. Progress
  // toward -Z drives both rows in the same direction, even on the far rail.
  const arrowPath=new T.Shape([[-3.06,-.52],[0,1.23],[3.06,-.52],[3.06,-1.07],[0,.68],[-3.06,-1.07]]
    .map(([a,b])=>new T.Vector2(a,b)))
  for(const level of [floor+.26,21.91]) {
    const c=level<roof?ice:gold
    for(let j=-2;j<=2;j++){
      const q=j*6.2
      shape(lamps,new T.ShapeGeometry(arrowPath),c,0,level,q).rotation.x=-Math.PI/2
      for (const s of [-1,1]){
        box(lamps,c,s*5.49,level,q,.37,.09,5.67)
        if (c===ice&&j!==0)box(lamps,c,s*9.05,8.05,q,.15,.21,5.37)
      }
    }
  }
  const routeLight={value:new T.Vector2(.18,.18)}
  batch(lamps,new T.ShaderMaterial({
    uniforms:{clock,routeLight},
    vertexColors:true,
    vertexShader:`varying vec3 C,P;void main(){
      P=position; C=color;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
      varying vec3 C,P;
      uniform float clock;
      uniform vec2 routeLight;
      void main(){
        float power=C.r>.6?routeLight.y:routeLight.x;
        float wave=pow(.5+.5*cos(P.z*.4+clock*4.65),3.);
        float d=length(cameraPosition-P);
        vec3 c=C*(.17+power*.69+step(.5,power)*wave*1.31);
        c=mix(c,vec3(.012,.152,.21),.86*(1.-exp(-d*d*.000022)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))

  // Solid laminated panes. Draw each a single time so the side windows
  // do not acquire artificially dark intersections at oblique angles.
  const windows=group(scene,x,0,z)
  for(const s of [-1,1]){
    shape(windows,new T.PlaneGeometry(30.9,8.6),ice,s*9.92,12.32,0).rotation.y=s*Math.PI/2
  }
  batch(windows,new T.ShaderMaterial({
    transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    vertexShader:`varying vec3 P;void main(){
      P=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
      varying vec3 P;
      void main(){
        vec3 dir=normalize(cameraPosition-P);
        float reflection=.5+.5*cos(P.z*.97+P.y*.56+dir.z*.82);
        float rim=pow(1.-abs(dir.x),2.);
        float strip=step(.966,reflection)*.16;
        gl_FragColor=vec4(vec3(.055,.42,.56)+vec3(.55,.76,.74)*strip,.29+rim*.39+strip);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  // batch() bakes each group's world transform. Detach its finished mesh
  // before handing it back to the parent collision tree.
  const glass=windows.children[0]
  windows.removeFromParent()
  scene.add(lamps.children[0])
  lamps.removeFromParent()
  if (typeof document!=='undefined') {
    const canvas=document.createElement('canvas')
    canvas.width=1024; canvas.height=512
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#081e31';ctx.fillRect(0,0,1024,512)
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle='#ffd47b';ctx.font='900 160px sans-serif'
    ctx.fillText('07　抢修车',512,135)
    ctx.fillStyle='#7dfef3';ctx.fillText('↑　出 口　↑',512,390)
    const planes=[]
    for(const s of [-1,1])for(const inside of [false,true]){
      if (s>0&&inside) continue
      const geo=new T.PlaneGeometry(inside?6.68:9.08,inside?1.11:1.51)
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setY(i,(inside?0:.5)+uv.getY(i)*.5)
      const dir=s*(inside?-1:1)
      geo.rotateY(dir<0?Math.PI:0).translate(x,inside?19.21:20.74,z+s*(half-.51)+(inside?.85:.91)*dir)
      planes.push(geo)
    }
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    scene.add(new T.Mesh(mergeGeometries(planes),new T.MeshBasicMaterial({map})))
  }
  return {
    glass,
    update(route){
      const idle=route!=='both'&&route!=='inside'&&route!=='outside'
      routeLight.value.set(idle?.18:route==='outside'?0:1,idle?.18:route==='inside'?0:1)
    },
  }
}
