import * as T from 'three'

const { sin, cos, PI, abs, max, min } = Math
const tau = 2 * PI
const V = (...p) => new T.Vector3(...p)
const mix = (a,b,t) => a + (b-a)*t
const clamp = f => max(0,min(1,f))
const ink=0x08142a, slate=0x173354, blue=0x255675, violet=0x62418d, pearl=0xa8f6eb
const aqua=0x40eee9, coral=0xff4830, yellow=0xffb138, bone=0xffedbb, wine=0x49132e
const templates=new WeakMap()

// Build one indexed surface per animal. joint 0..1 blends the chin into
// the cranium, 2 is the pectoral fin and 3 is the flexible lure. All pieces
// in the tail, down to its thin spines, share the same travelling wave.
function anatomy() {
  const xyz=[],coat=[],joints=[],indices=[]
  function patch(cols,rows,fn,color,light=0,joint=0,wrap=false){
    const start=xyz.length/3, stride=wrap?cols:cols+1
    for(let y=0;y<=rows;y++)for(let x=0;x<stride;x++){
      const u=x/cols,v=y/rows
      const p=fn(u,v)
      xyz.push(p.x,p.y,p.z)
      const c=typeof color==='function'?color(u,v):color
      coat.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,light)
      joints.push(typeof joint==='function'?joint(u,v):joint)
      if(y===rows||x===cols)continue
      const a=start+y*stride+x,b=start+y*stride+(x+1)%stride
      indices.push(a,b,b+stride,a,b+stride,a+stride)
    }
  }
  function bead(c,p,r,light=0,joint=0,tilt=0,n=10) {
    patch(n,Math.ceil(n*.6),(u,v)=>{
      const x=r[0]*cos(tau*u)*sin(v*PI),y=r[1]*cos(v*PI)
      return V(p[0]+x*cos(tilt)-y*sin(tilt),p[1]+x*sin(tilt)+y*cos(tilt),p[2]+r[2]*sin(tau*u)*sin(v*PI))
    },c,light,joint,true)
  }
  // Sweep a tapered strip of tissue, parallel transporting its frame so
  // curved filaments and jaws have no sudden change of twist at the apex.
  function strand(c,controls,r,tip=r,light=0,joint=0,n=6,steps=controls.length*2){
    const curve=new T.CatmullRomCurve3(controls.map(p=>V(...p)))
    const sections=[]
    let right
    for(let i=0;i<=steps;i++){
      const v=i/steps
      const tangent=curve.getTangent(v)
      right??=abs(tangent.x)>.8?V(0,1,0):V(1,0,0)
      const up=V().crossVectors(tangent,right).normalize()
      right=V().crossVectors(up,tangent).normalize()
      sections.push([curve.getPoint(v),right,up,mix(r,tip,v)])
    }
    patch(n,steps,(u,v)=>{
      const [p,x,y,d]=sections[Math.round(v*steps)]
      return p.clone().addScaledVector(x,d*cos(u*tau)).addScaledVector(y,d*sin(u*tau))
    },c,light,joint,true)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('coat',new T.Float32BufferAttribute(coat,4))
    g.setAttribute('joint',new T.Float32BufferAttribute(joints,1))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.boundingSphere.radius*=1.3
    return g
  }
  return { patch,bead,strand,finish }
}

// A cinched waist flares into a forked caudal fin. Web and rays use exactly
// the same local profile so the membrane remains attached while turning.
function fan({patch,strand}, edge, ribs, steps, joint, color=violet) {
  patch(steps,ribs*3,edge,(u,v)=>u<.14?slate:u>.93?aqua:cos(v*tau*ribs)>.2?blue:color,-.5,joint)
  for(let i=0;i<=ribs;i++) {
    const path=Array.from({length:5},(_,k)=>edge(k*.25,i/ribs).toArray())
    strand(i%3===0?aqua:ink,path,.065,.016,i%3===0?.56:0,joint,5,6)
  }
}

function eye({bead},s,x,y,z,r){
  const lens=(c,k,w,h,d,light=0,dx=0,dy=0)=>{
    bead(c,[s*(x+dx*r),y+dy*r,z+r*k],[r*w,r*h,r*d],light,0,.32*s,16)
  }
  lens(ink,0,1.34,.96,.65)
  lens(coral,.24,1.05,.58,.57,1.08)
  lens(yellow,.46,.61,.46,.45,1.34)
  lens(ink,.65,.12,.49,.34)
  lens(0xfffee6,.88,.12,.092,.1,1.5,-.21,.16)
}

function angler(body){
  const {patch,bead,strand}=body
  // Each cross-section defines the top of the skull and the bottom of
  // the throat separately. The front edge doubles as the hoop of the lips.
  const sections=[
    [2.42,2.75,-.57,1.25,-1.22,2.46], [2.14,2.98,-.52,1.89,-1.72,2.21],
    [1.40,3.32,-.32,2.77,-2.42,1.86], [.23,3.52,.10,3.22,-2.83,1.52],
    [-1.45,3.21,.19,3.12,-2.69,.75], [-3.1,2.33,.2,2.24,-1.94,.33],
    [-4.65,1.18,.1,1.08,-.91,.18], [-6.21,.49,0,.59,-.5,.12],
    [-7.34,.02,.03,.04,.02,0],
  ]
  const shell=(a,v)=>{
    const f=v*(sections.length-1),i=min(sections.length-2,Math.floor(f)),w=f-i
    const [z,r,y,top,bottom,b]=sections[i].map((k,j)=>mix(k,sections[i+1][j],w))
    const h=cos(a)
    return V(sin(a)*r,y+abs(h)*((h>=0?top:bottom)-y),z+b*h*h)
  }
  const jaw=(u,v)=>clamp(-cos(tau*u)*3)*clamp(1-v*2.8)
  patch(48,24,(u,v)=>shell(tau*u,v),(u,v)=>{
    const h=cos(tau*u)
    return h<-.75?0x6287a0:h<-.25?0x444779:h<.24?slate:h<.75?blue:v>.68?slate:0x283450
  },-1,jaw,true)

  // The gaping mouth is a concave funnel, with concentric folds behind
  // two interlocking rows of hooked teeth. Lower teeth travel with the jaw.
  const throat=(a,v)=>{
    const p=shell(a,0)
    return p.lerp(V(0,-.18,1.07),v)
  }
  patch(48,12,(u,v)=>throat(tau*u,v),(u,v)=>v<.13?0xb4314b:v>.56?0x1e0b28:wine,0,
    (u,v)=>jaw(u,0)*(1-v),true)
  for(const top of [true,false]){
    const profile=(v,u)=>throat((top?0:PI)+PI*(u-.5),v).toArray()
    for(const v of [0,.19,.43,.64]){
      const points=Array.from({length:15},(_,i)=>profile(v,i/14))
      const radius=v===0?.20:.069
      strand(v===0?0x8d4259:0x791e3f,points,radius,radius,0,top?0:1-v,8,30)
    }
    for(let i=-8;i<=8;i++){
      const u=(top?i:i+.48)/18+.5
      const p=V(...profile(0,u)),h=top?-1:1
      const length=(1.25+.21*cos(i*2.22)-.39*(i%2)**2+(abs(i)===4?.63:0))*(.44+.56*sin(PI*u))
      const r=.143-.031*abs(i%2)
      const q=p.clone().add(V(-.05*p.x,h*.38*length,.06))
      const tip=p.clone().add(V(-.13*p.x,h*length,top?-.3:.26))
      strand(bone,[p.toArray(),q.toArray(),tip.toArray()],r,.009,.22,top?0:1,7,5)
    }
  }
  bead(0xc63e62,[0,-.88,3.12],[1.37,.33,1.24],.23,1,0,16)
  for(const s of [-1,1]){
    // Armoured brows, heavy lifting muscle, ears and luminescent gill slits.
    bead(slate,[s*1.82,1.38,3.09],[1.36,.94,.81],-1,0,s*.62,18)
    eye(body,s,1.85,1.35,3.83,.62)
    strand(ink,[[s*.31,1.48,4.18],[s*1.83,1.89,4.04],[s*2.82,2.46,2.83],[s*3.26,3.04,1.19]],.41,.015,0)
    strand(aqua,[[s*.093,1.42,4.27],[s*1.87,2.01,4.29],[s*2.86,2.52,2.98],[s*3.24,2.99,1.56]],.083,.013,.78)
    for(let j=0;j<3;j++) {
      const y=1.46+j*.18,z=4.78-.25*j
      strand(blue,[[s*.04,y-.36,z-.19],[s*.56,y,z],[s*1.25,y+.54,z-.51]],
        .035,.115,-1)
    }
    for(let i=0;i<3;i++){
      const x=s*(2.5+.2*i),y=1.27-.29*i,z=3.18-.33*i
      bead(ink,[x,y,z],[.29,.26,.22])
      bead(yellow,[x,y,z+.12],[.18,.15,.19],1.28)
    }
    for(let j=0;j<4;j++){
      const f=j*.056
      const line=[[.28,.245],[.65,.25],[1.12,.233],[1.68,.213],[2.16,.21]].map(([a,v])=>{
        const p=shell(s*a,v+f)
        p.x+=s*.04
        return p.toArray()
      })
      strand(ink,line,.1,.22)
      strand(j%2?coral:aqua,line.map(([x,y,z],k)=>[x+s*.142,y+.04,z+.085+k*.008]),.038,.09,1.33)
      const p=line[1]
      strand(blue,[p,[p[0]+s*.28,p[1]+.44,p[2]-.49],[p[0]+s*.39,p[1]+.65,p[2]-1.18]],.23,.018,-1)
    }
    for(let i=0;i<14;i++){
      const p=shell(s*(1.49+.13*cos(.72*i)),.48+.029*i)
      bead(i%4===0?pearl:aqua,p.toArray(),[.106,.095,.089],.98)
    }
    fan(body,(u,v)=>{
      const h=v*(PI+.55)-1.19
      return V(s*(2.38+u*(2.33+.74*cos(h)+.14*cos(v*tau*7))),
        -.56+u*(2.22*sin(h)+.23*sin(PI*u)),-1.36+2.08*v-u*(2.31-1.76*v))
    },8,7,2)
    // Whiskers sweep back and flare out below the mandible.
    for(let i=0;i<3;i++){
      const path=[[s*2.39,-1.1,3.05],[s*3.13,-1.55,2.61],[s*(3.5+.34*i),-2.15,1.38],[s*(3.27+.68*i),-2.92+.3*i,-.58]]
      strand(violet,path,.15,.025,0,.38)
      bead(coral,path[3],[.11,.11,.11],1.4,.38)
    }
  }
  // A frilled dorsal crest and deeply split tail.
  fan(body,(u,v)=>{
    const z=2.25-7.11*v
    const y=3.28-3.15*v*v
    return V(0,y-.46+u*(.67+1.16*sin(PI*v)+.19*cos(8*tau*v)),z-u*(1.31+.47*v))
  },7,8,0)
  fan(body,(u,v)=>{
    const e=2*v-1
    return V(.27*sin(u*PI),e*(.32+1.96*u),-5.82-u*(1.8+1.74*abs(e)+.1*cos(8*tau*v)))
  },8,8,0)
  // The lure bends at its root and the luminous bulb lags its swing.
  const stalk=[[0,2.58,2.84],[0,4.38,2.75],[0,5.52,4.05],[0,5.31,5.54],[0,4.18,6.12]]
  strand(ink,stalk,.21,.11,0,3,10,25)
  strand(aqua,stalk.map(([x,y,z])=>[x+.04,y+.07,z+.113]),.089,.049,1.28,3,8,25)
  bead(0x19517a,[0,4.05,6.12],[.56,.45,.49],0,3,0,16)
  bead(aqua,[0,3.77,6.12],[.48,.6,.49],1.72,3,0,20)
  bead(0xfffee6,[0,3.72,6.36],[.31,.43,.32],1.77,3)
}

function manta(body){
  const {patch,bead,strand}=body
  // One continuous skin crosses the spine. A thick, swept leading edge
  // narrows into a scalloped trailing edge with alternating sweeps of pigment.
  function wing(s,u,v,bottom=false){
    const lead=1.12+1.39*(1-u)**.58-.83*cos(u*PI*.41)-u*1.44
    const trail=-1.63+.54*sin(PI*u*1.1)+.13*cos(4*PI*u)-.22*u
    const width=1-u**5
    const z=mix(lead,trail,v*width)
    const depth=.34*(1-u)**.55+.61*(1-u)**4
    const h=sin(PI*v)**.71*depth*width
    return V(s*4.55*u,(bottom?-.74:1)*h+.39*sin(u*PI*1.45)+.23*u+.13*sin(PI*v)*u,z)
  }
  for(const s of [-1,1]){
    for(const bottom of [true,false]){
      patch(26,14,(u,v)=>wing(s,u,v,bottom),(u,v)=>{
        if(v<.055||u>.94)return aqua
        if(v>.87)return violet
        if(bottom)return u<.27?0x84b6c8:0x305479
        if(u<.29)return 0x17315c
        return sin(u*12+3.8*v)>.14?0x234385:0x503779
      },-1,2)
      for(let i=0;i<3;i++){
        const glow=Array.from({length:10},(_,j)=>{
          const u=.22+.081*j
          const q=wing(s,u,.072+i*.29*(1-u)+.059*sin(6*u+i*.4),bottom)
          q.y+=(bottom?-1:1)*.026
          return q.toArray()
        })
        strand(i===1?violet:aqua,glow,i?.025:.059,.013,i===1?.2:1.07,2,5,14)
      }
    }
    for(let i=0;i<12;i++){
      const p=wing(s,.26+.055*i,.66+.066*sin(2.3*i))
      const r=.055+.018*cos(1.1*i)
      bead(i%3?pearl:yellow,p.toArray(),[r,r,r],1.18,2,0,6)
    }
    for(let i=0;i<4;i++){
      const gill=[[s*.17,-.45,1.08-.23*i],[s*.56,-.525,.98-.23*i],[s*1.07,-.24,.78-.22*i]]
      strand(ink,gill,.072,.036)
      strand(coral,gill.map(([x,y,z])=>[x,y-.044,z+.019]),.039,.023,1.09)
    }
    bead(slate,[s*.79,.21,1.23],[.65,.43,.51],-1,0,s*.3,12)
    eye(body,s,.87,.25,1.61,.28)
    const feeler=[[s*1.1,.2,1.2],[s*1.31,.025,1.96],[s*1.32,-.13,2.31],[s*1.13,-.27,2.64],[s*.81,-.32,2.85]]
    strand(blue,feeler,.26,.029,0,0,9,13)
    strand(aqua,feeler.map(([x,y,z],i)=>[x+s*(.16-.037*i),y,z+.096]),.085,.019,1.27)
    strand(aqua,[[s*.12,.21,1.73],[s*.87,.47,1.81],[s*1.16,.55,1.51],[s*1.64,.48,1.19]],.068,.014,.96)
    for(let j=0;j<3;j++){
      const x=.32+.129*j
      strand(blue,[[s*x,.46,1.17],[s*(x+.16),.66,.52],[s*(x+.07),.82+.051*j,-.72-.31*j]],.085,.01,-1)
    }
  }
  // Underslung jaw, small fangs, dorsal blade and an articulated whip tail.
  bead(blue,[0,.11,1.25],[.87,.44,.61],-1,0,0,16)
  bead(ink,[0,-.14,1.46],[.81,.28,.47],0,.5,0,14)
  bead(0x6494be,[0,-.36,1.47],[.82,.18,.45],0,1,0,14)
  for(let i=-4;i<=4;i++){
    const f=i/5
    const z=1.92-.18*f*f, long=abs(i)===3
    strand(bone,[[.78*f,.052,z],[.76*f,-.113,z+.033],[.67*f,long?-.34:-.15-.068*sin(i*1.6),z-.016]],long?.083:.054,.005,.22,0,5,4)
    if(i<4)strand(bone,[[.78*f+.057,-.31,z-.046],[.65*f+.045,-.21+.064*cos(i),z+.023]],.049,.004,.22,1,5,2)
  }
  strand(slate,[[0,.1,.3],[0,.07,-1.25],[0,.26,-2.82],[0,.19,-4.23]],.32,.034,0,0,8,22)
  strand(aqua,[[0,.35,-1.2],[0,.38,-2.48],[0,.29,-3.17],[0,.19,-4.23]],.055,.024,1.16)
  for(const s of [-1,1]){
    patch(10,4,(u,v)=>V(s*(.056+.21*v),.43-.46*u+v*sin(PI*u)*.77,.44-2.04*u-.39*v),blue,-1)
    strand(ink,[[0,.25,-3.26],[s*.168,.31,-3.63],[0,.1,-4.46]],.1,.01)
  }
}

function skin(large, pose, swim) {
  return new T.ShaderMaterial({
    uniforms:{ pose, swim },
    defines:large?{ ANGLER:1 }:{},
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 coat;
      attribute float joint;
      uniform vec4 pose;
      uniform vec4 swim;
      varying vec4 paint;
      varying vec3 N,V,P;
      mat2 rot(float a){
        return mat2(cos(a),sin(a),-sin(a),cos(a));
      }
      void main(){
        float wind=pose.x,snap=pose.y,dead=pose.w;
        float beat=swim.x,live=1.-dead;
        vec3 p=position,n=normal;
        #ifdef ANGLER
          vec2 pivot=vec2(-.57,2.42);
          float amount=smoothstep(3.65,8.,-p.z);
          float lengthFactor=.84;
        #else
          vec2 pivot=vec2(-.073,1.04);
          float amount=smoothstep(1.02,4.25,-p.z);
          float lengthFactor=1.72;
        #endif
        if(joint>2.5){
          float weight=smoothstep(2.72,4.67,p.y+.32*(p.z-2.66));
          float swing=weight*(.18*sin(beat*.72-p.y*.43)*live+.21*wind-.18*snap+.58*dead);
          p.yz=rot(swing)*(p.yz-vec2(2.68,2.79))+vec2(2.68,2.79);
          n.yz=rot(swing)*n.yz;
          p.x+=weight*(.44*sin(beat*.61+p.z*.6)+.46*dead);
        }else if(joint>1.5){
          float side=sign(p.x);
          #ifdef ANGLER
            float base=side*2.47;
            float weight=smoothstep(2.49,5.48,abs(p.x));
            float angle=side*(.22*sin(beat-weight*1.7+p.z*.42)*live+.43*wind-.67*snap-.83*dead);
            p.z+=.91*weight*(wind-snap);
          #else
            float base=side*.76;
            float weight=clamp((abs(p.x)-.76)/3.8,0.,1.);
            float angle=side*weight*(.58*sin(beat-weight*1.81+p.z*.24)*live+.49*wind-.82*snap-.74*dead);
            p.z-=weight*weight*(.8*snap+.36*wind);
          #endif
          p.xy=rot(angle)*(p.xy-vec2(base,0.))+vec2(base,0.);
          n.xy=rot(angle)*n.xy;
        }else if(joint>0.){
          float breathe=(.087+.062*sin(beat*.62))*live;
          float angle=joint*(breathe+.97*wind+.85*snap+.4*dead);
          p.yz=rot(angle)*(p.yz-pivot)+pivot;
          n.yz=rot(angle)*n.yz;
        }
        float wave=beat+p.z*lengthFactor;
        float tail=amount*(.75+.53*swim.y+wind*.32)*live;
        // The spine bends toward the outside of the turn and the fin
        // trails it. Keep the head and attached lure on the turning axis.
        p.x+=tail*sin(wave)+1.72*swim.z*amount*amount;
        n.z+=n.x*swim.z*amount*.54;
        p.y+=amount*(.17*sin(wave*.61)-dead*.78);
        n.z-=n.x*tail*lengthFactor*cos(wave);
        vec4 w=modelMatrix*vec4(p,1.);
        paint=coat; N=mat3(modelMatrix)*n;
        P=position; V=cameraPosition-w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform vec4 pose;
      uniform vec4 swim;
      varying vec4 paint;
      varying vec3 N,V,P;
      void main(){
        vec3 eye=normalize(V);
        vec3 n=normalize(N);
        if(dot(eye,n)<0.)n=-n;
        float key=dot(n,normalize(vec3(-.52,.78,.36)));
        float band=.56+.2*smoothstep(-.27,-.22,key)+.29*smoothstep(.20,.27,key)+.11*smoothstep(.76,.81,key);
        float rim=pow(max(0.,1.-dot(eye,n)),2.8);
        vec3 reflection=reflect(-eye,n);
        float glint=pow(max(0.,1.-abs(reflection.y-.45)),21.);
        vec3 c=paint.rgb*band;
        if(paint.a<0.){
          // Pearlescent skin, aqueous caustics, and staggered scale rows.
          vec2 uv=vec2(P.z*3.1,(P.y+.52*abs(P.x))*4.);
          uv.x+=step(.5,fract(.5*floor(uv.y)))*.5;
          vec2 q=fract(uv)-.5;
          float edge=smoothstep(.32,.47,length(q*vec2(1.,.68)));
          float atten=1.-smoothstep(.09,.57,length(fwidth(uv)));
          c*=1.-.15*edge*atten;
          float tide=sin(3.4*P.z+P.y*2.2+swim.x*.28+1.3*cos(P.x*2.5-swim.x*.32));
          c+=vec3(.021,.19,.24)*smoothstep(.87,1.,tide)*(.35+.65*max(0.,n.y));
          c+=vec3(.34,.16,.39)*rim+vec3(.31,.62,.63)*glint*.58;
        }
        float attack=max(pose.x,pose.y);
        vec3 warning=vec3(1.,.14,.031);
        c+=mix(vec3(.11,.55,.77),warning,attack)*rim*.71;
        if(paint.a>0.){
          float pulse=.99+.14*cos(swim.x*1.8+P.z*2.);
          vec3 glow=mix(paint.rgb,warning,attack*.84);
          glow+=attack*vec3(0.,.43,.16)*clamp((paint.a-1.1)*1.7,0.,1.);
          c=mix(c,glow*pulse*(1.+attack*.72),min(paint.a,1.));
        }
        if(swim.w>0.){
          float light=clamp(rim*1.52+max(0.,paint.a),0.,1.);
          c=mix(c,vec3(1.,.77,.19)+.28*light,swim.w*light);
        }
        c=mix(c,vec3(1.,.81,.57),pose.z*.53);
        c=mix(c,vec3(.053,.105,.167)+c*.23,pose.w);
        c=mix(c,vec3(.085,.36,.45),smoothstep(56.,206.,length(V)));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }`,
  })
}

export function buildCreature(large, own) {
  const o=new T.Group()
  // Repeated waves and retries reuse buffers within this operation only.
  // Uniforms stay per animal so their jaws and attacks can desynchronise.
  let cache=templates.get(own)
  if(!cache)templates.set(own,cache=new Map())
  if(!cache.has(large)){
    const body=anatomy()
    if(large)angler(body)
    else manta(body)
    cache.set(large,own(body.finish()))
  }
  const pose={value:new T.Vector4(0,0,0,0)},swim={value:new T.Vector4()}
  const mesh=new T.Mesh(cache.get(large),own(skin(large,pose,swim)))
  mesh.scale.set(1,large?1:1.14,large?.93:.95)
  o.add(mesh)
  let phase=0
  function animate(t,dt,{windup=0,strike=0,hurt=0,death=0,speed=0,bank=0,counter=0}={}) {
    const rate=large?2.51:4.59
    phase+=dt*rate*(.62*speed+.87*windup+strike)
    const beat=t*rate+phase
    // Open before launch, clamp shut at impact, recover with the tail.
    const gape=strike>0?0:windup*windup*(3-2*windup)
    const bite=strike>0?1-clamp((strike-.21)/.37):0
    const slash=sin(PI*strike)
    pose.value.set(gape,bite,hurt,death)
    swim.value.set(beat,speed,bank,counter)
    mesh.position.y=(large?.19:.11)*sin(beat*.7)*(1-death)-.16*death
    mesh.rotation.x=.046*sin(beat*.51)-.18*gape+.18*slash+.13*hurt
    mesh.rotation.y=.088*sin(beat-.32)*(1-death)
    mesh.rotation.z=.083*cos(beat*.58)+.18*hurt+.31*slash+2.1*death
  }
  animate(0,0)
  return {o,animate}
}
