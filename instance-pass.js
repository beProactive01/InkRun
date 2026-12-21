import * as T from 'three'
import { buildBridge } from './pass-bridge.js'

const turn=2*Math.PI, { sin,cos,abs,pow,min,max }=Math
const lake=-18
// The cliffs and sky are painted in sRGB, like the other operation maps.
// Write linear output into the game's antialiasing and bloom chain.
const grain=`
  float hash(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.0973,.1099));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 f=fract(p),u=f*f*(3.-2.*f),q=floor(p);
    return mix(mix(hash(q),hash(q+vec2(1,0)),u.x),mix(hash(q+vec2(0,1)),hash(q+1.),u.x),u.y);
  }
  float ridge(vec2 p) {
    return .57*noise(p)+.285*noise(p*2.53)+.145*noise(p*6.87);
  }
  const vec3 moon=vec3(.035,.314,-.9488);
`
const finish=`
  gl_FragColor=sRGBTransferEOTF(vec4(max(vec3(0.),col),1.));
  #include <colorspace_fragment>
`
const heavens=`
  vec3 d=normalize(w-cameraPosition);
  float alt=max(0.,d.y), t=clock*.022;
  float radial=length(d-moon);
  vec3 col=mix(vec3(.59,.52,.79),vec3(.135,.225,.51),smoothstep(-.07,.35,alt));
  col=mix(col,vec3(.017,.035,.155),smoothstep(.26,.81,alt));
  float nebula=ridge(d.xz*12.+d.y*7.);
  col+=vec3(.26,.085,.30)*nebula*smoothstep(.36,.88,alt);
  vec2 sky=d.xz/(1.+alt)*315.;
  vec2 star=floor(sky);
  float size=hash(star);
  float shine=1.-smoothstep(.015,.16,length(fract(sky)-.48));
  col+=shine*step(.9,size)*vec3(.76,.86,1.)*(.62+.23*sin(clock*1.2+size*530.));
  // Two curtains of polar light. The lower hem follows a slower eddy,
  // with long wind-combed streaks and a diffuse violet upper fringe.
  for(int i=0;i<2;i++){
    float pass=float(i);
    float x=d.x+.51*d.z+.18*t+pass*5.;
    float curl=x+.14*sin(5.5*x+pass)+.042*sin(11.*x-t);
    float hem=.36+.097*sin(x*5.2+t)+.045*sin(curl*12.-t)+pass*.18;
    float h=alt-hem;
    vec2 p=vec2(curl*93.+d.z*15.+h*5.-clock*.22,h*2.);
    float rib=.43+.45*noise(p)+.16*noise(p*3.5);
    float band=smoothstep(-.036,.023,h)*exp(-max(h,0.)*8.5)*rib;
    float veil=exp(-abs(h)*20.);
    vec3 light=mix(vec3(.015,.85,.48),vec3(.59,.12,.80),smoothstep(-.035,.21,h+.09*pass));
    col+=light*(band+.31*veil)*(.8+.2*sin(x*8.+t))*(1.-pass*.42);
  }
  // The sea of clouds beneath the peaks catches a pink scattering fringe.
  vec2 q=d.xz/((alt+.08)*.48)*vec2(1.4,3.4)+vec2(t,0);
  float cirrus=ridge(q);
  col+=vec3(.26,.19,.20)*smoothstep(.53,.68,cirrus)*(1.-smoothstep(.17,.38,alt));
  col+=vec3(.31,.40,.42)*exp(-radial*6.7);
  float lunar=1.-smoothstep(.118,.120,radial);
  vec2 disk=(d.xy-moon.xy)*19.;
  float sea=.48*ridge(disk*2.5)+.38*noise(disk)+.14*noise(disk*9.);
  vec3 pearl=vec3(.99,.987,.88)+.11*(sea-.4)-vec3(.18,.124,.067)*smoothstep(.48,.55,sea);
  pearl+=vec3(.06,.057,.1)*smoothstep(.092,.118,radial);
  col=mix(col,pearl,lunar)+vec3(.17,.18,.13)*exp(-abs(radial-.119)*46.);
  col+=vec3(.13,.14,.17)*(1.-smoothstep(.0005,.0016,abs(radial-.138)));
`
const glacier=`
  vec2 uv=w.xz;
  vec3 v=normalize(cameraPosition-w);
  vec2 dir=normalize(-v.xz+vec2(.0001));
  float d=length(cameraPosition-w);
  vec2 p=uv*.077;
  float frost=ridge(p);
  // The old ice plates have a broad bevel and a hairline fracture at the seam.
  vec2 warp=p*.63+vec2(noise(p*1.4),noise(p*1.7+.7))*.24;
  vec2 cell=floor(warp), f=fract(warp);
  vec2 nearest=vec2(9.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 o=vec2(float(i),float(j));
    vec2 a=o-f+.17+.66*vec2(hash(o+cell),hash(o+cell+5.2));
    float k=dot(a,a);
    nearest=vec2(min(k,nearest.x),min(nearest.y,max(k,nearest.x)));
  }
  float crack=nearest.y-nearest.x;
  float aa=min(.12,fwidth(crack));
  float line=(1.-smoothstep(.003,.008+aa,crack))*.34;
  float rime=1.-smoothstep(.01,.09+aa,crack);
  float shore=smoothstep(86.,142.,abs(uv.x)+frost*15.);
  float rough=mix(noise(uv*vec2(.54,1.26)),.5,smoothstep(84.,230.,d));
  float mirror=pow(max(0.,dot(dir,normalize(moon.xz))),20.);
  vec3 col=mix(vec3(.075,.16,.30),vec3(.17,.46,.635),frost);
  col+=vec3(.24,.52,.65)*(line+rime*.18)*(.24+frost);
  col=mix(col,vec3(.57,.78,.92),smoothstep(.65,.74,frost+.155*shore+.11*rough));
  // The bridge's underside is projected onto the polished surface. Small
  // wind scratches break the warm reflection into individual flecks.
  vec2 deck=uv-42.*v.xz/max(.07,v.y);
  deck.x+=2.2*(rough-.5);
  float cover=(1.-smoothstep(10.,19.,abs(deck.x)))*(1.-smoothstep(142.,177.,abs(deck.y)));
  float shadow=1.-smoothstep(10.,30.,abs(uv.x));
  col*=1.-.34*cover-.18*shadow*(1.-smoothstep(122.,158.,abs(uv.y)));
  float lamp=exp(-abs(abs(deck.x)-12.)*.31)*(1.-smoothstep(133.,168.,abs(deck.y)));
  col+=vec3(.85,.48,.20)*lamp*(.32+.57*rough);
  for(int j=0;j<2;j++){
    float z=j==0?78.:-70.;
    vec2 p=vec2(abs(uv.x)-14.,uv.y-z);
    float contact=length(max(abs(p)-vec2(6.,8.),0.));
    col*=.48+.52*smoothstep(0.,8.,contact);
    float travel=p.y/(abs(v.z)>.001?v.z:.001);
    float height=travel*v.y;
    float post=abs(abs(uv.x-v.x*travel)-14.+(rough-.5)*6.);
    float piers=smoothstep(0.,14.,height)*(1.-smoothstep(97.,131.,height));
    col+=vec3(.24,.048,.021)*(1.-smoothstep(1.,7.,post))*piers;
  }
  float sheen=smoothstep(.28,.72,rough+.26*rime);
  col+=vec3(.41,.47,.52)*mirror*(.18+.82*sheen)*smoothstep(.28,.9,abs(v.z));
  col+=vec3(.05,.28,.245)*smoothstep(.1,.7,sin(dir.x*6.+dir.y*3.+clock*.031))*(1.-v.y);
  col=mix(col,vec3(.40,.53,.79),smoothstep(64.,369.,d)*.87);
`
const rock=`
  vec3 n=normalize(N);
  float d=length(cameraPosition-w);
  vec3 dir=normalize(cameraPosition-w);
  float lit=dot(n,normalize(vec3(-.57,.69,-.72)));
  float key=.22+.33*smoothstep(-.52,-.17,lit)+.42*smoothstep(.16,.33,lit);
  float border=pow(max(0.,1.-abs(dot(n,dir))),3.);
  vec2 plane=vec2(w.x*.068+w.z*.096,w.y*.173+w.z*.019);
  float wash=ridge(plane);
  float drift=wash+.43*n.y;
  vec3 col=C*(.49+.51*key);
  if(kind<.5){
    // Wind scours the spines, leaving the couloirs under deep snow.
    vec2 p=vec2((w.x-w.y*.51)*.13+w.z*.018,w.y*.033);
    float drifted=.5*ridge(p)+.5*wash;
    float cap=smoothstep(.72,.78,drifted+n.y*.36+smoothstep(5.,120.,w.y)*.12);
    vec3 dark=mix(vec3(.07,.105,.28),vec3(.34,.36,.56),key);
    vec3 snow=mix(vec3(.36,.47,.77),vec3(.90,.93,1.),key);
    col=mix(dark,snow,cap);
    col*=.85+.14*smoothstep(.46,.55,drifted);
  } else if (kind<1.5) {
    float sharp=smoothstep(.43,.46,wash);
    col+=vec3(.023,.035,.071)*sharp;
    col*=.85+.17*noise(plane*vec2(1.5,6.7));
    float cap=smoothstep(.79,.83,drift+.09*smoothstep(42.,180.,w.y));
    vec3 snow=mix(vec3(.32,.41,.72),vec3(.83,.91,.99),key);
    col=mix(col,snow,cap);
    col+=vec3(.087,.14,.26)*border*(.38+.62*key);
  } else if(kind<2.5) {
    // Snow-covered branches and ledge caps.
    col+=vec3(.12,.16,.20)*border;
    col+=vec3(.035,.041,.046)*smoothstep(.38,.51,wash);
  } else if(kind<3.5) {
    // Ice refracts the turquoise light along vertical seams in the falls.
    vec2 p=vec2(w.z+w.x*.76,w.y*.12);
    float curtain=noise(p)+.18*noise(p*4.3);
    vec3 ref=reflect(-dir,n);
    col*=.73+.25*smoothstep(-10.,55.,w.y);
    col+=vec3(.026,.19,.24)*smoothstep(.56,.64,curtain);
    col+=vec3(.5,.75,.76)*pow(max(0.,dot(ref,moon)),13.);
    col+=vec3(.19,.24,.28)*(border+smoothstep(.82,.86,curtain));
    col+=vec3(.02,.10,.15)*sin(w.y*.072+clock*.69+w.x);
  } else {
    // Amber pools from the cabin doors fall across the snow in two rows.
    vec2 q=vec2(abs(w.x),w.z-(w.x<0.?73.:-92.));
    vec2 row1=vec2(q.x-123.,abs(mod(q.y,16.)-8.));
    vec2 row2=vec2(q.x-146.,abs(mod(q.y+9.5,19.)-9.5));
    row1.y=max(row1.y,abs(q.y)-24.);
    row2.y=max(row2.y,abs(q.y)-19.);
    float porch=min(length(row1+vec2(6.5,0)),length(row2+vec2(6.5,0)));
    float shade=min(max(abs(row1.x),row1.y),max(abs(row2.x),row2.y));
    col=mix(vec3(.43,.53,.78),vec3(.68,.8,.97),smoothstep(5.5,10.,shade));
    col+=vec3(.035,.05,.06)*ridge(w.xz);
    col=mix(col,vec3(1.,.88,.62),.81*exp(-porch*.29));
  }
  // Snow mist pools below the fir line. High ridges fade toward lavender.
  float low=1.-smoothstep(-14.,36.,w.y);
  vec3 haze=mix(vec3(.34,.39,.68),vec3(.58,.53,.76),smoothstep(390.,990.,d));
  float fog=.53*smoothstep(75.,490.,d)+.30*smoothstep(500.,1060.,d);
  col=mix(col,haze,fog);
  col=mix(col,vec3(.51,.62,.82),.46*low*smoothstep(44.,209.,d));
`

function material(clock,frag,attributes=false) {
  return new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{clock},
    vertexShader:`
      varying vec3 w;
      ${attributes?'attribute vec3 paint; attribute float layer; varying vec3 N,C; varying float kind;':''}
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        ${attributes?'N=normal; C=paint; kind=layer;':''}
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`
      varying vec3 w;
      uniform float clock;
      ${attributes?'varying vec3 N,C;varying float kind;':''}
      ${grain}
      void main(){${frag}${finish}}`,
  })
}

// A single non-indexed batch preserves the sharp normals of cut rock,
// tree boughs and packed snow. Only the near bank enters the collision tree.
function landform() {
  const vertices=[],colors=[],layers=[]
  function tri(a,b,c,hex,layer) {
    vertices.push(...a,...b,...c)
    const r=(hex>>16)/255,g=((hex>>8)&255)/255,l=(hex&255)/255
    colors.push(r,g,l,r,g,l,r,g,l)
    layers.push(layer,layer,layer)
  }
  function join(a,b,c,k=1) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      tri(a[i],b[i],a[j],c,k)
      tri(a[j],b[i],b[j],c,k)
    }
  }
  function cap(a,c,k=2) {
    for(let i=1;i<a.length-1;i++)tri(a[0],a[i+1],a[i],c,k)
  }
  function mesh(mat) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('paint',new T.Float32BufferAttribute(colors,3))
    geo.setAttribute('layer',new T.Float32BufferAttribute(layers,1))
    geo.computeVertexNormals()
    return new T.Mesh(geo,mat)
  }
  return {tri,join,cap,mesh}
}

export function buildPass(scene) {
  scene.background=new T.Color(0x393d82)
  scene.fog=new T.FogExp2(0x535f9e,.0032)
  const sun=new T.DirectionalLight(0xc4edff,2.1)
  sun.position.set(24,80,-180)
  scene.add(sun,new T.HemisphereLight(0xadcaff,0x625ead,1.4))
  const clock={value:0}, solids=new T.Group()
  scene.add(solids)
  let seed=2714143
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const mix=(a,b)=>a+rand()*(b-a)
  const sky=new T.Mesh(new T.SphereGeometry(1420,36,22),material(clock,heavens))
  sky.material.side=T.BackSide
  sky.material.depthWrite=false
  sky.renderOrder=-5
  sky.frustumCulled=false
  sky.onBeforeRender=(_renderer,_scene,camera)=>{
    sky.matrixWorld.setPosition(camera.position)
    sky.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,sky.matrixWorld)
  }
  scene.add(sky)
  const ice=new T.Mesh(new T.PlaneGeometry(1050,1140,1,1).rotateX(-Math.PI/2).translate(0,lake,0),material(clock,glacier))
  solids.add(ice)
  const near=landform(), back=landform()
  const white=0xc9e6ff, drift=0xa8cdff
  const stone=[0x3c4877,0x2a4167,0x233453,0x28395d,0x3a4771]
  const color=a=>a[Math.floor(rand()*a.length)]
  function loop(x,y,z,rx,rz,n=8,angle=0,rough=.12) {
    return Array.from({length:n},(_,i)=>{
      const a=turn*i/n+angle,r=1+mix(-rough,rough)
      return [x+r*rx*cos(a),y,z+r*rz*sin(a)]
    })
  }
  function column(batch,x,z,base,height,rx,rz,paint,cap=true) {
    const n=7+Math.floor(rand()*3), a=mix(0,turn)
    const foot=loop(x,base,z,rx,rz,n,a)
    const mid=loop(x,base+height*.6,z,rx*.92,rz*.91,n,a+.12)
    const lip=loop(x,base+height,z,rx*.7,rz*.72,n,a)
    for(const point of mid)point[1]+=sin(point[0]+point[2])*.14*height
    for(const point of lip)point[1]+=.095*height*cos(2*(point[0]-x)/rx)
    batch.join(foot,mid,paint)
    batch.join(mid,lip,paint)
    if(cap){
      const snow=lip.map(([px,y,pz])=>[px+(x-px)*.23,y+mix(.5,1.62),pz+(z-pz)*.22])
      batch.join(lip,snow,drift,2)
      batch.cap(snow,white)
    }else batch.cap(lip,paint,1)
    return base+height*1.058+.85
  }
  // Ridgelines are concentric so the view stays enveloped when the player
  // rolls back toward the southern station. Cut a saddle out under the moon.
  for(let j=0;j<3;j++){
    let last
    const n=300+j*44, base=446+j*204
    const outline=Array.from({length:n},(_,i)=>{
      const a=turn*i/n
      const saddle=1-.60*pow(max(0,cos(a-.035)),15)
      const tooth=abs(sin(a*8+j*2.16+.8*sin(a*3)))
      const h=base*(.11+.19*tooth+.062*sin(a*22+j*2.32)+.025*sin(a*64)+.062*rand())*saddle
      return {a,h}
    })
    for(let k=0;k<=5;k++){
      const u=k/5
      const ring=outline.map(({a,h})=>{
        const b=a+sin(a*13+j*4+u)*.047*(1-u)
        const setback=pow(max(0,-cos(a)),10)*112+pow(max(0,cos(a)),12)*64
        const r=base*(.53+.47*u)+mix(-14,14)+setback
        return [r*sin(b),lake-12+u*h,r*-cos(b)-36]
      })
      if(last)back.join(ring,last,0x334673,0)
      last=ring
    }
  }

  function pine(batch,x,y,z,h) {
    const a=mix(0,turn),n=8, trunk=h*.035
    batch.join(loop(x,y-h*.23,z,trunk,trunk,5),loop(x,y+.58*h,z,trunk*.54,trunk*.54,5),0x162742,2)
    const span=h*mix(.15,.265)
    for(let i=0;i<4;i++){
      const w=span*(1-i*.184),j=y+h*(.13+i*.18)
      const tips=loop(x,j,z,w,w,n,a+i*.43,.21)
      for (let j=0;j<n;j++) {
        const p=tips[j],r=j%2?.8:1.16
        p[0]=x+(p[0]-x)*r;p[2]=z+(p[2]-z)*r
        p[1]+=j%2?h*.051:0
      }
      const outer=tips.map(([px,py,pz])=>[x+(px-x)*.95,py+h*mix(.025,.095),z+(pz-z)*.95])
      const crown=loop(x,j+h*.33,z,w*.1,w*.1,n,a+i*.43)
      batch.join(tips,outer,0x132f49,2)
      batch.join(outer,crown,i===3?white:drift,2)
      if(i===3)batch.cap(crown,white)
    }
  }
  // Sloping banks below the cedar line. The overhangs are beyond the
  // playable limits. Individual crowns stand on their own carved shelf.
  for(const s of [-1,1]){
    const x0=s<0?-134:132
    const village=s<0?[34,112,10]:[-128,-56,20]
    const [low,high,height]=village
    const q=(low+high)/2, w=(high-low)/2
    // The village sits on an eroded shelf. Keep its top level, with an
    // uneven lip of blue ice over darker, vertically fractured bedrock.
    const edge=s<0?114:110
    function bank(y,push,rough) {
      const lip=Array.from({length:15},(_,i)=>{
        const z=low-1+(high-low+2)*i/14
        const dx=push+rough*(1.6*cos(z*.37)+.9*sin(z*.94))
        return [s*(edge+dx),y+rough*1.1*cos(z*.4),z]
      })
      const a=[s*163,y,low-1],b=[s*163,y,high+1]
      return s<0?[a,...lip,b]:[a,b,...lip.reverse()]
    }
    const face=bank(height-4,.7,1.3), frost=bank(height-1.6,-1.5,.59)
    const rim=bank(height,-1,0)
    near.join(bank(lake-2,1.5,1.55),face,0x354469)
    near.join(face,frost,0x5976a5)
    near.join(frost,rim,white,2)
    near.cap(rim,white,4)
    for(let j=0;j<15;j++){
      const z=low+(high-low)*j/14
      const h=height-mix(2.5,12)+1.5*sin(z*.28)
      const x=s*mix(109.4,111)
      column(near,x,z,lake-3,h-lake,mix(5,8),mix(6,12),color(stone))
    }
    for (let i=0;i<12;i++) {
      const side=i%2?1:-1
      const px=x0+s*mix(-12,13)
      const pz=q+side*(w+mix(8,19))
      const h=mix(9,21)
      const top=column(near,px,pz,lake,h+9,9.5,10.4,color(stone))
      pine(near,px,top,pz,mix(11,20))
    }

    const falls=s<0?[-153,-28,168]:[-199,6,106]
    for(let i=0;i<35;i++){
      const pz=238-i*17, px=196+mix(-3,12)
      const h=93+38*cos(pz*.043+s)+24*sin(pz*.089)+34*rand()
      const top=column(back,s*px,pz,lake-10,h+27,32,mix(19,35),color(stone))
      for(let j=0;j<4;j++)pine(back,s*(px+mix(-12,13)),top,pz+mix(-9,9),mix(8,23))
      for(let j=0;j<2;j++){
        const qz=pz+8*j
        const nearFall=falls.some(v=>abs(v-qz)<15)
        const behindVillage=qz>low-13&&qz<high+13
        const sx=s*(nearFall?177:mix(158,174)+(behindVillage?15:0))
        const peak=nearFall?mix(46,74):mix(13,54)
        const shelf=column(back,sx,qz,lake-2,peak+18,mix(11,17),mix(11,17),color(stone))
        if(!nearFall)for(let k=0;k<3;k++)pine(back,sx+mix(-5,5),shelf,qz+mix(-4,4),mix(7,18))
        if(!nearFall && (qz<low-12||qz>high+12)){
          const shore=s*mix(134,155)
          const h=column(near,shore,qz,lake-2,mix(5,18),mix(9,15),mix(10,17),color(stone))
          for(let k=0;k<2;k++)pine(near,shore+mix(-3,3),h,qz+mix(-3,3),mix(5,17))
        }
      }
    }
    // Frozen spillways break into hanging prisms and a bank of fractured
    // blue ice. Offset each stratum so the side view also reads in depth.
    for(const pz of falls){
      const crest=mix(71,104)
      const breadth=1.62+.64*cos(pz)
      column(back,s*166,pz,lake-6,crest+26,25,27,0x334c78)
      for(let j=0;j<21;j++){
        const dz=(j-10)*breadth
        const rx=mix(2.9,5.5)
        const px=(143+abs(dz)*.36+mix(-3,3))*s
        const y=crest-abs(dz)*.51+mix(-3,3)+sin(dz*.28+pz)*4
        const h=j%3===0||abs(dz)>17?mix(7,39):y+22
        const a=loop(px,y,pz+dz,rx,2.65,6)
        const crestIce=loop(px+s*8,y-1,pz+dz,12,3.22,6)
        const lip=crestIce.map(([x,py,z])=>[x,py-5-rand()*3,z])
        back.join(lip,crestIce,0x79cbe3,3)
        back.cap(crestIce,white)
        const b=loop(px+s*2,y-h*.49,pz+dz,rx*.79,2.1,6)
        const c=loop(px-s*1.8,y-h,pz+dz,rx*.18,.54,6)
        const tint=color([0x429dde,0x68bcf0,0x54c9e4,0x365bbd])
        back.join(b,a,tint,3)
        back.join(c,b,tint,3)
        back.cap(a,white)
        const ice=loop(px-s*6,lake-1,pz+dz,6,5,6)
        const tip=loop(px-s*9,mix(-10,15),pz+dz,1,1,6)
        near.join(ice,tip,0x76bdec,3);near.cap(tip,white)
      }
    }
  }
  // Each road disappears into a snow gallery, with a low saddle beneath
  // the moon. Its opening matches the bridge's 38 m wide concrete portals.
  for(const s of [-1,1]){
    const end=s<0?-282:260
    const ledge=(x,w,z,depth,y)=>[[x-w,y,z-depth],[x+w,y,z-depth],[x+w,y,z+depth],[x-w,y,z+depth]]
    function shoulder(x,span,foot,h){
      const a=ledge(x,span,end+s*26,32,foot)
      const b=ledge(x,span*.96,end+s*27,30,h-4)
      const c=ledge(x,span*.89,end+s*28,28,h)
      back.join(a,b,0x35486b)
      back.join(b,c,drift,2)
      back.cap(c,white)
    }
    shoulder(0,32,lake-4,20)
    shoulder(0,27,42,52)
    for(const sign of [-1,1]){
      shoulder(sign*36,18,lake-4,56)
      for(let i=0;i<11;i++){
        const x=sign*(42+14*i), z=end+s*mix(0,28)
        const h=mix(53,88)+i*3+24*sin(.63*i+sign+s*2)
        const top=column(back,x,z,lake-8,h+24,mix(16,20),mix(17,24),color(stone))
        for(let j=0;j<3;j++)pine(back,x+mix(-5,5),top,z+mix(-5,5),mix(7,14))
      }
      for(let j=0;j<4;j++)pine(back,sign*mix(6,21),52,end+s*mix(3,27),mix(5,12))
    }
  }
  const rockMat=material(clock,rock,true)
  scene.add(back.mesh(rockMat))
  solids.add(near.mesh(rockMat))

  // Wind-blown powder passes the camera slowly at distance. Snowflakes
  // fade as they approach the lens to keep the pilot's reticle clear.
  const dust=new T.BufferGeometry()
  const flakes=[]
  for(let i=0;i<4900;i++)flakes.push(mix(-162,162),mix(0,177),mix(-260,200))
  dust.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const powder=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{clock}, transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-clock*(2.8+sin(p.x)),177.)-16.;
        p.x+=7.*sin(clock*.31+p.z)+sin(clock*.83+position.y);
        p.z+=4.*sin(clock*.41+p.x*.03);
        vec4 v=modelViewMatrix*vec4(p,1.);
        alpha=smoothstep(2.,10.,-v.z)*(1.-smoothstep(60.,188.,-v.z));
        gl_PointSize=clamp(156./max(1.,-v.z),1.,6.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying float alpha;void main(){
      gl_FragColor=vec4(.82,.93,1.,alpha*(1.-smoothstep(.1,.5,distance(gl_PointCoord,vec2(.5)))));
    }`,
  }))
  scene.add(powder)
  const bridge=buildBridge(scene,solids)
  return {
    solids,
    update(t,stage=0,progress=0){
      clock.value=t
      bridge.update(t,stage,progress)
    },
    dispose(){bridge.dispose?.()},
  }
}
