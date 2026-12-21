import * as T from 'three'

// Both animals use a continuous skin. A single indexed surface carries two
// joint indices and a weight per vertex, including the stretched wing webs.
const {sin,cos,PI,pow}=Math
const V=(...p)=>new T.Vector3(...p)
const TAU=2*PI
const templates=new WeakMap()
const obsidian=0x211c37, plum=0x47223f, scale=0x73213a, blood=0xb72d36, orange=0xfa511f
const ember=0xff8323, sun=0xffde68, pearl=0xfff1be, black=0x140e25

function sculpt(dragon) {
  const vertices=[],finish=[],rig=[],faces=[],bones=[]
  function joint(parent=0,x=0,y=0,z=0){
    return bones.push({parent,pivot:V(x,y,z)})-1
  }
  const chest=joint()
  const neck=joint(chest,0,.18,1.1)
  const face=joint(neck,0,.64,dragon?3:1.73)
  const muzzle=dragon?3.5:2.24
  const jaw=joint(face,0,dragon?.77:.11,muzzle)
  const tail=[],arms=[]
  const color=new Map()
  function rgb(hex) {
    if (!color.has(hex))color.set(hex,V(hex>>16,(hex>>8)&255,hex&255).multiplyScalar(1/255))
    return color.get(hex)
  }
  function vertex(p,tint,bone,glow=0,web=0) {
    const c=typeof tint==='number'?rgb(tint):tint
    vertices.push(p.x,p.y,p.z)
    finish.push(c.x,c.y,c.z,glow)
    if(typeof bone==='number')rig.push(bone,bone,0,web)
    else rig.push(bone[0],bone[1],bone[2],web)
  }
  function bridge(start,n,wrap=true) {
    const end=wrap?n:n-1
    for(let j=0;j<end;j++){
      const a=start+j,b=start+(j+1)%n
      faces.push(a,b,a+n, b,b+n,a+n)
    }
  }
  // Parallel transport keeps the narrow cutting edges of horns and scales
  // from twisting on curved, tapering sections. Cross sections are elliptical.
  function strand(bone,tint,path,glow=0,n=8) {
    const pts=path.map(p=>V(p[0],p[1],p[2]))
    let wide
    for(let i=0;i<pts.length;i++){
      const p=pts[i],row=path[i],r=row[3],h=row[4]??r
      const dir=(pts[i+1]||p).clone().sub(pts[i-1]||p).normalize()
      if(!wide)wide=Math.abs(dir.x)<.88 ? V(1,0,0) : V(0,1,0)
      wide.addScaledVector(dir,-dir.dot(wide)).normalize()
      const high=V().crossVectors(dir,wide)
      const start=vertices.length/3
      for(let j=0;j<n;j++){
        const a=TAU*j/n
        const v=p.clone().addScaledVector(wide,cos(a)*r).addScaledVector(high,sin(a)*h)
        vertex(v,row[5]??tint,row[6]??bone,row[7]??glow)
      }
      if(i)bridge(start-n,n)
    }
  }
  function ell(b,c,x,y,z,w,h,d,glow=0,slope=0,n=10) {
    const path=[]
    for(let i=-3;i<=3;i++){
      const t=i*PI/6
      path.push([x,y+slope*sin(t),z+d*sin(t),w*cos(t),h*cos(t)])
    }
    strand(b,c,path,glow,n)
  }
  function horn(b,p,k,q,r,tint=obsidian,tip=pearl){
    const a=V(...p),m=V(...k),end=V(...q)
    strand(b,tint,[
      [...p,r*.48],[...a.lerp(m,.27).toArray(),r],[...k,r*.73,r*.76,tint===pearl?pearl:plum],
      [...m.lerp(end,.29).toArray(),r*.57,r*.52,tint===obsidian?blood:tint],
      [...m.lerp(end,.23).toArray(),r*.41,r*.4,tip],[...q,.001,.001,tip],
    ],0,7)
  }

  // Tapered rib cage, neck, ventral scutes and gaps of hot skin.
  strand(chest,obsidian,[
    [0,.14,-3.2,.25,.27],[0,.04,-2.5,.83,.79],[0,0,-1.52,1.06,1.11],
    [0,0,-.7,1.37,1.37],[0,0,.47,1.69,1.56],[0,.09,1.28,1.52,1.42],
    [0,.19,1.9,1,.98],[0,.21,2.32,.43,.36],
  ],0,18)
  if(dragon)strand(neck,plum,[
    [0,.16,.98,1.12,1.17,plum,chest],[0,.44,1.83,1.17,1.23,scale,[chest,neck,.72]],
    [0,.84,2.79,.98,1.09],[0,.99,3.64,.84,.95,obsidian,face],
  ],0,14)
  for(let i=0;i<6;i++){
    const f=i/5,z=-2.43+f*4.06,w=.65+sin(f*2)*.66
    ell(chest,i===5?orange:blood,0,-w*.91,z,w*.74,.30,.57,.38,.06)
    ell(chest,i%2?plum:scale,0,-w*.96,z+.09,w*.69,.31,.49,0,.12)
    const y=w*.92
    horn(chest,[0,y*.75,z],[0,y+.31,z-.16],[0,y+(dragon?.97:.42),z-.83],.34,scale,ember)
  }
  for(const s of [-1,1]){
    ell(chest,scale,s*1.04,.18,.37,.94,1.23,1.44,0,.32,14)
    for(let i=0;i<4;i++){
      const z=.98-i*.79,w=1.76-i*.24
      strand(chest,plum,[
        [s*w*.57,w*.68,z+.52,.17,.37],
        [s*w*.92,w*.42,z+.2,.51,.61,scale],
        [s*w*1.04,-.08,z-.18,.39,.53,plum],
        [s*w*1.13,-.55,z-.93,.007,.017,obsidian],
      ])
      strand(chest,orange,[
        [s*w*.91,w*.49,z+.48,.01],[s*(w+.22),.12,z+.17,.11,.12,ember],
        [s*(w+.16),-.38,z-.29,.07],[s*w,-.77,z-.47,.005],
      ],.86,6)
    }
  }
  // Cavities between the downward-facing scutes radiate heat from below.
  for(let i=0;i<5;i++){
    const z=1.71-.65*i, y=-1.09+.055*i
    for(const s of [-1,1]){
      const x=s*(1.36-.097*i)
      strand(chest,obsidian,[
        [x*.34,y+.74,z+.33,.17,.21],[x*.74,y+.33,z+.09,.33,.29,plum],
        [x,y,z-.49,.28,.29,scale],[x*1.21,y-.28,z-1.1,.01,.02,blood],
      ])
      strand(chest,ember,[
        [x*.62,y+.11,z+.33,.01],[x*.89,y-.12,z-.06,.087],
        [x*.98,y-.19,z-.39,.074,.06,orange],[x*1.12,y-.28,z-.84,.01]
      ],.88,6)
    }
  }
  // Segments of the descending tail are blended at their centres.
  const count=dragon?6:3
  let prev=chest
  for(let j=0;j<count;j++){
    const z=-2.17-j*1.28,y=-.12-j*.22
    const b=joint(prev,0,y,z),r=.88*(1-j/count)+.035
    tail.push(b)
    strand(b,obsidian,[
      [0,y,z+.18,r,r*.86,scale,prev],
      [0,y-.06,z-.27,r*1.03,r*.88,plum,[prev,b,.6]],
      [0,y-.18,z-.96,r*.81,r*.71,obsidian],
      [0,y-.22,z-1.34,r*.67,r*.62,blood],
    ],0,10)
    horn(b,[0,y+.33*r,z],[0,y+r,z-.43],[0,y+1.55*r,z-1.24],r*.38,plum,orange)
    for(const s of [-1,1])strand(b,orange,[
      [s*r*.93,y,z,.04,.03,orange,prev],[s*r*.98,y-.22,z-.35,.102],
      [s*r*.79,y-.37,z-.84,.037],[s*r*.54,y-.32,z-1.4,.016],
    ],.98,6)
    prev=b
  }
  // Forehead, split cheek frill, nostrils and the hinged lower jaw.
  const h=dragon?1.01:.55,z=muzzle
  const fw=dragon?1.28:1.52
  strand(face,plum,[
    [0,h,z-1.42,.56,.71],[0,h,z-.66,fw,1.24],[0,h,z+.12,fw*1.06,1.28,scale],
    [0,h-.09,z+.8,fw*.87,.93,scale],[0,h-.07,z+1.43,.71,.57,plum],
    [0,h-.15,z+1.57,.32,.39],
  ],0,16)
  const nose=dragon?2.39:1.69
  strand(face,obsidian,[
    [0,h-.26,z+.58,.82,.6],[0,h-.24,z+1.29,.84,.56,scale],
    [0,h-.3,z+nose-.25,.79,.45,plum],[0,h-.33,z+nose,.64,.37],
    [0,h-.37,z+nose+.14,.005,.002],
  ],0,12)
  const d=nose*.62
  ell(jaw,obsidian,0,h-.92,z+d,.94,.39,d+.04,0,-.12,12)
  ell(jaw,0x8c1532,0,h-.74,z+d,.8,.31,d,.43,-.13)
  ell(jaw,plum,0,h-.98,z+d,.85,.38,d+.11,0,-.16)
  ell(jaw,orange,0,h-.67,z+d-.17,.41,.27,d-.26,.66,-.14)
  ell(face,black,0,h-.72,z+.65,.88,.47,.64)
  ell(face,ember,0,h-.7,z+1.09,.6,.33,.34,1.24)
  // The centre ridge splits into two brows. Eyes are visible both head-on
  // and in profile, with a dark slit carried by the head, not a billboard.
  horn(face,[0,h+.27,z+.95],[0,h+1.21,z+.31],[0,h+1.9,z-.72],.43,blood,ember)
  for(const s of [-1,1]){
    if(dragon){
      // The crown curves backwards over the ear and hooks outside the brow.
      strand(face,obsidian,[
        [s*.59,h+.26,z+.31,.47],[s*.93,h+.85,z+.13,.54,.53,scale],
        [s*1.41,h+1.38,z-.22,.45],[s*1.71,h+1.5,z-.49,.37,.38,orange],
        [s*1.84,h+1.54,z-.59,.36,.37,black],[s*2.23,h+1.8,z-.9,.34,.32,0xd7975d],
        [s*2.57,h+2.34,z-1.45,.23,.22,pearl],[s*2.72,h+3.32,z-1.93,.003,.003,sun],
      ],0,10)
      for(let i=0;i<4;i++){
        const x=s*(.76+i*.29),y=h+.31-.25*i
        horn(face,[x*.54,y,z+.47],[x*.99,y+.66,z-.14],
          [s*(2.9+.34*i),y+1.18-.43*i,z-1.5],.4,obsidian,ember)
      }
      horn(jaw,[s*.38,h-.91,z+1.54],[s*.48,h-1.34,z+1.35],
        [s*.65,h-1.79,z+.62],.24,scale,ember)
      for(let i=0;i<3;i++){
        const x=s*(.43+.38*i),y=h+.67-.05*i
        horn(face,[x*.74,y,z+.94],[x*.92,y+.41,z+.42],
          [x*1.33,y+.97,z-.07],.26,obsidian,orange)
      }
    }
    if(!dragon){
      // Broad, deep cupped pinnae, tipped outward like the ears of a fox.
      strand(face,obsidian,[
        [s*.86,h+.35,z-.18,.41,.51],[s*1.52,h+1.35,z-.23,.74,.42],
        [s*1.99,h+2.23,z-.3,.68,.36,plum],[s*2.62,h+3.15,z-.46,.45,.2],
        [s*3.1,h+3.64,z-.36,.02,.02,ember],
      ])
      strand(face,blood,[
        [s*1.05,h+.55,z+.15,.08,.04],[s*1.6,h+1.36,z+.09,.55,.14],
        [s*2.15,h+2.39,z+.01,.34,.09,orange],[s*2.87,h+3.37,z-.15,.004,.004,ember],
      ],.44)
    }
    for(let i=0;i<3;i++){
      const y=h+.12-i*.42
      horn(face,[s*.73,y,z+.22],[s*1.3,y+.04,z-.19],
        [s*(2.35-i*.32),y+.45-i*.34,z-1.61],.42,scale,i?orange:pearl)
    }
    ell(face,black,s*.88,h+.22,z+.77,.52,.41,.42)
    if(!dragon){
      for(let i=0;i<5;i++){
        const y=h+.37-i*.28
        horn(face,[s*.92,y,z+.14],[s*1.53,y-.09,z+.02],[s*(2.34-.18*i),y-.46,z-.45],.28,obsidian,blood)
      }
      strand(face,plum,[
        [s*1.26,h+.96,z+.12,.13],[s*1.69,h+1.93,z+.28,.072],
        [s*2.1,h+2.38,z+.15,.051],[s*2.47,h+2.56,z-.04,.003]
      ])
    }
    strand(face,sun,[
      [s*.42,h+.09,z+1.19,.02],[s*.74,h+.19,z+1.14,.164,.218],
      [s*1.11,h+.34,z+.97,.191,.203],[s*1.32,h+.48,z+.61,.01,.02],
    ],1.17)
    ell(face,black,s*.88,h+.22,z+1.265,.044,.156,.071)
    strand(face,blood,[
      [s*.24,h+.11,z+1.36,.049],[s*.67,h+.46,z+1.16,.17,.18],
      [s*1.2,h+.67,z+.81,.22,.24,scale],[s*1.77,h+1.08,z+.02,.01,.03,orange],
    ])
    ell(face,black,s*.43,h-.17,z+nose-.041,.19,.12,.18)
    ell(face,orange,s*.43,h-.17,z+nose+.06,.107,.065,.103,.85)
    for(let i=0;i<4;i++){
      const zz=z+nose-.18-i*.32,x=s*(.55+.08*i)
      if(i===1){
        strand(face,pearl,[
          [x,h-.36,zz,.09],[x,h-.66,zz,.177,.2],
          [x*1.035,h-1.06,zz+.01,.11,.16],[x,h-(dragon?1.43:1.54),zz-.18,.005,.005],
        ],.34)
      }else horn(face,[x,h-.53,zz],[x,h-.76,zz+.032],[x*.97,h-.99,zz-.11],
        .104,pearl,pearl)
      if(i!==1)horn(jaw,[x,h-.92,zz-.15],[x,h-.72,zz-.16],[x*.98,h-.56,zz-.17],.076,pearl,pearl)
    }
  }
  // A fireball forms between the fangs as air is drawn into the throat.
  // Its two rings of sparks spin against each other before release.
  const focus=joint(face,0,h-1.01,z+nose+.07)
  const plume=joint(face,0,h-1.01,z+nose+.07)
  const mouth=bones[focus].pivot
  ell(focus,pearl,...mouth.toArray(),.42,.37,.46,1.63,0,14)
  for(let i=0;i<14;i++){
    const a=i*TAU/14,b=i%2?plume:focus
    const x=cos(a),y=sin(a),r=.45+(i%5)*.094
    const p=mouth.clone().add(V(x*r,y*r,.46*sin(3*a)))
    strand(b,i%2?ember:sun,[
      [p.x-.19*y,p.y+.19*x,p.z-.2,.012],[p.x,p.y,p.z,.067],
      [p.x+.13*y,p.y-.13*x,p.z+.07,.018],
    ],1.23,5)
  }
  // Each wing has a humerus, an elbow angled back into the slipstream,
  // a long radius and four curved digits. Adjacent panels share their ribs.
  for(const s of [-1,1]){
    const shoulder=joint(chest,s*1.15,.46,.85)
    const elbow=joint(shoulder,s*3.1,1.08,-.46)
    const wrist=joint(elbow,s*5.52,2.28,1.12)
    const hip=joint(chest,s*.86,-.42,-1.41)
    const hand=joint(chest,s*1.29,-.31,1.09)
    arms.push({s,shoulder,elbow,wrist,hip,hand})
    const w=V(s*5.52,2.28,1.12)
    const tips=[
      V(s*.67,-.32,-2.15),V(s*3.31,-1.79,-4.36),V(s*6.37,-1.39,-4.92),
      V(s*8.86,-.66,-3.24),V(s*10.26,dragon?2.82:1.34,-.99),
    ]
    function digit(i,f){
      const v=w.clone().lerp(tips[i],f)
      v.y+=sin(PI*f)*(.43+.16*i)
      v.x+=s*sin(PI*f)*(i===0?-.42:.35)
      v.z+=sin(f*PI)*(i===4?.91:.16)
      return v
    }
    const weight=(i,f)=>[wrist,i<1?chest:elbow,f*Math.max(0,1-i*.66)]
    for(let i=0;i<5;i++){
      const shaft=[]
      for(let k=0;k<=8;k++){
        const f=k/8,p=digit(i,f),r=(i===4?.248:.14)*(1-f*.67)
        shaft.push([...p.toArray(),r,r,f<.87?obsidian:orange,weight(i,f),f<.87?0:.72])
      }
      strand(wrist,obsidian,shaft,0,7)
      if(!i)continue
      const width=10
      for(let j=0;j<=11;j++){
        const f=j/11,start=vertices.length/3
        const a=digit(i-1,f),b=digit(i,f)
        for(let k=0;k<=width;k++){
          const u=k/width,p=a.clone().lerp(b,u)
          const bow=sin(PI*u)
          p.lerp(w,.17*bow*pow(f,3))
          p.y+=.28*bow*sin(f*PI)
          const edge=pow(bow,.53)
          const heat=pow(f,1.8)
          const c=rgb(dragon?0x6a1837:0x701640).clone().lerp(rgb(orange),.14*edge+heat*.86)
          c.lerp(rgb(sun),Math.max(0,(heat-.73)*2.7))
          const jnt=weight(i-1+u,f)
          vertex(p,c,jnt,.28+.67*heat,.2+.8*edge)
        }
        if(j)bridge(start-width-1,width+1,false)
      }
    }
    // Fill the small triangular panel that joins the elbow to the torso.
    const width=7
    for(let j=0;j<=9;j++){
      const f=j/9,start=vertices.length/3
      const p=digit(0,f)
      const k=f<.52?w.clone().lerp(V(s*3.1,1.08,-.46),f/.52):
        V(s*3.1,1.08,-.46).lerp(V(s*.97,.36,.37),(f-.52)/.48)
      for(let i=0;i<=width;i++){
        const u=i/width,v=p.clone().lerp(k,u)
        v.y-=.24*sin(u*PI)*f
        vertex(v,scale,u<.5?weight(0,f):[elbow,chest,Math.max(0,2*f-1)],.42,.58)
      }
      if(j)bridge(start-width-1,width+1,false)
    }
    if(dragon){
      for(let i=0;i<3;i++){
        const x=s*(3.61+.69*i),z=.03+i*.43
        horn(elbow,[x,1.39+i*.24,z],[x,2.09+i*.2,z-.18],
          [x+s*(.18+.16*i),2.59+.39*i,z-.71],.27,plum,ember)
      }
      for(let i=0;i<3;i++){
        const y=.63+i*.25,x=s*(1.51+i*.38)
        horn(shoulder,[x,y,.79],[x+s*.28,y+.39,.83],
          [x+s*.66,y+1.18,.12],.36,obsidian,orange)
      }
    }
    strand(shoulder,plum,[
      [s*.88,.27,.88,.57,.6,plum,chest],[s*1.83,.54,.67,.71,.72,scale,[chest,shoulder,.76]],
      [s*2.51,.83,.07,.53,.53],[s*3.11,1.09,-.48,.36,.38,obsidian],
    ],0,11)
    strand(elbow,obsidian,[
      [s*3.11,1.09,-.48,.36,.38,obsidian,shoulder],[s*3.51,1.51,-.26,.47,.49,plum],
      [s*4.33,1.88,.27,.37,.42,scale],[s*5.41,2.32,1.1,.27,.34],
    ],0,11)
    strand(elbow,ember,[
      [s*3.15,1.33,-.22,.025],[s*3.48,1.61,.16,.12],[s*4.09,1.94,.64,.11],
      [s*5.23,2.37,1.3,.04],
    ],.96,6)
    ell(wrist,plum,w.x,w.y,w.z,.46,.47,.55)
    horn(wrist,[w.x,w.y,w.z],[s*5.78,2.9,1.33],[s*5.61,3.67,1.04],.27,blood,pearl)
    horn(elbow,[s*3.03,1.03,-.42],[s*3.23,1.51,-.76],[s*3.69,1.89,-1.45],.29,blood,ember)

    // A wyvern carries two hind feet and a pair of much shorter grasping
    // claws. In the smaller animal its forelimbs are entirely wing.
    for(const front of dragon?[false,true]:[false]){
      const leg=front?hand:hip,zz=front?2:-1.98,x=s*(front?1.59:1.01)
      strand(leg,plum,[
        [x*.74,-.21,zz+.03,.49,.6,plum,chest],
        [x,-.97,zz+(front?-.55:.51),.63,.55,scale,[chest,leg,.86]],
        [x*1.16,-1.63,zz+(front?-.46:.22),.31,.39],
        [x*1.1,-2.35,zz+(front?.24:-.65),.34,.29,obsidian],
        [x*1.13,-2.54,zz+(front?.41:-.79),.31,.22,blood],
      ],0,10)
      const end=zz+(front?.4:-.8)
      for(let i=-1;i<2;i++){
        const digit=x*1.1+i*.23
        horn(leg,[digit,-2.42,end],[digit+i*.17,-2.64,end+.48],
          [digit+i*.22,-3.06,end+.66],.15,pearl,pearl)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('coat',new T.Float32BufferAttribute(finish,4))
  geo.setAttribute('joint',new T.Float32BufferAttribute(rig,4))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  geo.boundingSphere=new T.Sphere(V(),14)
  return {geo,bones,chest,neck,face,jaw,tail,arms,focus,plume}
}

const vert=`
  attribute vec4 joint,coat;
  uniform mat4 bones[24];
  varying vec4 tint;
  varying vec3 N,P,Q;
  varying float web;
  void main(){
    mat4 skin=bones[int(joint.x)]*(1.-joint.z)+bones[int(joint.y)]*joint.z;
    vec4 v=modelViewMatrix*skin*vec4(position,1.);
    gl_Position=projectionMatrix*v;
    tint=coat;
    N=normalMatrix*mat3(skin)*normal;
    P=-v.xyz;
    Q=position;
    web=joint.w;
  }
`
const frag=`
  uniform vec4 flash;
  uniform float opening;
  varying vec4 tint;
  varying vec3 N,P,Q;
  varying float web;
  void main() {
    float time=flash.x,hot=flash.y,hurt=flash.z,death=flash.w;
    vec3 v=normalize(P),n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    float edge=pow(1.-max(0.,dot(n,v)),2.);
    vec3 l=normalize(vec3(-.41,.86,.3));
    float k=dot(n,l);
    vec3 c=tint.rgb*(.57+.22*smoothstep(-.34,-.28,k)+.24*smoothstep(.26,.3,k)+.17*smoothstep(.73,.77,k));
    c+=vec3(.15,.18,.37)*smoothstep(.78,.91,dot(reflect(-v,n),l));
    c+=vec3(.2,.09,.031)*max(0.,-n.y);
    c+=edge*vec3(.57,.35,.21);
    float bands=sin(Q.z*6.+abs(Q.x)*3.6+sin(Q.y*5.)*1.2);
    if(web>.01){
      float veins=abs(sin(Q.x*2.7+Q.z*4.+sin(Q.z*5.)*.66));
      float fire=sin(Q.x*3.-Q.z*3.6+time*3.);
      c=mix(c,tint.rgb,.35);
      c+=vec3(.197,.086,.041)*web*(.34+.46*bands+.1*fire+.21*smoothstep(.83,.94,veins));
      c*=.55+.45*web;
      float feather=abs(sin(3.51*Q.z+.79*Q.y+sin(3.6*abs(Q.x)))+.43*sin(7.12*Q.z+Q.y));
      c+=vec3(.22,.094,.03)*smoothstep(1.01,1.32,feather);
    }else{
      vec2 scales=vec2((Q.x+.71*Q.y)*3.,Q.z*3.3);
      scales.x+=.5*mod(floor(scales.y),2.);
      float cut=fract(scales.y)-abs(fract(scales.x)-.5)*.34;
      c*=.86+.14*smoothstep(-.02,.12,cut);
    }
    float pulse=.07*sin(4.*time+Q.z*2.7);
    c=mix(c,tint.rgb+vec3(.22,.12,.02)*(.47+pulse),min(1.,tint.w));
    c+=vec3(.94,.61,.15)*hot*(.04+1.46*tint.w+.32*edge+.24*web)*(web>.0?.48:1.);
    if(tint.w>1.5){
      c=mix(vec3(1.,.96,.69),vec3(1.,.42,.05),edge*.79);
    }
    if(opening>0.){
      float light=clamp(edge*1.65+tint.w+.25*web*smoothstep(.22,.9,bands),0.,1.);
      c=mix(c,vec3(1.,.79,.15)+.27*light,light*opening);
    }
    c=mix(c,vec3(1.,.79,.52),hurt*.69);
    float ash=clamp(death*1.65-.44,0.,1.);
    c=mix(c,vec3(.12,.08,.17),ash);
    vec3 s=floor(Q*11.);
    float crumble=fract(sin(dot(s,vec3(92.18,89.57,33.19)))*17364.4);
    if(ash>crumble)discard;
    gl_FragColor=sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
    #include <colorspace_fragment>
  }
`

export function buildCreature(large,own) {
  let cache=templates.get(own)
  if(!cache)templates.set(own,cache={})
  if(!cache[large]){
    cache[large]=sculpt(large)
    own(cache[large].geo)
  }
  const {geo,bones,chest,neck,face,jaw,arms,tail,focus,plume}=cache[large]
  const matrices=Array.from({length:24},()=>new T.Matrix4())
  const flash=new T.Vector4()
  const mat=own(new T.ShaderMaterial({
    vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,
    uniforms:{bones:{value:matrices},flash:{value:flash},opening:{value:0}},
  }))
  const o=new T.Group(),skin=new T.Mesh(geo,mat)
  if(!large)skin.scale.set(.447,.369,.465)
  o.add(skin)
  const euler=new T.Euler(),temp=V()
  function bend(i,x,y,z){
    const {parent,pivot:p}=bones[i],m=matrices[i]
    m.makeRotationFromEuler(euler.set(x,y,z,'YXZ'))
    m.setPosition(temp.copy(p).applyMatrix4(m).negate().add(p))
    if(i!==chest)m.premultiply(matrices[parent])
  }
  const size=V(),mouth=V()
  function kindle(bone,angle,r,forward){
    const p=bones[bone].pivot,m=matrices[bone]
    m.makeRotationZ(angle).scale(size.setScalar(Math.max(.001,r)))
    m.setPosition(temp.copy(p).applyMatrix4(m).negate().add(p))
    m.elements[14]+=forward
    m.premultiply(matrices[face])
  }
  let extra=0
  function animate(t,dt,{windup=0,strike=0,hurt=0,death=0,speed=0,bank=0,counter=0}={}){
    mat.uniforms.opening.value=counter
    // Preserve the last pose of the intake on the first strike frame,
    // then sweep the wrists back as the head moves into the lunge.
    const release=strike>0?Math.min(1,strike/.28):0
    const drive=release*release*(3-2*release)
    if(strike>0)windup=1-drive
    const rate=large?4.8:9.6
    extra=(extra+dt*rate*(.27*speed+.26*windup))%TAU
    const wing=t*rate+extra
    const attack=strike>0?drive*(1-pow(Math.max(0,(strike-.39)/.61),2)):0
    const flare=windup*windup,fold=.77*death+.54*attack
    const beat=sin(wing),amplitude=(1-.64*windup)*(1-death)
    flash.set(t,Math.max(flare,attack),hurt,death)
    bend(chest,-.085+.067*beat-.16*flare+.22*attack-.2*hurt+death*.63,
      .033*sin(wing*.47),.043*cos(wing*.5)+.18*hurt+death*1.66)
    matrices[chest].setPosition(0,.23*cos(wing)-.6*death,-.41*flare+.47*attack)
    bend(neck,-.01-.14*flare+.08*attack,.08*sin(wing*.41),0)
    bend(face,.17+.032*beat-.05*flare-.25*attack+.29*hurt,.11*sin(wing*.47),-.13*hurt)
    bend(jaw,.054+.04*sin(wing+.87)+.32*windup+.36*attack+.3*death,0,0)
    const fire=windup*(1-death)
    // Local attachment point shared with the breath effect, independent
    // of the billowing wing tips and of the critter's world-space scale.
    mouth.copy(bones[focus].pivot).applyMatrix4(matrices[face]).multiply(skin.scale)
    kindle(focus,t*8,fire*(.94+.07*sin(t*24)),drive*.68)
    kindle(plume,-t*6,fire*(1.13+.14*cos(t*17)),drive*.62)
    for(const {s,shoulder,elbow,wrist,hip,hand} of arms){
      bend(shoulder,-.11*beat,s*(fold+.09*speed)+bank*.26,
        s*(.32*amplitude*beat+.31*flare-.43*death)+.21*bank)
      bend(elbow,.14*sin(wing-.83),-s*(.1+.24*fold),
        s*(.22*amplitude*sin(wing-.68)+.08*windup))
      bend(wrist,-.16*cos(wing),s*(fold+.11*cos(wing)),
        s*(.21*amplitude*sin(wing-1.27)-.11*flare-.57*death))
      bend(hip,.27+.12*cos(wing+.86*s)+.31*speed-.42*attack,0,s*.16)
      bend(hand,.19+.1*sin(wing)-.86*attack,0,s*(.14+.45*windup))
    }
    for(const [i,b] of tail.entries()){
      bend(b,.11*sin(wing-.81*i)+.036+.1*attack,.17*sin(wing*.55-i*.71)-bank*.13,.04*sin(wing-i))
    }
  }
  animate(0,0)
  return {o,animate,mouth}
}
