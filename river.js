import * as T from 'three'

// Rasterise static triangle intersections with the mean water plane (y=0)
// and propagate signed-distance foam contours across the full 1240m x 1440m basin.
export function shoreline(scene, materials) {
  const width = 1024, height = 1024, pixels = new Uint8Array(width * height).fill(255)
  const minX = -1160, spanX = 2440, minZ = -1580, spanZ = 2540
  function segment(ax, az, bx, bz) {
    if (Math.min(ax, bx) > minX + spanX || Math.max(ax, bx) < minX || Math.min(az, bz) > minZ + spanZ || Math.max(az, bz) < minZ) return
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * 2))
    for (let j = 0; j <= n; j++) {
      const x = Math.floor((ax + (bx - ax) * j / n - minX) / spanX * width)
      const z = Math.floor((az + (bz - az) * j / n - minZ) / spanZ * height)
      if (x >= 0 && x < width && z >= 0 && z < height) pixels[x + z * width] = 0
    }
  }
  scene.updateMatrixWorld()
  const v = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  scene.traverse(o => {
    if (!materials.includes(o.material)) return
    const g = o.geometry, a = g.attributes.position
    for (let i = 0; i < (g.index?.count ?? a.count); i += 3) {
      for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(a, g.index ? g.index.getX(i + j) : i + j).applyMatrix4(o.matrixWorld)
      if ((v[0].y > 0) === (v[1].y > 0) && (v[1].y > 0) === (v[2].y > 0)) continue
      let x, z
      for (let j = 0; j < 3; j++) {
        const p = v[j], q = v[(j + 1) % 3]
        if ((p.y > 0) === (q.y > 0)) continue
        const u = p.y / (p.y - q.y), X = p.x + (q.x - p.x) * u, Z = p.z + (q.z - p.z) * u
        if (x !== undefined) segment(x, z, X, Z)
        x = X; z = Z
      }
    }
  })
  for (const s of [1, -1]) {
    const row = s * width
    for (let z = s === 1 ? 1 : height - 2; z > 0 && z < height - 1; z += s) {
      for (let x = s === 1 ? 1 : width - 2; x > 0 && x < width - 1; x += s) {
        const i = z * width + x
        pixels[i] = Math.min(pixels[i], pixels[i - row] + 18, pixels[i - s] + 18, pixels[i - row - s] + 25, pixels[i - row + s] + 25)
      }
    }
  }
  const distance = new T.DataTexture(pixels, width, height, T.RedFormat)
  distance.wrapS = distance.wrapT = T.ClampToEdgeWrapping
  distance.magFilter = distance.minFilter = T.LinearFilter
  distance.needsUpdate = true
  return distance
}

// Optimized radially-warped water mesh (21.6k tris vs 80k tris -> 3.7x fewer vertices, same near detail!)
export function grid() {
  const geometry = new T.PlaneGeometry(160, 160, 104, 104).rotateX(-Math.PI / 2)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    for (const k of [0, 2]) {
      const a = p.getComponent(i, k)
      p.setComponent(i, k, a + Math.sign(a) * Math.pow(Math.max(0, Math.abs(a) - 56), 3) * 0.155)
    }
  }
  return geometry
}

export const displacement = `
 vec2 q=P.xz;
 float u=dot(q,vec2(.38,1.27))+t*2.08;
 float v=dot(q,vec2(-.76,2.22))+t*2.76;
 float w=dot(q,vec2(1.37,.58))-t*1.8;
 float swell=.065*sin(u)+.026*sin(v)+.038*sin(w);
 P.y+=swell*(1.-smoothstep(42.,92.,distance(cameraPosition.xz,q)));
`

export const waterColor = `
vec2 p=P.xz;
float downwash=0.;
if(d<38.)for(int i=0;i<10;i++){
  vec4 impulse=trail[i];
  float radius=.38+impulse.z*3.8;
  vec2 delta=p-impulse.xy;
  float radial=length(delta);
  float w=impulse.w*max(0.,1.-impulse.z*1.45);
  downwash=max(downwash,w*(1.-smoothstep(.0,.85,abs(radial-radius))));
}
float shore=texture2D(bankTex,(p+vec2(1160.,1580.))/vec2(2440.,2540.)).r*14.5;
float shoreMix=1.-smoothstep(.03,3.5,shore);
float turbulence=f2(p*.48+vec2(.14,-.31)*t);
vec2 q=vec2(p.x+.17*p.y,p.y*1.92)+vec2(.18,-.85)*t;
float a=f2(q*.66+2.4*turbulence);
float b=f2(q*vec2(1.13,2.15)+a*2.9+vec2(-.4,1.18)*t);
float detail=1.-smoothstep(.09,.68,length(fwidth(p)));
float fine=detail>.02?f2(p*vec2(2.45,8.2)-vec2(.48,2.4)*t+vec2(b*3.2,a*2.1)):.5;
float ridge=mix(b,.64*b+.36*fine,detail);
vec2 slope=vec2(.024,.078)*cos(dot(p,vec2(.38,1.27))+t*2.08)
 +vec2(-.018,.054)*cos(dot(p,vec2(-.76,2.22))+t*2.76)
 +vec2(.050,.022)*cos(dot(p,vec2(1.37,.58))-t*1.8);
slope+=vec2(a-.5,ridge-.5)*vec2(.38,.50)*(1.+downwash*1.1);
vec3 wave=normalize(vec3(-slope.x,1.,-slope.y));
float grazing=pow(1.-clamp(-dot(v,wave),0.,1.),3.0);
vec4 clip=projectionMatrix*viewMatrix*vec4(P.x,0.,P.z,1.);
vec2 st=clip.xy/clip.w*.5+.5;
vec2 offset=(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xz*vec2(.12,-.44);
vec2 m=clamp(vec2(st.x,1.-st.y)+offset,.004,.996);
// Single hardware-bilinear reflection lookup + dynamic weather sky reflection at high altitude!
vec3 planarRefl=texture2D(mirrorTex,m).rgb;
vec3 skyRefl=mix(uSkyLow,uSkyTop,smoothstep(0.,.55,reflect(v,wave).y));
vec3 refl=mix(planarRefl,skyRefl,clamp(reflFade,0.,1.));
// Biome-adaptive anime water absorption: Emerald Canyon -> Cobalt Archipelago -> Glacial Trench!
float bioOcean=smoothstep(380.,740.,p.x);
float bioIce=smoothstep(-680.,-980.,p.y);
vec3 deepBase=mix(vec3(.012,.32,.40),vec3(.014,.20,.46),bioOcean);
vec3 shallowBase=mix(vec3(.022,.69,.70),vec3(.04,.58,.86),bioOcean);
deepBase=mix(deepBase,vec3(.04,.24,.38),bioIce*.75);
shallowBase=mix(shallowBase,vec3(.24,.66,.80),bioIce*.72);
vec3 depthDay=mix(deepBase,shallowBase,smoothstep(.12,.84,a*.66+turbulence*.34));
vec3 depthNight=mix(vec3(.015,.07,.16),vec3(.03,.19,.32),smoothstep(.12,.84,a*.66+turbulence*.34));
vec3 depth=mix(depthDay,depthNight,uNight);
depth+=vec3(.015,.14,.15)*smoothstep(14.,68.,d)*(1.-.65*uNight);
float caustic=smoothstep(.52,.84,sin(p.x*1.65+a*5.2+t*2.1)*cos(p.y*1.65-b*4.8-t*1.8)*.5+.5);
depth=mix(depth,mix(vec3(.18,.84,.78),vec3(.08,.36,.48),uNight)+vec3(.20,.26,.18)*caustic*(1.-.5*uNight),.62*shoreMix);
// Translucent jade/turquoise subsurface scattering when wave crests catch backlighting!
float sssSun=pow(max(0.,dot(v,L)),3.2)*smoothstep(.38,.86,ridge)*(1.-.65*uNight);
depth+=mix(vec3(.04,.58,.54),vec3(.06,.50,.72),bioOcean)*sssSun*.58*(1.-.5*shadow);
c=mix(depth,refl*mix(vec3(.74,.96,1.0),vec3(.52,.70,.94),uNight),.24+.56*grazing);
c*=1.-.36*shadow;
float bands=smoothstep(.57,.61,ridge)-smoothstep(.62,.72,ridge);
if(detail>.02){
 float streak=f2(vec2(p.x*.63,p.y*5.1-t*1.8)+a*2.+turbulence*1.6);
 c+=vec3(.19,.26,.28)*(smoothstep(.57,.61,streak)-smoothstep(.617,.673,streak))*smoothstep(.43,.67,a)*(.32+.68*detail);
 c-=vec3(.022,.10,.105)*smoothstep(.59,.68,1.-streak)*detail;
}
c+=vec3(.05,.10,.11)*bands;
c+=vec3(.07,.09,.11)*(fine-.5)*detail;
// Golden-hour sun glitter sparkle path + anime diamond wave glints + storm raindrop ripples!
float spec=pow(max(0.,dot(reflect(v,wave),L)),76.);
float silkSpec=pow(max(0.,dot(reflect(v,wave),L)),18.)*.24;
float silver=pow(max(0.,dot(normalize(vec3(.28,.32,-1.)),reflect(v,wave))),15.);
float shine=ridge+.15*(a-.46)+.04*detail*(fine-.5);
float span=clamp(.45*fwidth(shine),.031,.091);
float highlight=smoothstep(.691-span,.691+span,shine)*(.72+.28*detail);
float sparkle=smoothstep(.915,.995,sin(p.x*5.2+t*4.4+a*12.)*cos(p.y*5.2-t*3.8+b*11.))*pow(max(0.,dot(reflect(v,wave),L)),12.);
c+=mix(vec3(.98,.88,.76),vec3(.64,.80,1.),uNight)*highlight*(.62+silver*.58)*(1.-.62*shadow);
c+=uSunCol*(spec*2.8+silkSpec+sparkle*2.1+.28*silver)*(1.-shadow);
if(uRain>.08&&d<65.){
 vec2 rg=fract(p*.62)-.5;
 float rSeed=hash(floor(p*.62));
 float rPhase=fract(t*2.1+rSeed*7.3);
 float rRing=smoothstep(.06,.0,abs(length(rg)-rPhase*.42))*(1.-rPhase);
 c+=vec3(.42,.66,.92)*rRing*uRain*(1.-smoothstep(28.,65.,d))*.55;
}
// Broken white ribbons along shorelines & ALL waterfalls (skip foam ALU on open deep water!)
float fallZ=min(abs(p.y+66.),min(abs(p.y+199.),abs(p.y+356.)));
float wf=length(vec2(p.x+(p.y>-130.?17.8:15.1),max(fallZ-5.2,0.)));
wf=min(wf,length(p-vec2(-159.,118.)));
wf=min(wf,length(p-vec2(-159.,152.)));
wf=min(wf,length(p-vec2(376.,-145.)));
wf=min(wf,length(p-vec2(-350.,-168.)));
wf=min(wf,length(p-vec2(-34.,-634.)));
wf=min(wf,length(p-vec2(34.,-634.)));
if(shoreMix>.01||wf<12.||downwash>.01){
 float broke=f2(p*2.3+vec2(.22,-.5)*t+1.4*a);
 float front=shore+.46*(turbulence-.5)+.28*(broke-.5);
 float swellW=sin(front*7.7-t*2.6+1.2*b);
 float crest=smoothstep(.72,.96,swellW)*smoothstep(.35,.61,broke)*(1.-smoothstep(.25,1.8,shore));
 float froth=1.-smoothstep(.035,.28,front+.12*(fine-.5));
 float lace=(1.-smoothstep(.018,.065,abs(broke-.505)))*smoothstep(.41,.62,b);
 float spray=1.-smoothstep(.9,10.2,wf+turbulence*1.8);
 float ring=smoothstep(.82,.99,sin(wf*2.8-t*3.6+broke*4.8));
 float white=max(max(crest,froth),lace*shoreMix);
 white=max(white,downwash*(.40+1.45*lace+smoothstep(.48,.62,broke)));
 white=max(white,spray*(.52+lace+ring*.65+smoothstep(.48,.76,b)));
 c=mix(c,vec3(.86,1.,.985),clamp(white,0.,1.)*(1.-.18*shadow));
}
`

// Each downwash sample stays at its world position while the mech banks away.
const pulses = Array.from({ length: 10 }, () => new T.Vector4(0, 0, 10, 0))
let next = 0, last = 0
export const trail = { value: pulses }
export function advanceWake(hero, speed, dt) {
  for (const p of pulses) p.z += dt
  last += dt
  if (last < 0.055) return
  last = 0
  const foot = new T.Vector3(0, -1.14, 0)
  hero.localToWorld(foot)
  const intensity = T.MathUtils.clamp(1.18 - foot.y * 0.19, 0, 1) * T.MathUtils.clamp(speed / 18, 0, 1)
  if (intensity < 0.02) return
  pulses[next].set(foot.x, foot.z, 0, intensity)
  next = (next + 1) % pulses.length
}
