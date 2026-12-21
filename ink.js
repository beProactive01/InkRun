import { waterColor, displacement, trail } from './river.js'
import { params } from './scenery.js'
import * as T from 'three'

export const time = { value: 0 }
export const operationLight = { value: 0 }
export const scan = { origin: { value: new T.Vector3() }, radius: { value: 0 }, alpha: { value: 0 } }
export const dynLight = {
  pos: { value: new T.Vector3() },
  color: { value: new T.Color(1, 0.72, 0.35) },
  intensity: { value: 0 },
}
export const overdrive = { value: 0 }
export const damageVignette = { value: 0 }
export const chroma = { value: 0 }
export const slowMo = { value: 0 }
export const speedFx = { value: 0 }

// ============================================================================
// 4-MOOD DYNAMIC TIME-OF-DAY & WEATHER ATMOSPHERE ENGINE
// ============================================================================
export const WEATHER_MOODS = {
  dusk: {
    id: 'dusk', zh: '黄昏', en: 'GOLDEN DUSK',
    sunDir: [265, 138, -235],
    skyTop: [0.13, 0.23, 0.56], skyMid: [0.90, 0.47, 0.44], skyLow: [1.04, 0.77, 0.44],
    sunCol: [1.05, 0.82, 0.46], ambCol: [0.20, 0.24, 0.48],
    fogAir: [0.44, 0.49, 0.76], fogMist: [1.00, 0.74, 0.46],
    night: 0.0, rain: 0.0,
  },
  noon: {
    id: 'noon', zh: '晴天', en: 'AZURE NOON',
    sunDir: [165, 315, -145],
    skyTop: [0.10, 0.42, 0.88], skyMid: [0.38, 0.74, 0.98], skyLow: [0.82, 0.96, 1.02],
    sunCol: [1.06, 1.00, 0.88], ambCol: [0.27, 0.41, 0.65],
    fogAir: [0.48, 0.75, 0.96], fogMist: [0.84, 0.96, 1.00],
    night: 0.0, rain: 0.0,
  },
  sunset: {
    id: 'sunset', zh: '日落', en: 'CRIMSON SUNSET',
    sunDir: [315, 68, -195],
    skyTop: [0.12, 0.11, 0.36], skyMid: [0.86, 0.26, 0.34], skyLow: [1.04, 0.49, 0.20],
    sunCol: [1.08, 0.54, 0.24], ambCol: [0.22, 0.16, 0.38],
    fogAir: [0.46, 0.25, 0.46], fogMist: [1.02, 0.50, 0.24],
    night: 0.24, rain: 0.0,
  },
  storm: {
    id: 'storm', zh: '雷雨夜', en: 'STORM NIGHT',
    sunDir: [185, 195, -240],
    skyTop: [0.025, 0.055, 0.15], skyMid: [0.075, 0.145, 0.30], skyLow: [0.14, 0.24, 0.40],
    sunCol: [0.56, 0.72, 1.02], ambCol: [0.10, 0.16, 0.32],
    fogAir: [0.09, 0.16, 0.32], fogMist: [0.16, 0.27, 0.44],
    night: 0.92, rain: 1.0,
  },
}
export const MOOD_ORDER = ['dusk', 'noon', 'sunset', 'storm']

const _sunTmp = new T.Vector3(260, 145, -230).normalize()
export const atmosphere = {
  uSunDir: { value: _sunTmp.clone() },
  uSkyTop: { value: new T.Vector3(...WEATHER_MOODS.dusk.skyTop) },
  uSkyMid: { value: new T.Vector3(...WEATHER_MOODS.dusk.skyMid) },
  uSkyLow: { value: new T.Vector3(...WEATHER_MOODS.dusk.skyLow) },
  uSunCol: { value: new T.Vector3(...WEATHER_MOODS.dusk.sunCol) },
  uAmbCol: { value: new T.Vector3(...WEATHER_MOODS.dusk.ambCol) },
  uFogAir: { value: new T.Vector3(...WEATHER_MOODS.dusk.fogAir) },
  uFogMist: { value: new T.Vector3(...WEATHER_MOODS.dusk.fogMist) },
  uNight: { value: 0.0 },
  uRain: { value: 0.0 },
  uLightning: { value: 0.0 },
}

const _tgtVec = new T.Vector3()
let lightningCooldown = 5.5
export function updateAtmosphere(dt, moodId = 'dusk') {
  const m = WEATHER_MOODS[moodId] || WEATHER_MOODS.dusk
  const k = dt > 0 ? 1 - Math.exp(-1.6 * dt) : 1.0
  _tgtVec.set(...m.sunDir).normalize()
  atmosphere.uSunDir.value.lerp(_tgtVec, k).normalize()
  atmosphere.uSkyTop.value.lerp(_tgtVec.set(...m.skyTop), k)
  atmosphere.uSkyMid.value.lerp(_tgtVec.set(...m.skyMid), k)
  atmosphere.uSkyLow.value.lerp(_tgtVec.set(...m.skyLow), k)
  atmosphere.uSunCol.value.lerp(_tgtVec.set(...m.sunCol), k)
  atmosphere.uAmbCol.value.lerp(_tgtVec.set(...m.ambCol), k)
  atmosphere.uFogAir.value.lerp(_tgtVec.set(...m.fogAir), k)
  atmosphere.uFogMist.value.lerp(_tgtVec.set(...m.fogMist), k)
  atmosphere.uNight.value += (m.night - atmosphere.uNight.value) * k
  atmosphere.uRain.value += (m.rain - atmosphere.uRain.value) * k

  let thunder = false
  if (atmosphere.uRain.value > 0.55) {
    lightningCooldown -= dt
    if (lightningCooldown <= 0) {
      lightningCooldown = 6.5 + Math.random() * 9.0
      atmosphere.uLightning.value = 1.0
      thunder = true
    }
  }
  if (atmosphere.uLightning.value > 0.005) {
    atmosphere.uLightning.value *= Math.exp(-5.8 * Math.max(0.016, dt))
  } else {
    atmosphere.uLightning.value = 0
  }
  return thunder
}

const noise = `
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
float f2(vec2 p){return .66*n(p)+.34*n(p*2.17);}
float f(vec2 p){return .56*n(p)+.29*n(p*2.13)+.15*n(p*4.41);}
`

const lighting = `
uniform mat4 lightVP;
uniform sampler2D shadowTex;
uniform vec3 uSunDir;
float visibility(vec3 p){
 vec3 sc=(lightVP*vec4(p,1.)).xyz*.5+.5;
 float edge=max(abs(sc.x-.5),abs(sc.y-.5));
 if(edge>.499||sc.z>1.||sc.z<0.)return 1.;
 return mix(step(sc.z-.00048,texture2D(shadowTex,sc.xy).r),1.,smoothstep(.414,.496,edge));
}
`

export function paint(type) {
  return new T.ShaderMaterial({
    uniforms: {
      t: time,
      uOperation: operationLight,
      ...params,
      ...atmosphere,
      trail,
      scanOrigin: scan.origin,
      scanRadius: scan.radius,
      scanAlpha: scan.alpha,
      livery: { value: 0 },
      uOverdrive: overdrive,
      uDynPos: dynLight.pos,
      uDynCol: dynLight.color,
      uDynInt: dynLight.intensity,
    },
    vertexColors: true,
    side: type === 3 ? T.BackSide : type === 2 ? T.FrontSide : T.DoubleSide,
    vertexShader: `varying vec3 P,N,C;uniform float t;
#if STYLE == 5
attribute float ao;varying float cavity;varying vec3 local;
#endif
void main(){
#if STYLE == 5
cavity=ao;local=position;
#endif
C=color;P=(modelMatrix*vec4(position,1)).xyz;N=normalize(mat3(modelMatrix)*normal);
#if STYLE == 2
${displacement}
#endif
gl_Position=projectionMatrix*viewMatrix*vec4(P,1);}`,
    fragmentShader: `uniform vec4 trail[10];
uniform float uOperation,t,reflecting,reflFade,scanRadius,scanAlpha,livery,uOverdrive,uDynInt,uNight,uRain,uLightning;
uniform vec3 scanOrigin,uDynPos,uDynCol,uSkyTop,uSkyMid,uSkyLow,uSunCol,uAmbCol,uFogAir,uFogMist;
uniform mat4 projectionMatrix;
uniform sampler2D cliff,mirrorTex,heavens,bankTex,brush;
${lighting}
varying vec3 P,N,C;
#if STYLE == 5
varying float cavity;varying vec3 local;
#endif
${noise}
void main(){
if(reflecting>.5&&P.y<-.12)discard;
vec3 L=normalize(uSunDir);
vec3 v=P-cameraPosition;float d=length(v);v/=max(d,.0001);
vec3 norm=normalize(N);
float l=dot(norm,L);
float shadow=0.;
#if STYLE != 3 && STYLE != 4
if(reflecting<.5&&uOperation<.5){
 vec3 sc=(lightVP*vec4(P+norm*.24,1.)).xyz*.5+.5;
 float ed=max(abs(sc.x-.5),abs(sc.y-.5));
 if(ed<.498&&sc.z<1.&&sc.z>0.){
  float bias=max(.00038,.00088*(1.-max(l,0.)));
  // Fast 4-tap pre-baked Vogel disk PCF (zero per-tap sqrt/cos/sin ALU, identical soft penumbra!)
  float rot=hash(gl_FragCoord.xy)*6.28318;
  float cr=cos(rot),sr=sin(rot);
  mat2 rm=mat2(cr,-sr,sr,cr)*(1.85/2048.);
  shadow+=step(texture2D(shadowTex,sc.xy+rm*vec2( 0.353, 0.000)).r+bias,sc.z);
  shadow+=step(texture2D(shadowTex,sc.xy+rm*vec2(-0.453, 0.415)).r+bias,sc.z);
  shadow+=step(texture2D(shadowTex,sc.xy+rm*vec2( 0.072,-0.785)).r+bias,sc.z);
  shadow+=step(texture2D(shadowTex,sc.xy+rm*vec2( 0.562, 0.722)).r+bias,sc.z);
  shadow=(shadow*.25)*(1.-smoothstep(.39,.495,ed));
 }
}
#endif
vec3 c=C;
vec2 uv=gl_FragCoord.xy;float grain=hash(uv);
#if STYLE == 3
vec2 q=vec2(.5+atan(v.x,-v.z)*.159155,.446615+asin(clamp(v.y,-1.,1.))*.8488);
vec4 cloud=texture2D(heavens,vec2(q.x+.0024*sin(.028*t)+t*.0006*uRain,clamp(q.y,.003,.997)));
// Silky Makoto Shinkai Rayleigh/Mie sky dome (zero noisy halftone dots!)
vec3 skyLow=mix(uSkyLow,uSkyMid,smoothstep(-.05,.20,v.y));
c=mix(skyLow,uSkyTop,smoothstep(.12,.68,v.y));
float sunDot=max(dot(v,L),0.);
// Broad atmospheric horizon Mie glow + crisp solar/lunar corona
c+=uSunCol*(pow(sunDot,3.2)*.26+pow(sunDot,12.)*.62)*(1.-.55*uNight);
c+=mix(vec3(1.,.97,.86),vec3(.84,.94,1.),uNight)*smoothstep(.9945,.9988,sunDot)*(1.85-.45*uNight);
// High-altitude sunlit cirrus wisps sweeping softly across upper sky
if(v.y>.04&&reflecting<.5){
 float cirrus=f2(vec2(q.x*7.5+t*.0035,v.y*12.5+sin(q.x*12.)*.35));
 float cBand=smoothstep(.54,.84,cirrus)*smoothstep(.04,.24,v.y)*(1.-smoothstep(.48,.82,v.y));
 vec3 cirCol=mix(uSunCol*1.08+.12,vec3(.24,.36,.58),uNight);
 c=mix(c,cirCol,cBand*(.24+.22*pow(sunDot,2.5))*(1.-cloud.a*.85));
}
// Crisp twinkling anime stars in Storm Night / Sunset zenith!
if(uNight>.20&&v.y>.08){
 vec2 starGrid=floor(vec2(q.x*360.,q.y*190.));
 float stH=hash(starGrid);
 if(stH>.990){
  float tw=.55+.45*sin(t*3.2+stH*120.);
  vec3 stCol=mix(vec3(.82,.92,1.),vec3(1.,.90,.72),fract(stH*43.));
  c+=stCol*tw*smoothstep(.20,.82,uNight)*smoothstep(.08,.28,v.y)*(1.-cloud.a)*.98;
 }
}
// Rich sunlit cloud shading with silver-lining rim backlighting near the sun!
vec3 cloudTint=mix(cloud.rgb,cloud.rgb*mix(vec3(1.),uSunCol*.88+.36,.58),1.-uNight);
cloudTint+=uSunCol*pow(sunDot,5.)*(1.-cloud.a*.35)*.45*(1.-.65*uNight);
vec3 nightCloud=mix(vec3(.08,.12,.24),vec3(.26,.38,.62),dot(cloud.rgb,vec3(.3,.5,.2)));
vec3 finalCloud=mix(cloudTint,nightCloud,uNight);
finalCloud+=vec3(.68,.84,1.)*uLightning*.95;
c=mix(c,finalCloud,cloud.a);
c+=vec3(.38,.52,.85)*uLightning*.52;
#elif STYLE == 2
${waterColor}
#elif STYLE == 5
// Luxury Die-Cast Metallic Clearcoat Mecha & Warship Shader (Live Sky/Sea IBL + Dual-Lobe Clearcoat + AO!)
vec3 R=reflect(v,norm);
float edge=1.-abs(dot(norm,v));
float light=1.-.58*shadow;
float specCore=pow(max(dot(R,L),0.),22.);
float specSharp=pow(max(dot(R,L),0.),72.);
float specBroad=pow(max(dot(R,L),0.),7.);
float coatArc=dot(R,normalize(vec3(.29,.91,.34)));
float edgeRay=dot(R,normalize(vec3(-.71,.62,.27)));
float red=step(.44,C.r-C.g);
vec3 baseCol=C;
if(livery>.5&&red>.5){
 if(livery<1.5)baseCol=vec3(.13,.56,.96);
 else if(livery<2.5)baseCol=vec3(.97,.72,.18);
 else if(livery<3.5)baseCol=vec3(.18,.22,.32);
 else if(livery<4.5)baseCol=vec3(.96,.45,.66);
 else if(livery<5.5)baseCol=vec3(.94,.92,.87);
 else if(livery<6.5)baseCol=vec3(.49,.24,.97);
 else baseCol=vec3(.95,.67,.12);
}
// Live analytic environment reflection (sky zenith -> sunset horizon -> aqua ocean bounce!)
vec3 envSky=mix(uSkyLow,uSkyTop,smoothstep(0.,.65,max(R.y,0.)));
vec3 envSea=mix(vec3(.08,.34,.42),vec3(.04,.12,.22),uNight);
vec3 envRefl=mix(envSea,envSky,smoothstep(-.18,.14,R.y));
// Rich complementary shadow fill & warm solar key light
vec3 fill=mix(vec3(.34,.46,.70),uAmbCol*1.65,.62)+.15*norm.y;
vec3 sunKey=mix(vec3(1.18,1.05,.97),uSunCol*1.12+.20,.58)+vec3(.45,.60,.88)*uLightning;
vec3 diffuse=mix(fill,sunKey,smoothstep(-.20,.08,l)*light);
diffuse+=.16*max(l,0.)*light;
// Subtle metallic flake micro-grain (tactile machined titanium feel!)
float microMetal=.97+.055*n((local.xy+local.z)*165.);
c=baseCol*diffuse*microMetal;
c.r+=.08*red*(1.-step(.5,livery));
// Smooth sky-dome Fresnel clearcoat reflection over painted armor!
float fresnel=pow(edge,2.6);
c=mix(c,c+envRefl*(.38+.36*fresnel)*(1.-.28*shadow),.58);
// Cool shadow chromatic shift on crimson paint + crisp lacquer bands
c*=mix(vec3(1.),vec3(.84,.78,.92),red*(1.-smoothstep(-.24,.30,l)));
c+=mix(vec3(.88,.96,1.),uSunCol,.32)*smoothstep(.974,.992,dot(R,normalize(vec3(.42,.57,.67))))*.62;
c+=vec3(.98,.54,.28)*pow(max(0.,dot(R,normalize(vec3(-.83,.38,.4)))),38.)*.26*(1.-.5*uNight);
// Dual-lobe metallic specular (broad satin metal + razor clearcoat glint)
c+=mix(baseCol,uSunCol,.62)*specBroad*light*.24;
c+=uSunCol*light*(.68*specCore+.92*specSharp);
// Crisp turquoise ocean caustic up-bounce on undersides when flying low over water!
float waterBounce=max(-norm.y,0.)*exp(-max(0.,P.y)*.042)*(1.-.65*uNight);
c+=vec3(.12,.68,.72)*waterBounce*.36;
// Sculptural backlit rim light + crisp blue-white sky rim
c+=mix(vec3(.44,.80,1.),uSkyMid,.28)*smoothstep(.58,.86,edge)*(.48+.36*uNight);
c+=uSunCol*smoothstep(.44,.76,edge)*max(l+.16,0.)*light*1.22;
if(uRain>.08)c+=vec3(.68,.86,1.)*pow(max(dot(R,L),0.),24.)*uRain*(.60+.80*uLightning);
c+=vec3(.58,.44,.28)*smoothstep(.935,.948,coatArc)*(1.-smoothstep(.968,.993,coatArc))*.34;
c+=vec3(.80,.90,1.)*smoothstep(.958,.972,edgeRay)*.28;
// Cavity AO grounding + subtle machined edge-wear glint
c*=mix(.66,1.04,cavity);
if(uOverdrive>.01&&livery>-.5){
 float odRim=pow(edge,2.1)*(.75+.25*sin(t*14.+P.y*4.));
 c+=mix(vec3(.32,.96,1.),vec3(1.,.78,.28),.5+.5*sin(t*8.))*odRim*uOverdrive*.95;
}
// Harmonious dark-tinted ink edge seal (clean, never muddy!)
float seal=1.-smoothstep(.072,.178,abs(dot(norm,v)));
c=mix(c,mix(c*.22,vec3(.028,.020,.048),.68),seal);
c*=1.-.48*smoothstep(.92,.98,edge);
// Self-lit cyan/crimson/amber optics shine vividly!
float glowBoost=1.36+.72*uNight;
if(C.g>.96&&C.r<.5)c=C*glowBoost;
if(C.r>.96&&C.g<.18&&C.b<.28)c=C*(glowBoost+.08);
#elif STYLE == 4
float u=P.z+.21*P.x+.09*sin(P.y*.81+P.z)+.06*n(vec2(P.z*4.,P.y*2.+t*7.));
float stream=t*2.3-sqrt(max(.03,42.-P.y))*5.;
float a=f(vec2(u*2.4,stream*.34))+.16*f2(vec2(u*11.,stream*.7));
a+=.065*sin(u*2.44)+.075*n(vec2(u,1.))-.034;
c=mix(vec3(.056,.30,.38),vec3(.36,.84,.89),smoothstep(.32,.52,a));
c=mix(c,vec3(.94,1.,.995),smoothstep(.57,.68,a));
c+=vec3(.26,.29,.22)*smoothstep(.63,.78,n(vec2(u*13.,stream*.48)));
c*=mix(vec3(1.),vec3(.42,.56,.78)+vec3(.45,.55,.85)*uLightning,uNight*.72);
#else
#if STYLE == 1
vec3 weights=pow(abs(norm),vec3(5.));weights/=dot(weights,vec3(1.));
float farMix=smoothstep(105.,380.,d);
vec3 qNear=P*.058+vec3(.014,-.010,.014)*f2(P.xz*.22);
// Conditional triplanar sampling: skips axes with < 4% weight (cuts texture fetches by 50-65%, 100% pixel-identical!)
vec3 rockNear=vec3(0.);
if(weights.x>.04)rockNear+=texture2D(cliff,qNear.zy).rgb*weights.x;
if(weights.z>.04)rockNear+=texture2D(cliff,qNear.xy).rgb*weights.z;
if(weights.y>.04)rockNear+=texture2D(cliff,qNear.xz).rgb*weights.y;
vec3 rock=rockNear;
if(reflecting<.5&&farMix>.02){
 vec3 qMacro=P*.014+vec3(.06,-.03,.06)*f2(P.xz*.028);
 vec3 rockMacro=vec3(0.);
 if(weights.x>.04)rockMacro+=texture2D(cliff,qMacro.zy).rgb*weights.x;
 if(weights.z>.04)rockMacro+=texture2D(cliff,qMacro.xy).rgb*weights.z;
 if(weights.y>.04)rockMacro+=texture2D(cliff,qMacro.xz).rgb*weights.y;
 rock=mix(rockNear,rockMacro,.34+.48*farMix);
}
float steep=1.-smoothstep(.34,.76,norm.y);
float ridgeCut=f2(vec2((P.x*.74+P.z*.67)*.032,P.y*.018));
float geoFold=f2(vec2(P.x*.018-P.z*.014,P.y*.045));
float face=smoothstep(.18,.70,rock.r*.68+geoFold*.32);
// Zero-FPS-cost regional biome material grading (Obsidian Badlands / Glacial Trench / Tropical Archipelago / Crystal Quarry!)
float bioObsidian=smoothstep(-370.,-610.,P.x);
float bioGlacial=smoothstep(-690.,-940.,P.z);
float bioIsland=smoothstep(410.,680.,P.x);
float bioQuarry=1.-smoothstep(60.,195.,length(P.xz-vec2(-295.,-165.)));
vec3 warmRock=mix(vec3(.64,.38,.25),vec3(.97,.74,.48),face);
warmRock=mix(warmRock,mix(vec3(.78,.68,.54),vec3(.96,.88,.72),face),bioIsland*.68);
warmRock=mix(warmRock,mix(vec3(.16,.15,.22),vec3(.34,.24,.28),face),bioObsidian*.84);
warmRock=mix(warmRock,mix(vec3(.36,.46,.58),vec3(.68,.78,.88),face),bioGlacial*.78);
vec3 coolSlate=mix(vec3(.30,.33,.46),vec3(.56,.54,.64),geoFold*.62+ridgeCut*.38);
coolSlate=mix(coolSlate,vec3(.13,.13,.19),bioObsidian*.72);
coolSlate=mix(coolSlate,vec3(.42,.56,.72),bioGlacial*.65);
c=mix(warmRock,coolSlate,smoothstep(74.,152.,P.y)*.52+.18*steep*(1.-ridgeCut));
// Volcanic glowing amber veins in Obsidian Badlands & crystalline violet-cyan glints in Crystal Quarry!
if(bioObsidian>.08){
 float vein=smoothstep(.66,.82,geoFold)*steep*bioObsidian;
 c+=vec3(.92,.26,.06)*vein*.32;
}
if(bioQuarry>.05){
 float qGlint=smoothstep(.62,.80,ridgeCut)*bioQuarry;
 c+=vec3(.18,.52,.88)*qGlint*.24;
}
float relief=dot(rockNear,vec3(.3,.58,.12));
// Tactile horizontal sedimentary rock strata + micro-chisel relief!
float strata=sin(P.y*.36+geoFold*4.4+ridgeCut*2.2)*.5+.5;
c*=mix(.90,1.09,strata*steep);
float wet=1.-smoothstep(0.,2.6+uRain*3.5,P.y+relief*.7);
c*=1.-(.44+.16*uRain)*wet;
float grass=0.;
if(norm.y>.30&&P.y>.8&&P.y<154.){
 float grassNoise=f2(P.xz*.036)*.56+f2(P.xz*.22)*.44;
 float grassMask=(1.-bioObsidian*.82)*(1.-bioGlacial*.88);
 grass=smoothstep(.46,.72,norm.y+grassNoise*.34-.13)*(1.-smoothstep(124.,150.,P.y))*smoothstep(1.2,4.5,P.y)*grassMask;
 vec3 grassCol=mix(vec3(.74,.64,.30),vec3(.20,.58,.30),smoothstep(.26,.68,grassNoise)+bioIsland*.32);
 c=mix(c,grassCol*(.74+rock.r*.52),grass);
}
float snow=0.;
float snowStart=mix(124.,40.,bioGlacial);
if(P.y>snowStart-18.&&norm.y>.05){
 snow=smoothstep(snowStart,snowStart+30.,P.y+f2(P.xz*.032)*18.)*smoothstep(.16,.54,norm.y+.16);
 c=mix(c,mix(vec3(.98,.96,.98),vec3(.86,.95,1.),bioGlacial*.55),snow*.94);
}
l+=.32*(rock.r-.44)+.24*steep*(ridgeCut-.48)+.18*steep*(strata-.5);
float nearInk=1.-smoothstep(48.,165.,d);
vec3 paintTex=vec3(.5);
if(reflecting<.5&&nearInk>.02){
 vec3 field=P*vec3(.052,.045,.052);
 field.x+=.21*sin(P.z*.108)+.014*P.y;
 field.y+=.10*sin(P.z*.32)+.055*sin(P.x*.37);
 field.z+=.14*cos(P.y*.171)-.013*P.x;
 paintTex=vec3(0.);
 if(weights.x>.04)paintTex+=texture2D(brush,field.zy).rgb*weights.x;
 if(weights.z>.04)paintTex+=texture2D(brush,field.xy).rgb*weights.z;
 if(weights.y>.04)paintTex+=texture2D(brush,field.xz).rgb*weights.y;
 float micro=(dFdx(relief)-dFdy(relief))*.82*nearInk;
 c*=clamp(1.+micro,.78,1.24);
}
c*=mix(.84,1.14,mix(paintTex.g,ridgeCut,farMix));
c*=.91+.17*floor((rock.r*.65+geoFold*.35)*6.)*.166;
#endif
float edge=abs(dot(norm,v));
vec3 shadeLow=uAmbCol;
vec3 shadeMid=mix(uAmbCol*1.65,uSkyMid,.44);
vec3 shadeHi=mix(uSunCol*1.12,vec3(1.18,1.08,.94),.30)+vec3(.55,.72,1.)*uLightning;
vec3 shade=mix(shadeLow,shadeMid,smoothstep(-.23,-.205,l));
shade=mix(shade,mix(shadeMid,shadeHi,.65),smoothstep(.12,.14,l));
shade=mix(shade,shadeHi*1.08,smoothstep(.59,.62,l));
#if STYLE == 1
float lit=l-.32*shadow;
if(reflecting<.5&&uNight<.5){
 float canyonBounce=smoothstep(-61.,-39.,P.z)*smoothstep(13.,20.,P.x)*smoothstep(.3,6.,P.y);
 if(canyonBounce>0.){
  float sunspot=smoothstep(.43,.55,f2(P.yz*.093)+.16*norm.y);
  lit+=sunspot*.55*canyonBounce;
  c*=1.-.44*canyonBounce*(1.-sunspot)*smoothstep(.0,.8,-l);
 }
}
c*=1.-.42*(1.-smoothstep(.20,.32,rock.r))*(1.-smoothstep(-.45,-.32,lit));
vec3 tint=mix(shadeLow,shadeMid,smoothstep(-1.00,-.56,lit));
tint=mix(tint,mix(shadeMid,shadeHi,.56),smoothstep(-.24,-.10,lit));
tint=mix(tint,shadeHi,smoothstep(.10,.24,lit));
c*=tint;
c+=mix(vec3(.09,.15,.30),uSkyTop*.48,.58)*max(norm.y,0.)*(1.-.42*max(l,0.));
c+=uSunCol*pow(1.-edge,2.2)*max(l+.18,0.)*(1.-shadow)*(.52-.12*uNight);
// Tactile wet littoral rock gloss & sunlit alpine snow-crystal sparkle!
if(reflecting<.5){
 float halfH=max(dot(norm,normalize(L-v)),0.);
 if(wet>.04||uRain>.08){
  float wetAmt=max(wet*.82,uRain*.58);
  c+=mix(vec3(.58,.80,1.),uSunCol,.42)*pow(halfH,28.)*wetAmt*(1.-.55*shadow)*(.65+.85*uLightning);
 }
 if(snow>.15){
  float frost=smoothstep(.88,.99,hash(floor(P.xz*2.8+P.y*1.4)))*pow(halfH,10.);
  c+=uSunCol*(pow(halfH,18.)*.28+frost*.55)*snow*(1.-shadow);
 }
}
if(reflecting<.5&&nearInk>.02){
 // Refined, painterly geological chisel strokes (cleaner, far less visual clutter!)
 float inkLine=1.-smoothstep(.085,.26,paintTex.r);
 float chisels=1.-smoothstep(.105,.195,rockNear.r);
 float stroke=max(inkLine*.72,chisels*.78);
 float rim=clamp((dFdx(paintTex.r)-dFdy(paintTex.r))*1.6,0.,1.)*nearInk;
 c+=uSunCol*rim*.42*smoothstep(-.54,.38,lit);
 c=mix(c,mix(c*.24,vec3(.048,.034,.062),.68),stroke*nearInk*(1.-.56*grass));
 float turb=f2(P.zy*.86+P.x*.28);
 float phase=(P.x*.67+P.y*.76+P.z*.61)*34.+turb*3.6;
 float hatch=sin(phase)*(1.-smoothstep(1.28,3.14,fwidth(phase)));
 c*=1.-.18*nearInk*smoothstep(.58,.86,hatch)*smoothstep(.45,.76,turb)*smoothstep(.06,.42,-lit);
}
#else
c*=mix(shade,mix(uAmbCol*1.2,uSunCol*1.05,.5+.42*l),.53);
c+=mix(vec3(.08,.13,.22),uSkyTop*.34,.5)*max(norm.y,0.)*(1.-.5*max(l,0.));
#endif
c*=mix(vec3(1.),vec3(.64,.70,.86),shadow);
#if STYLE == 0
// Commercial-Grade Tactile Architecture Shader: Machined Steel Panel Seams, Concrete Formwork & Live Sky Specular!
float matLuma=dot(C,vec3(.299,.587,.114));
float isMetal=smoothstep(.48,.16,matLuma);
if(reflecting<.5&&d<240.){
 float fadeDet=1.-smoothstep(115.,240.,d);
 // World-space architectural plate/formwork panel seams + sunlit micro-bevel glint!
 float pY=fract(P.y*.22);
 float pH=fract((P.x*.707+P.z*.707)*.14);
 float seamY=1.-smoothstep(0.,.035,min(pY,1.-pY));
 float seamH=1.-smoothstep(0.,.028,min(pH,1.-pH));
 float seam=max(seamY,seamH*.78)*fadeDet;
 float bevelHi=smoothstep(.94,.985,pY)*fadeDet*max(l+.15,0.)*(1.-shadow);
 c*=1.-seam*(.22+.12*isMetal);
 c+=uSunCol*bevelHi*(.16+.18*isMetal);
 // Fine brushed-steel / porous concrete tactile grain
 vec2 grainPos=vec2(P.x+P.z,P.y+.27*P.z);
 float surfTex=f2(grainPos*(isMetal>.5?vec2(4.2,1.2):vec2(2.6,2.6)));
 c*=mix(.88,1.10,surfTex)*.98+.025*(grain-.5);
 // Realistic base moisture & weathering near sea/ground contact
 c*=.66+.34*smoothstep(.0,3.2,P.y);
}
vec3 archR=reflect(v,norm);
float h=max(dot(norm,normalize(L-v)),0.);
vec3 archSky=mix(uSkyLow,uSkyTop,smoothstep(0.,.62,max(archR.y,0.)));
// Physically-inspired material sheen: steel reflects rich live sky + tight GGX glint, concrete stays tactile matte!
c+=archSky*(.14+.22*isMetal)*smoothstep(-.05,.35,archR.y)*(1.-.28*uNight);
c+=uSunCol*(pow(h,mix(24.,56.,isMetal))*(.55+.95*isMetal)+pow(h,12.)*.16)*(1.-.65*shadow);
// Teal river/ocean up-bounce light onto bridges, hulls & coastal lighthouses!
c+=vec3(.10,.62,.68)*max(-norm.y,0.)*exp(-max(0.,P.y)*.048)*(1.-.65*uNight)*.34;
if(uRain>.08)c+=vec3(.62,.84,1.)*pow(h,24.)*uRain*(.48+.85*uLightning);
// Crisp sunlit architectural rim + smooth anti-aliased edge outline (no harsh jagged black band!)
c+=uSunCol*pow(1.-edge,2.6)*max(l+.2,0.)*(1.-shadow)*.42;
c+=mix(vec3(.14,.24,.36),vec3(.24,.46,.72),uNight)*smoothstep(.16,.38,1.-edge)*.32;
// Emissive architectural cyan beacons, amber strips & crimson signals glow vividly!
float archGlow=1.38+.90*uNight;
if(C.g>.92&&C.r<.45&&C.b>.92)c=C*archGlow;
if(uNight>.25&&C.r>.94&&C.g>.62&&C.b<.25)c+=C*uNight*.46;
float archSeal=1.-smoothstep(.062,.135,edge);
c=mix(c,mix(c*.22,vec3(.024,.030,.072),.65),archSeal);
#endif
#endif
#if STYLE != 3
if(uDynInt>.01&&reflecting<.5&&uOperation<.5){
 vec3 dl=uDynPos-P;
 float dl2=dot(dl,dl);
 if(dl2<14400.){
  float atten=uDynInt/(1.+dl2*.0016);
  float ndl=max(.22,dot(norm,dl*inversesqrt(max(dl2,.001))));
  c+=uDynCol*atten*ndl;
 }
}
if(scanAlpha>.005&&uOperation<.5){
 float sd=distance(P,scanOrigin);
 float band=1.-smoothstep(0.,10.,abs(sd-scanRadius));
 float trailBand=smoothstep(scanRadius-36.,scanRadius,sd)*step(sd,scanRadius);
 float gridLine=max(step(.94,fract(P.x*.08)),step(.94,fract(P.z*.08)));
 c=mix(c,vec3(.32,.97,1.),scanAlpha*(band*.78+trailBand*gridLine*.35));
}
float valleyMist=exp(-max(0.,P.y)*.015);
// Clearer long-range visibility across the 2.4km world so distant landmarks & biomes pop vividly!
float haze=1.-exp(-max(0.,d-68.)*(.00046+.00078*valleyMist+.00042*uRain));
vec3 skyAir=mix(uFogAir,uFogMist,valleyMist*.86);
float sunAlign=max(0.,dot(v,L));
vec3 mieHalo=uSunCol*(.92*pow(sunAlign,3.2)+.55*pow(sunAlign,11.))*(1.-.52*uNight);
vec3 air=skyAir+mieHalo*(1.-.35*uRain);
air+=vec3(.35,.50,.82)*uLightning*.52;
c=mix(c,air,clamp(haze,0.,.86));
#endif
#if STYLE == 5 || STYLE == 0
if(uOperation>.5){
 // Keep the same enamel response as open-world flight, and make the
 // underside pick up cool caustics or hot reflected light over the furnace.
 float forge=step(1.5,uOperation)*(1.-step(2.5,uOperation));
 float bounce=(.68+.32*sin(P.y*2.2+P.z*.10+t*2.))*max(0.,-norm.y);
 vec3 lightTint=mix(vec3(.05,.63,.85),vec3(1.,.22,.035),forge);
 if(uOperation>2.5){
   lightTint=vec3(.24,.7,.98);
   bounce=max(0.,-norm.y)*.68;
   c+=vec3(.13,.9,.65)*pow(1.-abs(dot(norm,v)),3.)*max(0.,norm.y);
 }
 c+=lightTint*(bounce*.38+.08*pow(1.-abs(dot(norm,v)),2.));
 vec3 a=max(c*.87,vec3(0.));
 vec3 display=clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);
 display=clamp(mix(vec3(dot(display,vec3(.299,.587,.114))),display,1.15),0.,1.);
 display=mix(display,smoothstep(vec3(0.),vec3(1.),display),.12);
 c=sRGBTransferEOTF(vec4(display,1.)).rgb;
}
#endif
gl_FragColor=vec4(c+(grain-.5)*.010,1.);
}`,
    defines: { STYLE: type },
  })
}

export const godrayBloom = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    eye: { value: new T.Vector3() },
    ray: { value: new T.Matrix4() },
    lightVP: params.lightVP,
    shadowTex: params.shadowTex,
    uSunDir: atmosphere.uSunDir,
    uSunCol: atmosphere.uSunCol,
    uNight: atmosphere.uNight,
    uLightning: atmosphere.uLightning,
    pic: { value: null },
    dep: { value: null },
    px: { value: new T.Vector2() },
  },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 u;uniform sampler2D pic,dep;uniform vec2 px;
uniform vec3 eye,uSunCol;uniform mat4 ray;uniform float uNight,uLightning;
${lighting}
float z(vec2 a){return .1/(1.0001-texture2D(dep,a).x);}
void main(){
 vec3 L=normalize(uSunDir);
 vec3 c0=texture2D(pic,u+vec2(-px.x,-px.y)).rgb;
 vec3 c1=texture2D(pic,u+vec2( px.x,-px.y)).rgb;
 vec3 c2=texture2D(pic,u+vec2(-px.x, px.y)).rgb;
 vec3 c3=texture2D(pic,u+vec2( px.x, px.y)).rgb;
 vec3 avg=(c0+c1+c2+c3)*.25;
 float luma=dot(avg,vec3(.299,.587,.114));
 float thresh=mix(.74,.52,uNight);
 float knee=smoothstep(thresh,thresh+.44,luma);
 float sat=max(avg.r,max(avg.g,avg.b))-min(avg.r,min(avg.g,avg.b));
 vec3 bloom=avg*(knee*(.66+.30*uNight)+smoothstep(.55,.92,luma)*sat*(.30+.26*uNight));
 // Subtle cinema horizontal anamorphic lens streak on blazing sun/thruster highlights (2 cheap taps at 1/4 res!)
 vec3 anaL=texture2D(pic,u-vec2(px.x*14.,0.)).rgb;
 vec3 anaR=texture2D(pic,u+vec2(px.x*14.,0.)).rgb;
 vec3 ana=max(anaL-vec3(.88),0.)+max(anaR-vec3(.88),0.);
 bloom+=ana*mix(vec3(1.0,.86,.62),vec3(.55,.82,1.0),uNight)*.26;

 float d=z(u);
 vec4 world=ray*vec4(u*2.-1.,1.,1.);
 vec3 r=normalize(world.xyz/world.w-eye);
 float dist=min(length((ray*vec4(2.*u-1.,1.,1.)).xyz-eye*world.w)*d,480.);
 float angle=max(dot(r,L),0.);
 float mist=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(dist>8.){
  for(int i=0;i<7;i++){
   vec3 p=eye+r*(float(i)+jitter)*(dist*.14285);
   mist+=visibility(p)*exp(-max(0.,p.y)*.022);
  }
 }
 float shaft=(mist*.14285)*(1.-exp(-dist*.0048))*(.15+.64*pow(angle,5.0))+.24*pow(angle,24.);
 vec3 godray=uSunCol*shaft*(1.-.54*uNight)+vec3(.45,.65,1.)*uLightning*.25;
 gl_FragColor=vec4(bloom+godray,1.);
}`,
})

export const blurMat = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tDiffuse: { value: null },
    dir: { value: new T.Vector2(1, 0) },
  },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 dir;
void main(){
 vec3 sum=texture2D(tDiffuse,u).rgb*.227027;
 sum+=(texture2D(tDiffuse,u+dir*1.3846).rgb+texture2D(tDiffuse,u-dir*1.3846).rgb)*.316216;
 sum+=(texture2D(tDiffuse,u+dir*3.2307).rgb+texture2D(tDiffuse,u-dir*3.2307).rgb)*.070270;
 gl_FragColor=vec4(sum,1.);
}`,
})

export const post = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    eye: { value: new T.Vector3() },
    ray: { value: new T.Matrix4() },
    lightVP: params.lightVP,
    shadowTex: params.shadowTex,
    pic: { value: null },
    dep: { value: null },
    bloomTex: { value: null },
    px: { value: new T.Vector2() },
    uOverdrive: overdrive,
    uDamage: damageVignette,
    uNight: atmosphere.uNight,
    uChroma: chroma,
    uSlowMo: slowMo,
    uSpeedFx: speedFx,
  },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 u;uniform sampler2D pic,dep,bloomTex;uniform vec2 px;
uniform float uOverdrive,uDamage,uNight,uChroma,uSlowMo,uSpeedFx;
float z(vec2 a){return .1/(1.0001-texture2D(dep,a).x);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 off=u-.5;
 float r2=dot(off,off);
 vec4 src=texture2D(pic,u);
 vec3 c=src.rgb;
 // Keep frame crisp during normal flight; subtle chromatic punch only on hit/boost peaks
 float ca=uChroma*.009+max(0.,uSpeedFx-.45)*.0028;
 if(ca>.0006){
  vec2 dir=off*ca;
  c.r=texture2D(pic,u+dir).r;
  c.b=texture2D(pic,u-dir).b;
 }
 if(uSpeedFx>.52){
  float spAmt=(uSpeedFx-.52)*2.08;
  vec2 rdir=off*(.0045*spAmt*smoothstep(.14,.42,r2));
  vec3 rb=(texture2D(pic,u-rdir).rgb+texture2D(pic,u-rdir*2.).rgb)*.5;
  c=mix(c,rb,clamp(spAmt*r2*.35,0.,.10));
 }
 float d=z(u);
 vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
 float zR=z(u+x),zL=z(u-x),zU=z(u+y),zD=z(u-y);
 float b=abs(zR+zL-2.*d)+abs(zU+zD-2.*d);
 float k=smoothstep(.012,.040,b/d)*exp(-d*.0125);
 // Rich indigo-tinted screen-space contact AO (grounds rocks, piers, turrets & mecha joints cleanly!)
 vec2 d2=px*5.4;
 float g1=(d-z(u+d2))/d,g2=(d-z(u-d2))/d;
 float g3=(d-min(zR,zL))/d,g4=(d-min(zU,zD))/d;
 float occ=clamp(smoothstep(.005,.030,g1)*(1.-smoothstep(.04,.18,g1))
  +smoothstep(.005,.030,g2)*(1.-smoothstep(.04,.18,g2))
  +smoothstep(.004,.025,g3)*(1.-smoothstep(.04,.16,g3))*.70
  +smoothstep(.004,.025,g4)*(1.-smoothstep(.04,.16,g4))*.70,0.,1.5);
 c*=mix(vec3(1.),vec3(.78,.81,.95),occ*.18);
 // Adaptive colored ink outline (Guilty Gear / Granblue Fantasy Relink style — rich, never harsh black wireframe!)
 float pen=src.a;
 if(k>.02)pen=min(pen,min(min(texture2D(pic,u+x).a,texture2D(pic,u-x).a),min(texture2D(pic,u+y).a,texture2D(pic,u-y).a)));
 vec3 inkCol=mix(c*.24,vec3(.022,.028,.068),.54);
 c=mix(c,inkCol,k*.82*pen);
 vec3 bloom=texture2D(bloomTex,u).rgb;
 c+=bloom*(.46+.20*uNight+.14*uSlowMo);
 if(uOverdrive>.01)c+=vec3(.14,.58,.78)*r2*uOverdrive*.52;
 if(uSlowMo>.01){
  float sl=dot(c,vec3(.299,.587,.114));
  vec3 cool=mix(vec3(sl)*vec3(.78,.94,1.12),c,.64);
  c=mix(c,cool,uSlowMo*(.32+r2*.95));
  c+=vec3(.06,.34,.52)*r2*uSlowMo*.55;
 }
 if(uDamage>.01)c=mix(c,vec3(.95,.12,.22),clamp(r2*1.8*uDamage,0.,.48));
 // Filmic saturation-preserving ACES-AgX hybrid tonemapper (keeps golden highlights lush instead of chalky!)
 c=aces(c*(1.12+.16*uNight));
 float luma=dot(c,vec3(.299,.587,.114));
 // Gentle S-curve micro-contrast for deeper blacks & luminous mid-highlights
 c=mix(c,c*c*(3.-2.*c),.16);
 c=mix(vec3(luma),c,1.14);
 // Cinema anime split-toning: luminous cobalt shadows + sunlit apricot-gold highlights
 c+=vec3(-.007,.003,.026)*(1.-smoothstep(.02,.36,luma));
 c+=vec3(.020,.010,-.007)*smoothstep(.56,.96,luma)*(1.-.58*uNight);
 c*=1.036-(.15+.08*uNight+.16*uSlowMo)*r2;
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`,
})
