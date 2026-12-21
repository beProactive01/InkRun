import * as T from 'three'

// Each shell, joint cup and spine belongs to one rigid bone. The ten limbs,
// tail and jaw all share a single indexed surface and one draw call.
const V=(...p)=>new T.Vector3(...p)
const {sin,cos,PI,sqrt,min,max}=Math
const tau=2*PI
const clamp=f=>max(0,min(1,f))
const smooth=f=>clamp(f)**2*(3-2*clamp(f))
const templates=new WeakMap()
const black=0x110e21,rock=0x211b35,slate=0x3b3352,blue=0x575477
const wine=0x5b1934,rust=0x991f29,red=0xd63a21,copper=0xfc6727
const fire=0xff7e17,gold=0xffc447,sun=0xfff39a,ivory=0xffddb0
const lengths=[1.93,1.91,1.92,2.03,2.04,2.02,1.86]
const pitch=[.14,.78,1.34,1.83,2.24,2.8,3.11]
const root=0,head=1,tail=2,sting=tail+lengths.length
const claw=sting+1,leg=claw+10,bones=leg+24
const needle=V(0,-1.91,3.84)
const offsets=[-2.3,-1.17,.06,1.26]
const feet=[[-6.30,-5.91],[-7.79,-2.94],[-7.61,.67],[-6.46,3.68]]

function sculpt(){
  const xyz=[],finish=[],indices=[],bind=[]
  let b
  function point(x,y,z,c,fire){
    xyz.push(x,y,z)
    bind.push(b)
    finish.push(c>>16,(c>>8)&255,c&255,fire)
  }
  // Loft elliptical slices on a curved centreline with a parallel-transported
  // frame. Each slice specifies position, radii, optional pigment and heat.
  function shell(color,rows,n=12,glow=0){
    const centers=rows.map(row=>V(...row.slice(0,3)))
    let wide
    for(let i=0;i<rows.length;i++){
      const p=centers[i], [,,,w,h=w,c=color,g=glow]=rows[i]
      const dir=(centers[i+1]||p).clone().sub(centers[i-1]||p).normalize()
      if(!wide)wide=Math.abs(dir.x)<.9?V(1,0,0):V(0,0,1)
      wide.addScaledVector(dir,-wide.dot(dir)).normalize()
      const high=dir.clone().cross(wide)
      const base=bind.length
      for(let j=0;j<n;j++){
        const angle=tau*j/n
        const v=p.clone().addScaledVector(wide,cos(angle)*w).addScaledVector(high,sin(angle)*h)
        point(v.x,v.y,v.z,c,g)
        if(i){
          const a=base+j,q=base+(j+1)%n
          indices.push(a-n,q-n,a, q-n,q,a)
        }
      }
      if(!i||i===rows.length-1){
        for(let j=1;j<n-1;j++)indices.push(base,base+j+Number(!i),base+j+Number(!!i))
      }
    }
  }
  function dome(c,x,y,z,w,h,d,g=0,n=12){
    const rows=[]
    for(let i=-3;i<=3;i++){
      const f=i*PI/6
      rows.push([x,y,z+d*sin(f),w*cos(f),h*cos(f)])
    }
    shell(c,rows,n,g)
  }
  function barb(a,m,q,r,c=rock,tip=copper){
    const from=V(...a),mid=V(...m),to=V(...q)
    shell(c,[
      [...a,r*.76],[...from.lerp(mid,.48).toArray(),r],
      [...m,r*.74,r*.74,c],[...mid.lerp(to,.48).toArray(),r*.38,r*.34,tip],
      [...q,.003,.003,tip],
    ],8)
  }
  function vein(rows,r=.054,c=fire,g=1){
    shell(c,rows.map((p,i)=>[...p,!i||i===rows.length-1?r*.21:r]),6,g)
  }

  // Rounded underside with overlapping chevron-shaped basalt armour.
  b=root
  shell(black,[
    [0,-.13,-4.33,.34,.37],[0,-.17,-3.7,1.21,.85],
    [0,-.14,-2.3,1.8,1.06],[0,-.11,-.4,2.12,1.27],
    [0,.02,1.74,2.25,1.43],[0,.09,2.74,1.66,1.23],[0,-.17,3.49,.69,.75],
  ],20)
  for(let i=0;i<6;i++){
    const z=-3.82+i*.88,w=1.42+i*.24-.016*i*i,h=.98+i*.125
    shell(i%2?rock:slate,[
      [0,.03,z-.49,w*.81,h*.84,wine],
      [0,.14,z-.34,w*.95,h*.95,copper,.32],
      [0,.16,z-.26,w,h,i%2?blue:slate],
      [0,.12,z+.03,w,h*.99],[0,.09,z+.42,.89*w,h*.91,rock],
      [0,.0,z+.66,w*.77,h*.77,black],
    ],20)
    dome(slate,0,-.85,z,w*.74,.38,.47)
    barb([0,h-.25,z+.26],[0,h+.39,z-.07],[0,h+.61,z-.74],.38,slate,rust)
    for(const s of [-1,1]){
      const a=s*w
      shell(i%2?wine:rust,[
        [a*.98,.26,z-.66,.07,.07,copper],[a*.84,.56,z-.31,.41,.35],
        [a*.62,.84*h,z-.07,.41,.31],[a*.24,h+.13,z+.31,.29,.21,red],
        [a*.04,h+.11,z+.45,.03,.03],
      ],10)
      vein([[a*.94,.62,z-.52],[a*.75,.72*h+.14,z-.32],[a*.49,h+.18,z-.05],
        [a*.22,h+.31,z+.27]],.064)
      barb([a*.87,.21,z],[a*1.09,.36,z-.28],[a*1.31,.61,z-.98],.32,rock,copper)
    }
  }
  // Mask, lateral eyes, hinged chelicerae and three pairs of hooked teeth.
  b=head
  shell(wine,[
    [0,.32,.87,1.63,1.01],[0,.46,1.23,2.43,1.43,rust],
    [0,.57,1.73,2.54,1.61,red],[0,.52,2.5,2.29,1.47,rust],
    [0,.34,3.22,1.88,1.13,wine],[0,.12,3.71,1.43,.92,rock],
    [0,.11,4.05,.55,.53,black],
  ],20)
  dome(black,0,-.34,3.55,1.38,.94,.54)
  dome(fire,0,-.39,4.03,.54,.22,.17,.73)
  dome(black,0,-.41,4.07,.46,.14,.15)
  barb([0,1.25,2.96],[0,2.11,2.07],[0,2.44,.4],.49,rock,copper)
  for(const s of [-1,1]){
    const side=claw+(s>0?5:0)
    b=head
    shell(rock,[
      [s*2.68,1.62,.08,.03,.04,copper],[s*2.29,1.32,1.43,.47,.36,slate],
      [s*1.78,1.4,2.42,.62,.48],[s*1.12,1.31,3.16,.58,.49],
      [s*.71,.93,3.68,.44,.31,black],[s*.42,.45,4.06,.12,.16,black],
    ])
    for(let i=0;i<3;i++){
      const x=s*(.87+i*.55),y=.63+.07*i,z=3.68-.24*i-.096*i*i
      const r=i?.21:.41
      dome(black,x,y,z,r*1.57,r*1.31,r)
      dome(gold,x+.068*s,y+.02,z+r*.44,r*1.26,r*.87,r*.76,1.2)
      dome(sun,x+.11*s,y+.08,z+r,r*.45,r*.4,r*.27,1.28)
      if(!i)dome(black,x+.12*s,y,z+r*1.14,.064,.29,.055)
      barb([s*1.48,-.13+i*.33,2.85],[s*2.02,.13+i*.4,2.91],
        [s*(2.58+i*.18),-.34+i*.65,2.22-i*.31],.31,slate,copper)
    }
    shell(rock,[
      [s*.31,.63,4.1,.07,.08],[s*.58,.84,4.02,.28,.22,slate],
      [s*1.09,1.13,3.82,.33,.29],[s*1.68,1.25,3.4,.15,.18],
      [s*2.23,1.47,2.73,.02,.02,copper],
    ])
    vein([[s*.31,.71,4.09],[s*.63,.94,4.21],[s*1.11,1.24,4.05],
      [s*1.62,1.31,3.57],[s*2.15,1.47,2.81]],.067,fire)
    b=side+4
    shell(rust,[
      [s*.81,.01,3.46,.32],[s*1.08,-.29,3.97,.56,.47,red],
      [s*1.12,-.77,4.27,.45,.41,rock],[s*.84,-1.24,4.41,.32,.27,slate],
      [s*.46,-1.47,4.67,.18,.16,ivory],[s*.19,-1.19,4.99,.002,.003,ivory],
    ])
    for(let j=0;j<3;j++)barb([s*.81,-.22-j*.26,4.03],[s*.54,-.33-j*.27,4.22],
      [s*.26,-.5-j*.26,4.43],.128,red,ivory)
    barb([s*.49,.04,3.64],[s*.51,.16,4.17],[s*.32,-.57,4.65],.24,rock,ivory)
  }
  // The massive pedipalps have separate shoulder, elbow, palm and cutting
  // blade pivots. The opposing serrations interleave as the blades close.
  for(const s of [-1,1]){
    b=claw+(s>0?5:0)
    shell(rock,[
      [s*1.12,-.18,1.64,.55],[s*2.05,.07,2.22,.82,.9,wine],
      [s*2.88,-.12,2.32,.85,.76,rust],[s*3.59,-.38,2.39,.69,.65,slate],
      [s*4.17,-.42,2.46,.52,.55,black],
    ])
    b++
    dome(rock,s*4.09,-.41,2.46,.75,.74,.88)
    shell(rust,[
      [s*4.18,-.41,2.48,.57],[s*4.46,-.1,3.14,.81,.86,red],
      [s*4.62,.17,3.89,.81,.78],[s*4.62,.32,4.61,.55,.54,black],
    ])
    for(let j=0;j<3;j++)barb([s*4.78,-.32+j*.23,2.73+j*.41],
      [s*(5.25+.18*j),.13+j*.22,2.71+j*.41],
      [s*(5.63+.23*j),.37+j*.27,2.16+j*.41],.32,rock,copper)
    b++
    dome(rock,s*4.62,.32,4.61,.84,.79,.91)
    shell(red,[
      [s*4.57,.32,4.35,.71,.69,wine],[s*4.51,.49,4.95,1.28,1.21,rust],
      [s*4.44,.63,5.64,1.6,1.45],[s*4.31,.63,6.45,1.47,1.34],
      [s*4.02,.62,6.99,1.08,.91,rust],[s*3.86,.59,7.14,.53,.5,black],
    ],18)
    // Shield plate, outward-facing spines and a narrow glassy ridge.
    shell(rock,[
      [s*4.71,.72,4.51,.14,.14,copper],[s*4.92,1.18,5.16,.99,.71,slate],
      [s*4.97,1.17,5.83,1.13,.94],[s*4.89,1.21,6.46,.94,.79],
      [s*4.82,1.08,7.17,.58,.54,slate],[s*4.72,.86,7.65,.03,.02],
    ],14)
    for(let j=0;j<3;j++){
      const x=5.5+.3*sin(j*1.9),z=5.35+j*.54
      barb([s*x,.85,z],[s*(x+.65),1.21,z-.19],[s*(x+1.31),1.49,z-.83],.36,wine,copper)
      vein([[s*(x-.37),1.92,z-.57],[s*(x-.11),1.81,z-.28],
        [s*x,1.72,z],[s*(x-.17),1.84,z+.29]],.076)
    }
    shell(wine,[
      [s*4.96,.66,6.17,.81,1],[s*5.04,.78,6.93,.76,.94,rock],
      [s*4.85,.91,7.78,.58,.67,slate],[s*4.52,.91,8.44,.39,.48,rock],
      [s*3.98,.75,8.99,.26,.33,copper],[s*3.24,.50,9.56,.012,.012,ivory],
    ],14)
    vein([[s*4.82,1.94,6.53],[s*5.1,1.71,7.22],[s*4.73,1.53,7.99],
      [s*4.45,1.34,8.46],[s*3.99,1.06,9.04]],.102)
    for(let i=0;i<4;i++){
      const x=s*(4.38-i*i*.046),z=7.15+.44*i
      barb([x,.65,z],[x-s*.29,.58,z-.08],[x-s*.57,.48,z-.27],.208,rust,ivory)
    }
    b++
    shell(rust,[
      [s*3.47,.11,5.73,.45],[s*3.19,.13,6.33,.74,.71,red],
      [s*2.99,.15,7.03,.62,.63,wine],[s*2.85,.15,7.76,.49,.58,rock],
      [s*2.78,.18,8.44,.29,.41,slate],[s*2.93,.32,9.01,.17,.24,copper],
      [s*3.22,.47,9.54,.003,.003,ivory],
    ],14)
    vein([[s*2.98,.81,6.72],[s*2.72,.69,7.37],[s*2.72,.61,8.27],[s*2.94,.51,9.03]],.087)
    for(let i=0;i<4;i++){
      const x=s*(3.45-i*.12),z=6.91+i*.46
      barb([x,.22,z],[x+s*.27,.36,z-.07],[x+s*.51,.52,z-.2],.17,rust,ivory)
    }
  }

  // A walking leg has a shallow femur, a high knee and a hooked foot.
  // Local +Z runs along each bone, with one unit between its endpoints.
  for(let k=0;k<8;k++){
    b=leg+3*k
    shell(rock,[
      [0,0,-.09,.37,.41],[0,0,.12,.56,.59,rust],[0,0,.28,.48,.54,slate],
      [0,0,.69,.32,.43],[0,0,.85,.4,.44,rust],[0,0,1.03,.31,.33,black],
    ])
    vein([[0,.52,.19],[0,.49,.41],[0,.44,.64],[0,.44,.82]],.064)
    b++
    shell(rock,[
      [0,0,-.105,.24],[0,0,-.01,.56,.63,slate],[0,0,.17,.52,.62,rock],
      [0,0,.32,.41,.49,wine],[0,0,.76,.26,.31,rust],[0,0,.98,.21,.24,black],
    ])
    barb([0,.29,.18],[0,.69,.02],[0,1.04,-.29],.27,wine,copper)
    for(const s of [-1,1])vein([[s*.14,.59,.095],[s*.35,.38,.21],[s*.29,.25,.41],
      [s*.15,.24,.72]],.058)
    b++
    shell(rock,[
      [0,0,-.17,.13],[0,0,0,.29,.27,copper],[0,0,.23,.28,.24,slate],
      [0,0,.64,.16,.15],[0,0,.92,.052,.046,ivory],[0,0,1,0,0,ivory],
    ],10)
  }
  // The inner bend of the tail is protected by broad overlapping plates.
  // The hot membranes along both sides brighten progressively towards the tip.
  for(let i=0;i<lengths.length;i++){
    b=tail+i
    const d=lengths[i],w=1.02-i*.069
    dome(black,0,0,0,w*.83,w*.83,.72)
    shell(rock,[
      [0,0,-.21,w*.68,w*.64],[0,0,.04,w*.84,w*.84,rust],
      [0,0,.25,w*.93,w*.87,copper,.69],[0,0,.41,w*.96,w*.94,wine],
      [0,0,d*.53,w*1.07,w],[0,0,d*.77,w,w*.91,slate],
      [0,0,d*.91,w*.86,w*.83,rock],[0,0,d+.14,w*.61,w*.59,black],
    ],16)
    barb([0,w*.58,.44],[0,w*1.23,d*.57],[0,w*1.41,d*1.11],w*.44,rust,copper)
    for(const s of [-1,1]){
      shell(rust,[
        [s*w*.75,0,.12,.12,.12],[s*w*.94,.01,.68,w*.28,w*.48,red],
        [s*w*1.02,-.11,1.31,w*.32,w*.64,rust],[s*w*1.02,-.26,1.79,.12,.26],
        [s*w*1.17,-.35,d*1.15,.013,.02,rock],
      ])
      vein([[s*w*.88,.24,.33],[s*w*1.22,.17,.82],[s*w*1.34,-.11,1.31],
        [s*w*1.26,-.22,1.66]],.112,gold)
      barb([s*w*.42,w*.73,.56],[s*w*.77,w*.9,1.16],
        [s*w*1.13,w*.79,2.24],w*.25,slate,red)
    }
  }
  b=sting
  shell(rock,[
    [0,0,-.44,.38],[0,.03,-.05,.66,.72],[0,.09,.43,.94,.94,wine],
    [0,.14,1.11,.89,1.02,rust],[0,.19,1.64,.59,.85,copper,.74],
    [0,.06,2.06,.39,.52,gold,1.3],
  ],16)
  for(const s of [-1,1]){
    barb([s*.56,.4,.28],[s*.95,.82,.22],[s*1.28,1.24,-.99],.43,rock,red)
    barb([s*.44,-.38,.62],[s*.81,-.84,.92],[s*.58,-1.06,1.88],.31,slate,copper)
    dome(wine,s*.78,.05,.86,.34,.67,.81)
    dome(fire,s*.856,.065,.89,.333,.58,.7,1.02)
    dome(gold,s*1.03,.07,.98,.18,.39,.39,1.24)
    vein([[s*.48,.6,.08],[s*.59,.96,.91],[s*.49,.92,1.37],[s*.28,.5,2.15]],.122)
  }
  shell(fire,[
    [0,.14,1.45,.51,.59,wine,.31],[0,.23,1.95,.49,.57,red,.59],
    [0,.18,2.47,.37,.42,fire,.91],[0,-.03,2.94,.32,.36,gold,1.14],
    [0,-.49,3.41,.21,.29,gold,1.15],[0,-1.09,3.73,.136,.174,sun,1.31],
    [...needle.toArray(),.006,.009,ivory,1.4],
  ],14)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('joint',new T.Float32BufferAttribute(bind,1))
  geo.setAttribute('paint',new T.Float32BufferAttribute(finish,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.boundingSphere=new T.Sphere(V(),17)
  return geo
}

const vertexShader=`
  attribute float joint;
  attribute vec4 paint;
  uniform mat4 pose[${bones}];
  varying vec4 coat;
  varying vec3 N,P,Q;
  varying float heat;
  void main(){
    mat4 m=pose[int(joint)];
    vec4 p=modelViewMatrix*m*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    P=-p.xyz;
    Q=position;
    vec3 n=normal;
    if(joint>=${leg}.)n.z/=dot(m[2].xyz,m[2].xyz);
    N=normalMatrix*mat3(m)*n;
    coat=vec4(paint.rgb/255.,paint.a);
    heat=joint<2.||joint>${sting}. ? 0. : (joint-1.)/${sting-1}.;
  }
`
const fragmentShader=`
  varying vec4 coat;
  varying vec3 N,P,Q;
  varying float heat;
  uniform vec4 state;
  uniform float opening;
  void main(){
    vec3 n=normalize(N),v=normalize(P),key=normalize(vec3(-.46,.86,.32));
    if(dot(n,v)<0.) n=-n;
    float facing=dot(n,v);
    float rim=pow(max(0.,1.-facing),2.);
    float k=dot(key,n);
    float band=.54+.24*smoothstep(-.37,-.3,k)+.21*smoothstep(.15,.19,k)+.17*smoothstep(.64,.7,k);
    vec3 c=band*coat.rgb;
    // Fine growth grooves sit under the glossy hard skin. Cool facets above,
    // furnace bounce underneath and a narrow, dark comic-book rim.
    float shell=Q.z*35.+Q.y*7.+sin(Q.x*6.1+Q.y*8.)+sin(Q.z*11.4);
    float grooves=smoothstep(.61,.9,sin(shell))*(1.-smoothstep(.9,2.9,fwidth(shell)));
    c*=1.-grooves*.18;
    float shine=dot(reflect(-v,n),key);
    c+=vec3(.22,.25,.39)*(smoothstep(.84,.88,shine)*.58+smoothstep(.965,.98,shine));
    c+=vec3(.12,.16,.29)*smoothstep(.6,.71,n.y);
    c+=vec3(.36,.085,.012)*max(0.,-n.y);
    c+=rim*mix(vec3(.91,.31,.06),vec3(.29,.38,.62),smoothstep(-.1,.31,n.y));
    c=mix(vec3(.052,.028,.101),c,smoothstep(.015,.21,facing));
    float pulse=.96+.04*sin(state.x*4.-heat*11.);
    vec3 lit=coat.rgb*pulse*(.63+.37*smoothstep(.02,.83,facing));
    lit+=vec3(.29,.32,.26)*smoothstep(1.,1.4,coat.w)*smoothstep(.68,.98,facing);
    c=mix(c,lit,min(1.,coat.w));
    // Dark recesses and fine seams distinguish the chitin from molten cracks.
    c+=vec3(.15,.031,.001)*smoothstep(.63,.87,sin(Q.z*18.+2.7*sin(4.*Q.x)))*coat.w;
    c*=.85+.15*smoothstep(.02,.16,facing);
    float charge=state.y*smoothstep(.0,.3,heat)*max(step(.99,heat),smoothstep(heat-.36,heat+.03,state.y));
    c+=vec3(1.,.54,.14)*charge*(.12+.48*rim+.53*coat.w+.53*step(.99,heat));
    c=mix(c,vec3(1.,.91,.49),opening*clamp(1.45*rim+.85*coat.w,.0,1.));
    c=mix(c,vec3(1.,.79,.51),.66*state.z);
    c=mix(c,vec3(.115,.07,.17),state.w*.94);
    if(state.w>.52){
      float f=fract(sin(dot(floor(Q*9.),vec3(71.72,9.43,63.811)))*21465.);
      if(f<(state.w-.52)*2.1) discard;
    }
    gl_FragColor=sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
    #include <colorspace_fragment>
  }
`

export function buildScorpion(own){
  let geo=templates.get(own)
  if(!geo){
    geo=own(sculpt())
    templates.set(own,geo)
  }
  const pose=Array.from({length:bones},()=>new T.Matrix4())
  const back=pose[root],tip=V(),state=new T.Vector4(),opening={value:0}
  const material=own(new T.ShaderMaterial({
    vertexShader,fragmentShader,side:T.DoubleSide,
    uniforms:{pose:{value:pose},state:{value:state},opening},
  }))
  const o=new T.Group()
  o.add(new T.Mesh(geo,material))
  const pivot=V(),offset=V(),rotation=new T.Euler()
  function hinge(i,parent,x,y,z,rx,ry,rz){
    const m=pose[i]
    m.makeRotationFromEuler(rotation.set(rx,ry,rz,'YXZ'))
    pivot.set(x,y,z)
    m.setPosition(offset.copy(pivot).applyMatrix4(m).negate().add(pivot))
    m.premultiply(pose[parent])
  }
  const side=V(),up=V(),axis=V(),scale=V()
  function segment(i,from,to){
    axis.subVectors(to,from)
    const d=axis.length()
    axis.normalize()
    side.set(axis.z,0,-axis.x).normalize()
    up.crossVectors(axis,side)
    pose[i].makeBasis(side,up,axis).scale(scale.set(1,1,d)).setPosition(from)
  }
  const hip=V(),knee=V(),ankle=V(),toe=V()
  let step=0,walk=0,travelX=0,travelZ=0
  function animate(t,dt,{speed=0,forward=speed,strafe=0,windup=0,strike=0,raise=0,snap=0,stun=0,hurt=0,counter=0,death=0}={}){
    if(!t&&!dt)step=walk=travelX=travelZ=0
    const curl=smooth(death*1.28)
    const rest=max(smooth(stun),curl)
    const flinch=hurt*(1-rest)
    const fire=smooth(strike/.26)*(1-smooth((strike-.66)/.34))
    const recoil=fire*sin((strike-.26)*tau*5)
    const charge=smooth(strike>0?1-strike/.26:windup)
    const lift=raise>0?smooth(raise):snap>0?1-smooth((snap-.2)/.23):0
    const reach=smooth(snap/.34)*(1-smooth((snap-.33)/.115))
    const clampDown=smooth((snap-.33)/.12)*(1-smooth((snap-.58)/.42))
    state.set(t,max(sqrt(charge),fire-.25*(fire+recoil)),hurt,death)
    opening.value=counter
    const follow=1-Math.exp(-dt*13)
    walk+=(clamp(speed)-walk)*follow
    travelX+=(strafe-travelX)*follow
    travelZ+=(forward-travelZ)*follow
    step=(step+dt*(.42+2.12*walk))%1
    const breath=sin(t*2.8)*(1-.75*rest)
    back.makeRotationFromEuler(rotation.set(.027*breath-.06*lift+.078*clampDown-.09*flinch+.02*rest,
      .035*sin(t*2.1)+.07*flinch,walk*.035*sin(tau*step)+.042*flinch+.028*curl))
    back.setPosition(0,.083*breath-.11*cos(tau*step*2)*walk-.23*charge+.22*fire-.62*rest,
      -.28*charge+.53*clampDown-.18*flinch)
    hinge(head,root,0,.27,1.27,-.12*charge+.14*fire+.036*breath-.024*rest,.054*sin(t*1.89),.04*flinch)
    for(const s of [-1,1]){
      const a=claw+(s>0?5:0),wave=sin(t*2.61+s*1.1)*(1-.83*rest)
      hinge(a,root,s*1.42,-.18,1.74,.024*wave-.081*charge-.28*lift,
        s*(.064*charge+.094*lift+.09*reach-.31*clampDown+.26*rest),s*(.048*wave+.17*lift-.06*rest))
      hinge(a+1,a,s*4.09,-.41,2.46,-.034*wave-.19*lift+.13*rest,
        s*(.037*wave+.056*reach-.092*clampDown-.085*curl),-s*.09*wave)
      hinge(a+2,a+1,s*4.62,.32,4.61,.055*wave-.09*charge-.13*lift-.09*rest,
        s*(.034*wave+.047*reach+.03*clampDown),s*(.21+.15*wave+.18*charge+.47*lift))
      hinge(a+3,a+2,s*3.47,.11,5.73,.052*wave,
        -s*(.41+.059*wave+.18*charge+.35*lift+.17*reach-.42*clampDown-.22*curl),0)
      hinge(a+4,head,s*.84,.01,3.55,.09*sin(t*7.1+s)-.14*charge,0,
        s*(.09+.055*sin(t*6.4+s)+.19*fire+.21*reach))
    }
    // Propagate the cast from the base to the telson. Use absolute segment
    // pitch to preserve length and keep a stable mount for the projectile.
    pivot.set(0,-.19,-3.72)
    for(let i=0;i<=lengths.length;i++){
      const f=i/lengths.length
      const bend=i===lengths.length?-.04-.16*fire-.31*charge:
        PI+pitch[i]+charge*(.03*f-.094)+fire*(.56-.31*f)-.031*recoil
      const a=bend+.031*sin(t*2.67-3*f)+.039*walk*sin(tau*step-f*1.7)-.061*flinch
      const yaw=(.16*sin(t*1.54-2*f)+.061*sin(4*f))*(1-.67*charge-.73*fire)*(1-.87*rest)-.15*flinch
      const m=pose[tail+i]
      m.makeRotationFromEuler(rotation.set(a,yaw,-.06*sin(t*1.93-f*4)+1.25*rest,'ZXY'))
      m.setPosition(pivot)
      if(i<lengths.length)pivot.set(0,0,lengths[i]).applyMatrix4(m)
      m.premultiply(back)
    }
    tip.copy(needle).applyMatrix4(pose[sting])
    // Two interleaved tetrapods, with a small phase shift between hips.
    // Solve the knee against a planted foot, independent of body recoil.
    for(let k=0;k<8;k++){
      const i=k%4,s=k<4?-1:1
      const phase=(step+((k+(s>0?1:0))%2)*.5+.048*i)%1
      const stepLift=phase>.56?sin(PI*(phase-.56)/.44):0
      const travel=phase<.56?.28-phase:.56*(smooth((phase-.56)/.44)-.5)
      const stride=travel*13/(.42+2.12*walk)*(1-curl)
      hip.set(s*(1.62+i*.105),-.33,offsets[i]).applyMatrix4(back)
      const x=-feet[i][0],z=feet[i][1]
      toe.set(s*x*(1-.45*curl)+stride*travelX,-2.5+stepLift*.91*walk+curl*.23,z*(1-.36*curl)+stride*travelZ)
      ankle.copy(toe)
      ankle.x-=s*(.39-.78*curl)
      ankle.y+=1.17-.48*curl
      ankle.z-=(z-offsets[i])*.082
      const d=hip.distanceTo(ankle)
      const f=.51
      const span2=(x-2.14-i*.105)**2+((z-offsets[i])*.916)**2
      const rise=sqrt(max(.55,(span2+1)*.25+6.43-.25*d*d))
      axis.subVectors(ankle,hip).normalize()
      up.set(0,1,0).addScaledVector(axis,-axis.y).normalize()
      knee.lerpVectors(hip,ankle,f).addScaledVector(up,rise*(1-.33*rest-.32*curl))
      const j=leg+3*k
      segment(j,hip,knee)
      segment(j+1,knee,ankle)
      segment(j+2,ankle,toe)
    }
  }
  animate(0,0)
  return {o,animate,tip,back}
}
