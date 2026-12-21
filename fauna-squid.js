import * as T from 'three'

const V=(...args)=>new T.Vector3(...args)
const {sin,cos,sqrt,PI,max,min}=Math
const tau=PI*2
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const purple=0x3b185d, shadow=0x1e123d, ink=0x100e2a, plum=0x701950
const rose=0xe64765, scarlet=0xc8194d, shell=0xfba28b, gold=0xffb840
const jade=0x17facb, blue=0x13bfea, mint=0xaffff0, pearl=0xffedc8
const sides=[-1,1]
const templates=new WeakMap()
const shortSteps=16,longSteps=36
const total=8*(shortSteps+1)+2*(longSteps+1)
const base=i=>i<8?i*(shortSteps+1):8*(shortSteps+1)+(i-8)*(longSteps+1)
const restingAngles=[.42,1.59,2.23,2.83]
const suckers=0xecd0c9

// Surfaces share one draw. A vertex belongs either to the mantle and head
// or to a cross-section on one of the ten independent curves.
function shape(){
  const pos=[],coat=[],chart=[],faces=[]
  let bone=-1,kind=0
  const colors=new Map()
  function color(c){
    if(typeof c!=='number')return c
    if(!colors.has(c))colors.set(c,V(c>>16,(c>>8)&255,c&255).multiplyScalar(1/255))
    return colors.get(c)
  }
  const mix=(a,b,f)=>color(a).clone().lerp(color(b),f)
  function vertex(point,c,u,v,glow=0){
    pos.push(point.x,point.y,point.z)
    const rgb=color(c)
    coat.push(rgb.x,rgb.y,rgb.z,glow)
    chart.push(kind,bone,u,v)
  }
  function join(start,n,closed=true){
    for(let j=0;j<(closed?n:n-1);j++){
      const a=start+j,b=start+(j+1)%n
      faces.push(a,b,a+n,b,b+n,a+n)
    }
  }
  function lathe(n,m,fn,closed=true){
    const w=closed?n:n+1
    for(let i=0;i<=m;i++){
      const start=pos.length/3
      for(let j=0;j<w;j++)fn(i/m,j/n,i,j)
      if(i)join(start-w,w,closed)
    }
  }
  function ellipsoid(c,x,y,z,w,h,d,g=0,n=20){
    lathe(n,n/2,(u,v)=>{
      const a=tau*v,r=sin(PI*u)
      vertex(V(x+w*cos(a)*r,y+h*sin(a)*r,z-d*cos(PI*u)),c,u,v,g)
    })
  }
  function cord(nodes,r,c,g=0,n=8){
    const points=nodes.map(p=>V(...p))
    let side
    for(let i=0;i<points.length;i++){
      const p=points[i],dir=(points[i+1]||p).clone().sub(points[i-1]||p).normalize()
      if(!side)side=Math.abs(dir.x)<.8?V(1,0,0):V(0,1,0)
      side.addScaledVector(dir,-side.dot(dir)).normalize()
      const normal=V().crossVectors(dir,side)
      const start=pos.length/3,t=i/(points.length-1)
      const w=typeof r==='number'?r:r[i]
      for(let j=0;j<n;j++){
        const a=tau*j/n
        vertex(p.clone().addScaledVector(side,w*cos(a)).addScaledVector(normal,w*sin(a)),c,t,j/n,g)
      }
      if(i)join(start-n,n)
    }
  }

  // Tapered mantle with a second, rolled collar around the siphon.
  const rings=[
    [-11.2,.11,.025,.024],[-10.86,.1,.58,.48],[-10.2,.07,1.31,1.02],
    [-9.1,.01,2.21,1.72],[-8.01,0,2.93,2.14],[-6.62,.07,3.48,2.58],
    [-5.19,.15,3.81,2.9],[-3.8,.19,3.83,3.01],[-2.56,.19,3.66,2.96],
    [-1.56,.12,3.57,2.83],[-1.12,.1,3.66,2.91],[-.84,.08,3.52,2.79],
    [-1.02,.07,3.22,2.54],[-1.42,0,2.69,2.08],
  ]
  lathe(56,rings.length-1,(u,v,i)=>{
    const [z,y,w,h]=rings[i],a=tau*v
    const r=1+.018*cos(12*a)
    const hue=mix(0x230d52,scarlet,smooth((z+10)/9))
    hue.lerp(color(rose),.16*sin(PI*u)).lerp(color(shell),.54*max(0,-sin(a)))
    if(i>9)hue.lerp(color(i===10?purple:i===11?rose:ink),.76)
    vertex(V(w*r*cos(a),y+h*r*sin(a),z+.48*cos(3*a)*max(0,u-.35)),hue,u,v)
  })
  for(const s of sides){
    for(const a of [.31,.86,1.32,-.41,-1.1]){
      const points=rings.slice(1,-3).map(([z,y,w,h],i)=>{
        const theta=a+.092*sin(i*.71+a)
        const r=.997+.018*cos(theta*12)
        return [s*w*r*cos(theta),y+h*r*sin(theta),z+.17*cos(theta*3)]
      })
      cord(points,[.01,.05,.09,.12,.13,.144,.143,.126,.119,.055],plum)
      for(let i=1;i<9;i++){
        const [x,y,z]=points[i]
        const r=(.061+.086*sin(i*.41))*(a===.31?1.33:.81)
        ellipsoid(i%3?jade:mint,x+s*.086*cos(a),y+.094*sin(a),z,r,r,r*1.43,1,8)
      }
    }
    // One contiguous fin on each flank. Veins, flecks and thin luminous
    // hems use this same surface coordinate so they follow its travelling wave.
    kind=1
    function fin(u,v){
      const width=sin(PI*u)**.79
      const f=width*(.85+.23*sin(u*PI*1.6))
      const x=.06+2.96*u+1.57*sin(PI*u)+v*(5.81*f+.138*sin(13*PI*u))
      const y=.1+.5*sin(v*PI)*width+v*v*.14*sin(10*PI*u)
      const z=-11.03+9.4*u-2.31*f*v+.69*v*sin(2*PI*u)
      return V(s*x,y,z)
    }
    lathe(15,52,(u,v)=>{
      const skin=mix(plum,scarlet,v)
      skin.lerp(color(purple),.48*smooth(v/.64))
      const g=smooth((v-.89)/.105)
      vertex(fin(u,v),skin.lerp(color(jade),.89*g),u,v,g)
    },false)
    for(let j=2;j<=24;j++){
      const u=j/26
      const p=fin(u,.84)
      const d=.064+.045*sin(j*2.34)
      ellipsoid(j%2?jade:blue,p.x,p.y,p.z,d,.073,d*1.52,.96,8)
    }
    kind=0
  }
  // Mantle cavity, eye sockets and the thick funnel below the throat.
  ellipsoid(purple,0,0,-.31,3.22,2.46,2.43,0,36)
  ellipsoid(plum,0,-.11,.76,3.1,2.38,2.15,0,32)
  ellipsoid(rose,0,1.28,.15,2.49,1.19,2.09,0,28)
  cord([[0,-1.46,-1.81],[0,-2.43,-.86],[0,-2.52,.26],[0,-2.23,1.25]],
    [.73,.87,.63,.32],plum,0,16)
  for(const s of sides){
    for(let j=0;j<4;j++){
      const y=.32-.47*j
      cord([[s*2.91,y+.29,-1.78],[s*3.43,y+.11,-1.17],[s*3.39,y-.14,-.73],
        [s*2.68,y-.31,-.48]],[.046,.16,.19,.047],j%2?rose:plum)
    }
    // Lens follows the cheek rather than the camera. Its rim has two
    // distinct membranes, an iridescent iris and a floating catchlight.
    const right=V(s*.773,0,-.634),out=V(s*.634,0,.773),origin=V(s*2.64,1.02,1.13)
    const eye=(x,y,z)=>origin.clone().addScaledVector(right,x).addScaledVector(out,z).add(V(0,y,0))
    const outline=[
      [.02,-1.24,purple],[1.16,-.93,scarlet],[1.47,-.47,plum],[1.53,-.14,rose],
      [1.51,.13,scarlet],[1.4,.36,plum],[1.34,.46,shadow],[1.24,.51,jade,.8],
      [1.17,.6,ink],[1.11,.73,shadow],[1.02,.82,ink],
    ]
    kind=2
    lathe(44,outline.length-1,(u,v,i)=>{
      const [r,h,c,g]=outline[i],a=tau*v
      vertex(eye(r*cos(a),r*sin(a)*.896,h),c,u,v,g)
    })
    kind=3
    lathe(56,15,(u,v)=>{
      const a=tau*v,x=u*cos(a),y=u*sin(a)
      vertex(eye(x*1.035,y*.937,.812+.49*sqrt(max(0,1-u*u))),gold,x*s,y)
    })
    kind=0
    const brow=[]
    for(let j=0;j<=12;j++){
      const a=.05+PI*.91*j/12
      brow.push(eye(1.37*cos(a),1.032*sin(a)+.08+.23*cos(a),.42).toArray())
    }
    cord(brow,[.07,.13,.17,.21,.26,.29,.32,.31,.29,.25,.21,.16,.082],purple,0,12)
    for(let j=1;j<12;j++){
      const [x,y,z]=brow[j],r=.061+.041*sin(j*.9)**2
      ellipsoid(j%2?blue:mint,x+.14*s,y+.13,z+.102,r,r,r,.94,8)
    }
  }
  // Ruffled lips and a pair of opposing curved, overlapping beak plates.
  kind=2
  ellipsoid(ink,0,-.18,2.51,1.67,1.52,.69,0,26)
  for(let j=0;j<20;j++){
    const a=tau*j/20,y=sin(a)
    const x=cos(a)
    cord([[1.31*x,1.26*y-.19,2.44],[1.09*x,y-.19,3.09],
      [.87*x,.81*y-.19,3.24]], [.16,.22,.084],j%2?scarlet:plum,0,9)
  }
  for(const sign of sides){
    kind=sign===1?4:5
    const jaw=sign===1?[
      [2.56,.44,.82,.44,shadow],[2.93,.53,.92,.59,ink],
      [3.42,.56,.78,.58,purple],[3.79,.49,.55,.49,shadow],
      [4.04,.29,.33,.35,shell],[4.15,-.08,.19,.24,pearl],[4.09,-.53,.012,.022,pearl],
    ]:[
      [2.57,-.88,.75,.51,ink],[3.04,-.93,.87,.44,purple],[3.49,-.91,.75,.39,shadow],
      [3.79,-.71,.43,.29,scarlet],[3.92,-.53,.32,.17,shell],[3.89,-.23,.013,.021,pearl],
    ]
    lathe(22,jaw.length-1,(u,v,i)=>{
      const [z,y,r,h,c]=jaw[i],a=tau*v
      vertex(V(r*cos(a),y+h*sin(a),z),c,u,v)
    })
  }

  // The long clubs keep a fixed length when the stalk unfurls. The
  // two staggered rows of cups have a raised outer lip and a dark cavity.
  for(let i=0;i<10;i++){
    const long=i>=8,count=long?longSteps:shortSteps
    const width=f=>long?
      .81-.44*smooth(f*3.5)+.47*smooth((f-.695)/.138)-.84*smooth((f-.883)/.117):
      .83*(1-f)**.62+.018
    kind=6
    lathe(long?18:14,count*2,(u,v)=>{
      bone=base(i)+u*count
      const a=tau*v,r=u===1?0:width(u)
      const c=mix(scarlet,purple,smooth(u*1.38))
      c.lerp(color(rose),.37+.23*sin(u*13.1))
      c.lerp(color(shell),smooth((sin(a)-.2)/.71)*.84)
      const g=smooth((-sin(a)-.86)/.12)*(.09+.84*smooth((cos(u*(long?69:39))+.33)/.92))
      vertex(V(r*cos(a),r*sin(a),0),c.lerp(color(i%2?jade:blue),g),u,v,g)
    })
    kind=7
    const rows=long?13:11
    for(const s of sides)for(let j=0;j<rows;j++){
      const u=long?.715+.247*(j+.21*s)/rows:.13+.73*(j+.21*s)/rows
      const w=width(u),radius=min(long?.173:.226,w*.376)
      bone=base(i)+u*count
      const cup=[[.98,-.53,plum],[1.06,.03,rose],[1.03,.43,shell],
        [.836,.63,suckers],[.53,.54,pearl],[.44,.31,plum],[.021,.19,ink]]
      lathe(9,cup.length-1,(t,v,k)=>{
        const [r,y,c]=cup[k],a=v*tau
        const x=radius*r*cos(a),h=radius*y+w
        vertex(V(.907*x+.421*s*h,.907*h-.421*s*x,radius*r*sin(a)),c,u,v)
      })
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('coat',new T.Float32BufferAttribute(coat,4))
  geo.setAttribute('chart',new T.Float32BufferAttribute(chart,4))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  geo.boundingSphere=new T.Sphere(V(),61)
  return geo
}

// Three texels per ring store its orthonormal frame. A floating section
// index lets the cup geometry follow the skin between two adjacent rings.
const vertexShader=`
  uniform highp sampler2D spine;
  uniform mat4 torso;
  uniform vec4 motion,impact;
  uniform float activeSide;
  attribute vec4 coat,chart;
  varying vec3 N,V,Q;
  varying vec4 dye;
  varying vec3 pattern;
  varying float casting;
  mat3 station(int index){
    return mat3(texelFetch(spine,ivec2(0,index),0).rgb,
      texelFetch(spine,ivec2(1,index),0).rgb,
      texelFetch(spine,ivec2(2,index),0).rgb);
  }
  void main(){
    float k=chart.x,beat=motion.x,draw=motion.y,reach=motion.z,dark=motion.w;
    float dead=impact.w,free=1.-max(impact.z*.75,dead);
    vec3 p=position,n=normal;
    casting=0.;
    if(chart.y>=0.){
      int idx=int(chart.y);
      float w=fract(chart.y);
      mat3 frame=station(idx)*(1.-w)+station(min(idx+1,${total-1}))*w;
      vec3 tangent=normalize(cross(frame[0],frame[1]));
      mat3 axes=mat3(frame[0],frame[1],tangent);
      float u=chart.z;
      if(chart.y>=${base(8)}.)casting=1.-abs(activeSide-step(${base(9)}.,chart.y));
      float pressure=sin(beat*2.6-u*21.)*.052*free+
        casting*(.16*draw-.1*reach+.22*reach*pow(.5+.5*cos(u*26.-beat*7.),6.));
      p.xy*=1.+pressure;
      if(k<6.5){
        n=vec3(position.xy/max(.0001,length(position.xy)),.09+1.01*smoothstep(.92,1.,u));
      }
      p=frame[2]+axes*p;
      n=axes*n;
    }else if(k<1.5){
      float tail=smoothstep(1.,10.,-p.z);
      float phase=beat*.95+p.z*.74;
      float breath=(.053*sin(phase)*free+.106*draw+.16*dark-.13*reach-.13*dead)*tail;
      p.xy*=1.+breath;
      if(k>.5){
        float edge=smoothstep(2.2,8.45,abs(p.x));
        float wave=beat*1.31+p.z*.86+abs(p.x)*.43;
        float waveHeight=1.26*free+.66*dark+.35*draw;
        float lift=waveHeight*sin(wave)-1.39*reach-2.85*dead-1.18*impact.z;
        p.y+=edge*lift;
        p.x-=sign(p.x)*edge*(1.12*draw+.48*dark+1.34*dead);
        n.x-=n.y*edge*(.43*waveHeight*cos(wave)+.16*lift)*sign(p.x);
        n.z-=n.y*edge*.86*waveHeight*cos(wave);
      }
      p.x+=tail*.55*sin(phase*.81)*free;
      p.y+=tail*(.59*sin(phase*.61)*free-1.83*dead+.29*draw);
      p.z+=tail*(1.25*draw-.79*reach+.6*dark);
    }else if(k>3.5){
      float gape=free*(.042+.026*sin(beat*1.1)+.24*draw+.19*reach+.53*dark);
      float angle=k<4.5?-gape:gape;
      mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      p.yz=rot*(p.yz-vec2(-.23,2.45))+vec2(-.23,2.45);
      n.yz=rot*n.yz;
    }
    vec4 view=modelViewMatrix*torso*vec4(p,1.);
    N=normalMatrix*mat3(torso)*n;
    Q=position;
    V=-view.xyz;
    dye=coat;
    pattern=chart.xzw;
    gl_Position=projectionMatrix*view;
  }
`

const fragmentShader=`
  uniform vec4 motion,impact;
  varying vec3 N,V,Q;
  varying vec4 dye;
  varying vec3 pattern;
  varying float casting;
  vec3 iris(vec2 uv){
    float r=length(uv),a=atan(uv.y,uv.x);
    float spoke=sin(a*67.+sin(18.*r+cos(33.*a)))*.5+sin(28.*a+11.*r)*.5;
    vec3 c=mix(vec3(1.,.81,.22),vec3(.86,.18,.032),smoothstep(.58,.89,r));
    c+=vec3(.071,.12,.053)*spoke;
    c+=vec3(.22,.33,.18)*max(0.,-uv.y);
    c=mix(c,vec3(.04,.025,.11),smoothstep(.86,.96,r));
    // Cuttlefish W-shaped pupil, with a pair of corneal glints.
    float pupil=abs(uv.y-.084*cos(8.1*uv.x)-.07)-.29*(1.-smoothstep(.1,.81,abs(uv.x)));
    c=mix(vec3(.026,.013,.11),c,smoothstep(-.01,.02,pupil));
    c+=vec3(.064,.13,.23)*smoothstep(.31,.59,uv.y);
    float shine=1.-smoothstep(.112,.147,length(uv-vec2(-.32,.36)));
    shine+=1.-smoothstep(.045,.073,length(uv-vec2(-.12,.49)));
    return mix(c,vec3(.91,1.,1.),min(1.,shine));
  }
  void main(){
    vec3 v=normalize(V),n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    float facing=dot(n,v);
    float rim=pow(max(0.,1.-facing),2.36);
    vec3 l=normalize(vec3(-.48,.83,.42));
    float k=dot(n,l);
    float band=.55+.24*smoothstep(-.29,-.22,k)+.25*smoothstep(.16,.21,k)+.15*smoothstep(.68,.74,k);
    float type=pattern.x,beat=motion.x,draw=motion.y,reach=motion.z,dark=motion.w;
    vec3 color=dye.rgb*band;
    float glow=dye.w;
    if(type<1.5||abs(type-6.)<.5){
      bool arm=type>5.;
      float s=arm?pattern.y*11.:Q.z;
      float side=arm?Q.x*2.:abs(Q.x)*.86+Q.y*.63;
      float bands=sin(3.96*s+side*3.+1.5*cos(side*1.7));
      // Dense chromatophores lie between broader, broken patches of colour.
      vec2 uv=vec2(s*2.8,side*4.6+sin(1.17*s)+Q.y);
      uv.x+=.5*mod(floor(uv.y),2.);
      float noise=fract(sin(dot(floor(uv),vec2(17.93,3.22)))*2894.);
      float r=length(fract(uv)-.5);
      float amoeba=(1.-smoothstep(.17,.34,r))*smoothstep(.2,.88,noise);
      color*=1.-.49*amoeba*(1.-smoothstep(.16,.65,length(fwidth(uv))));
      float path=beat*.86-s*1.41+cos(side*2.43);
      color*=1.-.38*smoothstep(.54,.92,bands);
      color+=vec3(.17,.041,.084)*smoothstep(.15,.52,bands);
      color+=vec3(.04,.18,.23)*smoothstep(.89,.99,sin(path))*(.34+.59*max(0.,n.y));
      float sparkle=smoothstep(.83,.98,dot(reflect(-v,n),l));
      color+=vec3(.19,.21,.35)*sparkle;
      if(type>.5&&!arm){
        // Layered crests and reflected colour convey thin translucent fins
        // while the opaque depth surface keeps all overlapping arms stable.
        float veins=sin(88.*pattern.y+sin(pattern.z*5.)*1.13);
        float thin=smoothstep(.11,.94,pattern.z);
        color+=vec3(.074,.27,.34)*thin+vec3(.14,.14,.23)*smoothstep(.8,1.,veins);
        color+=vec3(.33,.12,.085)*smoothstep(-.21,.51,-k);
      }
      float wave=pow(.5+.5*cos(s*2.11-beat*3.17),6.);
      float heat=max(dark*.8,max(draw,reach*.61));
      color+=mix(vec3(.37,.12,.033),vec3(.35,.19,.87),dark)*wave*heat;
      if(casting>.5){
        // Narrow bars of light travel down the loaded club towards the
        // tip. Keep the opposite arm cool to telegraph which will strike.
        glow=max(glow,.21*heat+.32*wave*heat);
        color+=vec3(.32,.068,.026)*heat;
        color+=vec3(.83,.66,.19)*heat*smoothstep(.45,.96,wave);
      }
    }
    color+=mix(vec3(.12,.51,.76),vec3(.89,.21,.12),draw*casting)*rim;
    color*=mix(.52,1.,smoothstep(.014,.121,facing));
    if(type>2.5&&type<3.5)color=iris(pattern.yz)+.36*rim;
    if(glow>0.){
      vec3 light=mix(dye.rgb,vec3(1.,.41,.092),max(draw,reach)*(.24+.76*casting));
      light=mix(light,vec3(.86,.38,1.),dark);
      color=mix(color,light*(1.08+.19*cos(beat*1.46+Q.z*1.9)+.39*draw*casting),glow);
    }
    color=mix(color,vec3(1.,.82,.17)+rim*.24,impact.y*clamp(1.62*rim+glow,0.,1.));
    color=mix(color,vec3(1.,.88,.73),.63*impact.x);
    color=mix(color,vec3(.052,.132,.21)+color*.21,impact.w);
    color=mix(color,vec3(.085,.36,.45),smoothstep(56.,206.,length(V)));
    gl_FragColor=sRGBTransferEOTF(vec4(clamp(color,0.,1.),1.));
    #include <colorspace_fragment>
  }
`

function limb(i){
  const long=i>=8
  const n=long?longSteps:shortSteps
  const keys=Array.from({length:long?7:6},()=>V())
  const curve=new T.CatmullRomCurve3(keys,false,'catmullrom',.47)
  return {keys,curve,n,start:base(i),s:i%2?1:-1,
    path:Array.from({length:n+1},()=>V())}
}

export function buildSquid(own){
  let geo=templates.get(own)
  if(!geo){
    geo=shape()
    templates.set(own,geo)
    own(geo)
  }
  const data=new Float32Array(12*total)
  const spine=new T.DataTexture(data,3,total,T.RGBAFormat,T.FloatType)
  own(spine)
  const torso=new T.Matrix4(),inverse=new T.Matrix4()
  const motion=new T.Vector4(),impact=new T.Vector4(),activeSide={value:0}
  const skin=new T.ShaderMaterial({
    vertexShader,fragmentShader,side:T.DoubleSide,
    uniforms:{spine:{value:spine},torso:{value:torso},motion:{value:motion},impact:{value:impact},activeSide},
  })
  own(skin)
  const o=new T.Group()
  o.add(new T.Mesh(geo,skin))
  const tips=[V(),V()],mouth=V()
  const arms=Array.from({length:10},(_,i)=>limb(i))
  const axis=V(),inward=V(),right=V(),target=V(),destination=V()
  const rotation=new T.Euler()
  // Parallel transport keeps cups on the inner edge, including when a
  // curling tip turns back on itself. No per-frame geometry is rebuilt.
  function writeArm({n,curve,path,start},wrapRadius=0){
    for(let j=0;j<=n;j++)curve.getPoint(j/n,path[j])
    // A long incoming span can pull an interpolated ring into the mast
    // even if all three control points lie on the outer arc.
    if(wrapRadius)for(let j=24;j<n;j++){
      const p=path[j].applyMatrix4(torso)
      axis.subVectors(p,pivot)
      axis.addScaledVector(pole,-axis.dot(pole))
      const d=axis.length()
      if(d<wrapRadius&&d>.001)p.addScaledVector(axis,(wrapRadius-d)/d)
      p.applyMatrix4(inverse)
    }
    inward.set(-path[0].x,-path[0].y,0).normalize()
    for(let j=0;j<=n;j++){
      axis.subVectors(path[min(j+1,n)],path[max(j-1,0)])
      if(axis.lengthSq()<1e-8)axis.set(0,0,1)
      axis.normalize()
      right.crossVectors(inward,axis)
      if(right.lengthSq()<1e-8)right.set(axis.y,-axis.x,0)
      if(right.lengthSq()<1e-8)right.set(1,0,0)
      right.normalize()
      inward.crossVectors(axis,right)
      const off=(start+j)*12
      right.toArray(data,off)
      inward.toArray(data,off+4)
      path[j].toArray(data,off+8)
    }
  }
  const backdrop=V(),strikeTip=V(),cast=V()
  const normal=V(),pole=V(),tangent=V(),pivot=V()
  // On a snag the club first seats against the mast, then winds around
  // its actual axis. Advance the tip around the arc rather than through
  // the wood. All samples are transformed back into the moving rig.
  function coil(q,s,wrap,wrapAxis,amount,extension){
    const radius=wrap.length()
    normal.copy(wrap).multiplyScalar(-1/radius)
    if(wrapAxis)pole.copy(wrapAxis)
    else pole.set(0,1,0)
    if(Math.abs(normal.dot(pole))>.995)pole.set(0,0,1)
    if(Math.abs(normal.dot(pole))>.995)pole.set(1,0,0)
    tangent.crossVectors(normal,pole).normalize().multiplyScalar(s)
    pole.crossVectors(tangent,normal).multiplyScalar(s)
    pivot.copy(target).add(wrap)
    const anchor=smooth((extension-.84)/.16)
    const f=smooth(amount)*anchor
    for(let j=4;j<=6;j++){
      const u=(j-4)/2
      const angle=2.03*u*f
      const r=radius+f*(.71+.17*sin(u*PI))
      backdrop.copy(pivot).addScaledVector(normal,r*cos(angle))
        .addScaledVector(tangent,r*sin(angle)).addScaledVector(pole,-.88*u*f)
        .applyMatrix4(inverse)
      q[j].lerp(backdrop,j===6?anchor:f)
    }
    return radius+.74*f
  }
  function animate(t,dt,{windup=0,reach=0,aim,side=0,ink=0,stun=0,hurt=0,counter=0,death=0,wrap,wrapAxis}={}){
    const limp=max(smooth(stun)*.82,smooth(death))
    const beat=t*2.74,free=1-limp
    const pull=windup*free,blow=ink*free
    const recoil=hurt*free,sideSign=side?1:-1
    torso.makeRotationFromEuler(rotation.set(
      free*.039*sin(beat*.59)+.071*pull-.081*reach-.12*recoil-.49*limp,
      .039*free*sin(beat*.44)+.058*sideSign*pull,
      .052*free*cos(beat*.48)+.11*pull*sideSign+.21*recoil+.61*death,'YXZ'))
    torso.setPosition(.25*sin(beat*.58)*free,.27*cos(beat*.79)*free-1.31*death,
      -.57*pull+.69*reach-.37*recoil)
    inverse.copy(torso).invert()
    motion.set(beat,pull,reach,blow)
    impact.set(hurt,counter,stun,death)
    activeSide.value=side
    mouth.set(0,-.27,4.11).applyMatrix4(torso)
    for(let i=0;i<8;i++){
      const arm=arms[i],{keys,s}=arm
      const pair=i>>1
      const theta=restingAngles[pair]
      const phase=beat*.81+i*1.27
      for(let j=0;j<keys.length;j++){
        const f=j/5,wave=phase-4.15*f
        const curl=smooth((f-.64)/.36)
        const angle=theta+.135*sin(wave)*f*free+.163*curl*(pair%2?1:-1)
        const r=1.47+f*(3.82+.48*sin(phase*.81))-.97*curl+
          f*free*(.51*sin(wave)+1.27*blow+1.01*reach)-pull*f*.92
        const x=s*r*sin(angle)
        const y=r*cos(angle)-.26-(pair===1?.36:0)
        const z=1.89+f*(7.54+.67*sin(phase*.86)-1.38*pull-1.33*blow)-
          curl*(.91+.87*cos(phase+pair))
        keys[j].set(x*(1-.32*limp*f),
          y*(1-.77*limp*f)-limp*4.01*f*f,
          z-1.44*limp*f)
      }
      writeArm(arm)
    }
    for(let i=0;i<2;i++){
      const arm=arms[8+i],{keys:q,s}=arm
      const launching=i===side,extension=launching?clamp(reach):0
      const caught=extension>.84&&stun>0&&wrap?.lengthSq()>.01
      let wrapRadius=0
      const fold=launching?pull:0
      const phase=beat*.71+s*1.7
      const drift=sin(phase)*free
      q[0].set(s*2.04,-1.24,1.68)
      q[1].set(s*(4.4+.36*drift),-2.54+.38*drift,3.42-.97*fold)
      q[2].set(s*(6.17+.34*drift+1.08*fold),-2.71+.55*drift,5.29-2.96*fold)
      q[3].set(s*(7.42+.67*drift+1.29*fold),-1.61+.65*cos(phase),7.08-3.89*fold)
      q[4].set(s*(7.84+.81*drift+.71*fold),-.47+.92*cos(phase-.9),8.51-3.48*fold)
      q[5].set(s*(7.29+.67*drift),.44+1.03*cos(phase-1.18),10.51-3.89*fold)
      q[6].set(s*(5.71+.61*drift),.14+1.13*cos(phase-1.49),12.06+.81*drift)
      for(let j=1;j<=6;j++){
        const f=j/6
        q[j].y-=limp*(6.18*f*f+2.64*f)+.67*blow*f
        q[j].x*=1-.36*limp*f
        q[j].z-=3.48*limp*f
      }
      // The launch point is fixed in actor space. Remove the body recoil
      // from the cast so the visible tip meets the swept collision segment.
      const release=strikeTip.set(s*6.8,1.05,6.2)
      if(fold>0)q[6].lerp(backdrop.copy(release).applyMatrix4(inverse),fold)
      if(extension>0){
        if(aim)target.copy(aim)
        else target.set(s*2,0,26)
        destination.copy(target).applyMatrix4(inverse)
        axis.subVectors(destination,q[0])
        const span=axis.length()
        axis.normalize()
        const club=min(span*.33,4.64)
        cast.copy(destination).addScaledVector(axis,-club)
        for(let j=1;j<=5;j++){
          const f=j/4
          if(j<=4){
            backdrop.lerpVectors(q[0],cast,f)
            const curve=sin(f*PI)*(.86+.76*sin(beat-f*5))
            backdrop.x+=s*curve
            backdrop.y-=.63*curve
          }else backdrop.copy(destination).addScaledVector(axis,-club*.45)
          q[j].lerp(backdrop,extension)
        }
        const firing=windup>0||extension>=1
        q[6].lerp(firing?backdrop.lerpVectors(release,target,extension).applyMatrix4(inverse):destination,
          firing?1:extension)
        if(caught)wrapRadius=coil(q,s,wrap,wrapAxis,stun,extension)
      }
      writeArm(arm,wrapRadius)
      tips[i].copy(q[6]).applyMatrix4(torso)
      if(extension===1&&aim&&!caught)tips[i].copy(aim)
    }
    spine.needsUpdate=true
  }
  animate(0,0)
  return {o,tips,mouth,animate}
}
