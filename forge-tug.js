import * as T from 'three'

const V=(...p)=>new T.Vector3(...p)
const {PI,sin,cos}=Math
const tau=2*PI
const coal=0x0b1022, navy=0x18243c, iron=0x33435d, steel=0x687f96, edge=0xbfd2d9
const white=0xf3f2e5, cream=0xffdf96, paint=0xffaf23, ochre=0xd46916, orange=0xff5a1c
const yellow=0xffdc35, gold=0xffba15, red=0xe9302e, aqua=0x64feff, teal=0x15868f
const sides=[-1,1]
const cached=new WeakMap()

// Flat shaded lofts and turned parts. Tools work in metres in the local
// frame of the load, aircraft or shackle. No per-fitting meshes survive.
function parts(){
  const points=[],paintwork=[],moving=[]
  let joint=0
  function tri(c,a,b,d,light=0){
    points.push(...a,...b,...d)
    for(let j=0;j<3;j++){
      paintwork.push(c>>16,(c>>8)&255,c&255,light)
      moving.push(joint)
    }
  }
  function panel(c,a,b,d,e,light){
    tri(c,a,b,d,light)
    tri(c,a,d,e,light)
  }
  function wall(c,a,b,light){
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      panel(c,a[j],a[k],b[k],b[j],light)
    }
  }
  function cap(c,a,light){
    for(let i=1;i<a.length-1;i++)tri(c,a[0],a[i],a[i+1],light)
  }
  // Extrude a convex cross-section in one of the three principal planes.
  const section=(axis,z,p)=>p.map(([u,v])=>axis==='x'?[z,v,u]:axis==='y'?[u,z,v]:[u,v,z])
  function plate(c,axis,lo,hi,p,light=0){
    const a=section(axis,lo,p),b=section(axis,hi,p)
    cap(c,a,light);cap(c,b,light);wall(c,a,b,light)
  }
  function rect(x,y,w,h,e=0){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5
    return e?[[l+e,b],[r-e,b],[r,b+e],[r,t-e],[r-e,t],[l+e,t],[l,t-e],[l,b+e]]:
      [[l,b],[r,b],[r,t],[l,t]]
  }
  function box(c,x,y,z,w,h,d,e=0,light=0){
    plate(c,'z',z-d*.5,z+d*.5,rect(x,y,w,h,e),light)
  }
  function barrel(c,from,to,r,R=r,n=12,light=0){
    const a=V(...from),b=V(...to),dir=b.clone().sub(a).normalize()
    const u=V().crossVectors(dir,Math.abs(dir.y)>.9?V(1,0,0):V(0,1,0)).normalize()
    const v=V().crossVectors(dir,u)
    const rim=(p,w)=>Array.from({length:n},(_,i)=>{
      const theta=tau*i/n
      return p.clone().addScaledVector(u,w*cos(theta)).addScaledVector(v,w*sin(theta)).toArray()
    })
    const front=rim(a,r),back=rim(b,R)
    wall(c,front,back,light);cap(c,front,light);cap(c,back,light)
  }
  // Revolve a profile of [radius, offset, paint, lamp] samples.
  function turn(axis,x,y,z,profile,n=32){
    let last
    for(const [r,h,c,g] of profile){
      const rim=Array.from({length:n},(_,i)=>{
        const a=tau*i/n,u=r*cos(a),v=r*sin(a)
        return axis==='y'?[x+u,y+h,z+v]:[x+u,y+v,z+h]
      })
      if(last)wall(c,last,rim,g)
      last=rim
    }
  }
  function badge(axis,x,y,z,d){
    const t=d*.33
    const stamp=(c,a,b,h)=>{
      box(c,x,y,z,axis==='x'?h:a,axis==='y'?h:b,axis==='z'?h:axis==='x'?a:b)
    }
    stamp(white,d*1.21,d*1.21,.037)
    stamp(red,t,d,.056)
    stamp(red,d,t,.054)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('coat',new T.Float32BufferAttribute(paintwork,4))
    geo.setAttribute('joint',new T.Float32BufferAttribute(moving,1))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
  return {panel,plate,wall,rect,section,box,barrel,turn,badge,finish,setJoint(i){joint=i}}
}

function crate(){
  const {box,badge,plate,finish}=parts()
  box(navy,0,0,0,2.9,2.24,3.93,.28)
  box(teal,0,0,0,2.94,2.08,3.86,.21)
  box(white,0,.12,0,2.97,1.71,3.95,.15)
  box(0x86dcd7,0,.96,0,2.7,.35,3.84,.12)
  for(const s of sides){
    box(iron,s*1.12,-1.08,0,.42,.24,3.93,.06)
    box(white,s*1.015,1.12,0,.17,.1,2.53)
    for(const side of sides){
      box(iron,0,side*.91,s*1.77,3,.56,.43,.13)
      box(teal,0,side*.91,s*1.77,3.01,.4,.34,.12)
      box(iron,side*1.3,.07,s*1.71,.41,1.61,.4,.042)
      box(teal,side*1.41,.07,s*1.72,.23,1.57,.28)
      box(iron,side*1.32,.04,s*1.12,.4,1.75,.36)
      box(edge,side*1.43,.06,s*1.12,.21,1.65,.21)
      box(coal,side*1.475,.35,s*1.12,.127,.42,.287)
      box(aqua,side*1.531,.35,s*1.12,.045,.11,.18,0,1)
      box(teal,side*.95,.05,s*1.976,.2,1.27,.04)
      box(coal,side*.8,.91,s*1.985,.48,.24,.052,.04)
      box(aqua,side*.8,.91,s*2.01,.36,.10,.02,0,1)
    }
    badge('x',s*1.486,.045,0,1.08)
    badge('z',0,.07,s*1.976,.99)
    box(coal,0,1.12,s*1.19,1.49,.14,.41)
    for(let i=-3;i<=3;i++)box(steel,i*.18,1.19,s*1.19,.085,.04,.33)
    box(coal,0,-.91,s*1.991,1.04,.26,.03,.063)
    box(iron,0,-.91,s*2.009,.67,.092,.022)
    for(let j=0;j<3;j++)box(aqua,s*1.5,-.69,(j-1)*.28,.03,.085,.18,0,1)
    plate(navy,'y',-1.16,-1.09,[[.98,-.96],[1.07,-.96],[-.98,.96],[-1.07,.96]].map(([x,z])=>[x*s,z]))
  }
  badge('y',0,1.14,0,1.26)
  return finish()
}

function winch(){
  const {box,barrel,turn,plate,finish}=parts()
  // One high-tension cable on each side, then four short bridle legs.
  for(const s of sides){
    barrel(steel,[s*.61,4.59,0],[s*.26,1.08,0],.068,.068,8)
    barrel(coal,[s*.32,1.64,0],[s*.24,1.01,0],.13,.14,8)
    for(const v of sides){
      barrel(edge,[s*.31,-.83,v*.34],[s*1.16,-1.94,v*1.74],.062,.062,7)
      barrel(ochre,[s*.89,-1.57,v*1.29],[s*1.17,-1.93,v*1.73],.113,.108,7)
    }
  }
  // A four-sided quick-release coupling with a luminous circular latch.
  box(coal,0,0,0,1.76,2.64,1.76,.34)
  for(const s of sides){
    box(gold,0,s*.91,0,1.92,.47,1.87,.13,5)
    box(iron,0,s*1.19,0,1.34,.22,1.31,.07)
    barrel(yellow,[0,s*1.28,0],[0,s*1.335,0],.598,.58,12,5)
    for(const k of sides){
      box(orange,s*.83,0,k*.81,.29,1.62,.36,.09)
      box(cream,s*.87,0,k*.85,.25,1.22,.31,.11,5)
      barrel(iron,[s*.76,k*.79,-1.03],[s*.76,k*.79,1.03],.105,.105,8)
    }
    const profile=[[1.02,.82],[.99,.96,ochre],[.92,1.04,yellow,5],[.73,1.12,yellow,5],
      [.6,1.14,cream,5],[.54,1.16,coal],[.34,1.16,navy],[.28,1.22,cream,5],[0,1.24,gold,5]]
    turn('z',0,0,0,profile.map(([r,h,c,g])=>[r,h*s,c,g]),24)
    for(let j=0;j<8;j++){
      const a=tau*j/8,x=.79*cos(a),y=.79*sin(a)
      barrel(ochre,[x,y,1.057*s],[x,y,1.122*s],.059,.061,6)
    }
    plate(gold,'x',s*.88,s*1.02,[[0,-1],[.91,0],[0,1],[-.91,0]],5)
    plate(navy,'x',s*1.02,s*1.047,[[0,-.67],[.58,0],[0,.67],[-.58,0]])
    plate(yellow,'x',s*1.05,s*1.06,[[0,-.38],[.33,0],[0,.38],[-.33,0]],5)
  }
  return finish()
}

const hub=3.31, nacelle=-.32
function aircraft(){
  const {section,rect,box,turn,wall,plate,barrel,badge,panel,finish,setJoint}=parts()
  let prev
  for(const [z,y,w,h,e,c] of [
    [-3.59,.29,1.26,1.14,.21],[-3.28,.28,2.17,1.53,.37,iron],
    [-2.36,.16,2.69,2.29,.49,ochre],[-1.45,.08,2.94,2.59,.52,paint],
    [1.16,.11,2.98,2.63,.57,paint],[2.12,-.23,2.64,1.89,.41,gold],
    [2.95,-.35,2.12,1.29,.29,ochre],[3.31,-.29,1.49,1.06,.24,paint],
  ]){
    const frame=section('z',z,rect(0,y,w,h,e))
    if(prev)wall(c,prev,frame)
    prev=frame
  }
  box(iron,0,.24,-3.57,1.42,1.21,.14,.23)
  box(paint,0,-.29,3.30,1.57,1.06,.11,.24)
  box(navy,0,-.86,0,2.58,.99,4.28,.26)
  box(iron,0,-1.28,0,2.26,.59,2.36,.21)
  barrel(coal,[-.97,-1.37,0],[.97,-1.37,0],.36,.36,20)
  for(let j=-3;j<=3;j++)barrel(steel,[j*.21,-1.37,0],[j*.21+.107,-1.37,0],.377,.377,16)
  box(ochre,0,1.38,-.19,1.94,.32,3.08,.14)
  box(paint,0,1.56,-.17,1.84,.11,2.91,.05)
  badge('y',0,1.615,.18,1.19)
  box(iron,0,1.62,-1.05,1.35,.06,.66)
  for(let j=0;j<6;j++)box(coal,0,1.655,-1.29+.095*j,1.21,.05,.054)
  box(iron,0,1.2,-2.04,1.31,.21,.94,.068)
  box(ochre,0,1.32,-2.04,1.14,.18,.79,.058)
  barrel(navy,[0,1.42,-2.04],[0,1.61,-2.04],.371,.32,16)
  barrel(red,[0,1.61,-2.04],[0,1.91,-2.04],.26,.21,16,2)
  barrel(iron,[0,1.91,-2.04],[0,1.98,-2.04],.22,.22,16)
  // Chin-mounted pulse cannon. The shroud withdraws to expose a hot lens.
  turn('z',0,-.64,0,[[.78,2.36],[.76,3.08,navy],[.66,3.46,iron],[.62,3.55,steel],
    [.51,3.55,coal],[.49,3.58,red,3],[.37,3.59,orange,3],[.31,3.59,coal],
    [.24,3.61,navy],[0,3.69,red,3]])
  setJoint(2)
  for(let i=0;i<8;i++){
    const a=tau*i/8,x=.68*cos(a),y=-.64+.68*sin(a)
    barrel(i%2?navy:steel,[x,y,2.8],[x,y,3.49],.15,.105,7)
    barrel(red,[x,y,3.48],[x,y,3.54],.082,.075,7,3)
  }
  setJoint(0)
  for(const s of sides){
    // Separate sloped panes, windshield frames, wipers and grazing reflections.
    const a=[s*.056,1.5,1.32],b=[s*1.19,1.4,1.3]
    const c=[s*1.04,.28,3.22],d=[s*.048,.32,3.40]
    const e=[s*1.49,.69,1.17],f=[s*1.43,.28,2.14]
    panel(0x18799a,a,b,c,d,6)
    panel(0x13456b,b,e,f,c,6)
    panel(coal,c,d,[s*.048,.16,3.29],[s*1.04,.15,2.94])
    panel(ochre,c,f,[s*1.27,.09,2.14],[s*.96,.13,2.87])
    panel(iron,b,e,[s*1.22,.88,1.14],[s*.99,1.38,1.11])
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a],[b,e],[e,f],[f,c]])barrel(coal,p,q,.071,.066,6)
    barrel(ochre,b,a,.096,.099,6)
    barrel(iron,[s*.11,.48,3.24],[s*.74,.78,2.64],.024,.024,5)
    // Shoulder frame, nacelle pivots and roof service rails.
    plate(iron,'x',s*1.16,s*1.78,[[-1.83,.38],[-1.68,1.14],[.56,1.14],[.97,.91],[.81,.46]])
    plate(paint,'x',s*1.28,s*1.72,[[-1.48,1.11],[-1.22,1.31],[.42,1.31],[.74,1.08]])
    box(white,s*1.50,.02,1.26,.33,1.16,1.32)
    badge('x',s*1.68,.02,1.26,.88)
    for(const k of sides)for(const v of sides){
      barrel(iron,[s*1.661,k*.47,v*.57+1.26],[s*1.709,k*.47,v*.57+1.26],.042,.047,6)
    }
    for(let i=0;i<6;i++)box(coal,s*1.489,-.39+.127*i,-.49,.12,.069,1.31)
    barrel(steel,[s*.75,1.54,-1.29],[s*.75,1.54,1.18],.048,.048,8)
    // Twin rear thrusters and swept tail fins.
    const x=s*.82
    turn('z',x,.16,0,[[.55,-2.65],[.62,-3.31,navy],[.58,-3.71,iron],
      [.55,-3.84,steel],[.46,-3.84,coal],[.39,-3.8,aqua,4],[.33,-3.79,coal],[0,-3.81,aqua,4]],24)
    plate(ochre,'x',x-.085,x+.085,[[-3.94,.46],[-3.73,2.03],[-3.24,2.14],[-1.82,.71]])
    plate(paint,'x',x-.1,x+.1,[[-3.84,.62],[-3.67,1.95],[-3.24,2.01],[-1.98,.74]])
    plate(white,'x',x-.112,x+.112,[[-3.72,1.54],[-3.69,1.73],[-2.96,1.76],[-2.77,1.57]])
    box(red,x,2.062,-3.49,.22,.14,.48,.04,2)
    for(let i=0;i<10;i++){
      const a=tau*i/10,u=x+cos(a)*.565,v=.16+sin(a)*.565
      barrel(i%2?ochre:steel,[u,v,-3.27],[u,v,-3.74],.064,.081,6)
    }
    // Charging cells on the flanks remain visible even below the vehicle.
    box(coal,s*1.265,-.94,.12,.21,.42,3.05,.042)
    for(let j=0;j<7;j++){
      const z=-1.06+j*.378
      box(orange,s*1.37,-.94,z,.05,.15,.28,.013,7)
      box(orange,s*1.15,-1.33,z,.12,.052,.27,0,7)
    }
    // Skids, angled stays and outboard hazard paint.
    for(const k of sides)barrel(steel,[s*1.08,-.71,k*1.23],[s*1.91,-1.57,k*1.41],.118,.097,8)
    barrel(coal,[s*1.91,-1.57,-2.19],[s*1.91,-1.57,2.16],.158,.158,10)
    barrel(ochre,[s*1.91,-1.57,2.16],[s*1.91,-1.32,2.65],.16,.106,10)
    for(let j=0;j<6;j++)barrel(paint,[s*1.91,-1.57,j*.34-.86],[s*1.91,-1.57,j*.34-.66],.17,.17,10)
    box(coal,s*1.11,-.18,2.64,.56,.42,.57,.12)
    box(cream,s*1.11,-.18,2.942,.38,.23,.08,.067,1)
    box(white,s*1.36,-.31,-1.92,.26,.94,.69)
    for(let j=0;j<3;j++){
      const z=-2.063+j*.19
      plate(coal,'x',s*1.485,s*1.503,[[z-.16,-.73],[z-.07,-.73],[z+.15,.11],[z+.06,.11]])
    }
    // Horizontal lift fans. Each duct has a rolled lip, inset channel,
    // tie-down brackets, turning blades and opposing stationary stators.
    const u=s*hub,y=.64,z=nacelle
    turn('y',u,y,z,[
      [1.46,-.63],[1.61,-.76,iron],[1.82,-.61,navy],[1.88,-.37,iron],
      [1.9,-.23,coal],[1.93,-.21,aqua,4],[1.93,-.13,aqua,4],[1.92,-.11,navy],
      [1.92,.23,ochre],[1.89,.28,orange],[1.88,.43,paint],[1.81,.57,cream],
      [1.52,.57,paint],[1.45,.47,ochre],[1.43,.36,navy],[1.43,.31,aqua,1],
      [1.43,-.29,coal],[1.46,-.63,iron],
    ],48)
    function local(theta,rr,w,h){
      return [u+rr*cos(theta)-w*sin(theta),y+h,z+rr*sin(theta)+w*cos(theta)]
    }
    for(let j=0;j<8;j++){
      const theta=tau*j/8
      const slab=(r0,r1,w0,w1,dy)=>[[r0,w0],[r1,w0],[r1,w1],[r0,w1]].map(([r,w])=>{
        const [x,,v]=local(theta,r,w+dy*r,0)
        return [x,v]
      })
      plate(j%2?iron:ochre,'y',y-.49,y+.43,slab(1.8,2.005,-.171,.171,0))
      plate(j%2?coal:cream,'y',y+.558,y+.59,slab(1.53,1.81,-.14,.14,0))
      barrel(steel,local(theta,1.644,0,.586),local(theta,1.644,0,.61),.067,.067,6)
      if(j%2)continue
      barrel(navy,local(theta,.16,.03,-.34),local(theta,1.52,.17,-.37),.09,.114,8)
      barrel(iron,local(theta,1.947,0,-.15),local(theta,1.947,0,.19),.113,.139,10)
      barrel(s===1?red:aqua,local(theta,1.954,0,.19),local(theta,1.954,0,.31),.131,.08,10,2)
      // Four bands of slanted caution marks around the lipped cowl.
      for(let k=0;k<4;k++){
        const a=theta+.235+k*.124
        panel(coal,local(a,1.927,-.075,-.09),local(a,1.927,.027,-.09),
          local(a,1.927,.127,.21),local(a,1.927,.013,.21))
      }
    }
    turn('y',u,y,z,[[0,-.76],[.22,-.77,aqua,4],[.34,-.73,coal],[.42,-.52,iron],
      [.48,-.18,navy],[.39,.19,iron],[.46,.34,paint],[.34,.49,ochre],[.24,.54,coal],
      [0,.54,steel]],24)
    setJoint(s)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      const p=local(a,.33,-s*.13,.13),q=local(a,.37,s*.04,.21)
      const r=local(a,1.16,s*.47,.13),v=local(a,1.28,s*.09,.02)
      panel(j%3?iron:steel,p,q,r,v)
      panel(j%3?edge:yellow,v,r,local(a,1.29,s*.47,.13),local(a,1.38,s*.09,.02),1)
    }
    for(let j=0;j<3;j++){
      const theta=tau*j/3
      barrel(white,local(theta,.28,0,.52),local(theta,.28,0,.554),.049,.05,6)
    }
    setJoint(0)
  }
  return finish()
}

// The tags on individual surfaces encode lacquer, glass, heat and beacon
// response. Emissive edges are shaded in the linear render target like the
// other operation actors, without an extra glow pass per aircraft.
function enamel(uniforms){
  return new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform vec4 flight;
      uniform float spin;
      attribute vec4 coat;
      attribute float joint;
      varying vec3 N,V,P;
      varying vec4 tint;
      void main(){
        vec3 p=position,n=normal;
        if(abs(joint)==1.){
          vec2 pivot=vec2(joint*${hub},${nacelle});
          float t=spin*joint;
          mat2 m=mat2(cos(t),sin(t),-sin(t),cos(t));
          p.xz=pivot+m*(p.xz-pivot);
          n.xz=m*n.xz;
        }else if(joint==2.){
          p.z-=.32*flight.y;
          p.xy+=.09*flight.y*normalize(p.xy-vec2(0.,-.64));
        }
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        tint=vec4(coat.rgb/255.,coat.w);
        P=position;N=normalMatrix*n;V=-q.xyz;
      }`,
    fragmentShader:`
      uniform vec4 flight;
      varying vec3 N,V,P;
      varying vec4 tint;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        if(dot(n,v)<0.)n=-n;
        vec3 r=reflect(-v,n);
        float t=flight.x,hot=flight.y,depart=flight.w;
        float k=dot(n,normalize(vec3(-.43,.82,.49)));
        float f=.44+.20*smoothstep(-.29,-.22,k)+.23*smoothstep(.14,.19,k)+.22*smoothstep(.69,.76,k);
        float rim=pow(max(0.,1.-dot(n,v)),2.);
        float sky=smoothstep(.15,.51,r.y);
        float polish=1.-smoothstep(.018,.091,abs(r.x+.42*r.y-.29));
        vec3 c=tint.rgb*f;
        c+=vec3(.11,.15,.24)*sky+vec3(.26,.21,.16)*polish;
        c+=vec3(.28,.08,.017)*max(0.,-n.y);
        c+=vec3(.79,.47,.15)*rim*(.73+.27*sky);
        float grit=dot(P,vec3(43.,7.,16.))+sin(P.y*17.+P.z*4.)*2.;
        c*=1.-.062*smoothstep(.85,.99,sin(grit))*(1.-smoothstep(.8,2.8,fwidth(grit)));
        float mode=tint.w;
        if(mode>6.5){
          float wave=smoothstep(-.042,.042,hot-(P.z+1.44)/3.0);
          c=mix(vec3(.21,.15,.15),vec3(1.,.27+.35*hot,.051),wave);
        }else if(mode>5.5){
          float g=abs(r.x-.34*r.y-.33);
          c=mix(vec3(.025,.085,.23),vec3(.16,.77,.95),.17+.34*sky+.22*rim+.19*P.y);
          c+=vec3(.38,.85,.89)*(1.-smoothstep(.052,.072,g));
          c+=vec3(.16,.56,.68)*(1.-smoothstep(.005,.023,abs(g-.145)));
        }else if(mode>4.5){
          c=tint.rgb*(.95+.045*sin(6.*t+3.2*P.y))+.2*rim;
        }else if(mode>3.5){
          c=tint.rgb*(.74+.13*sin(12.*t+6.*P.y)+.24*depart)+.19*rim;
        }else if(mode>2.5){
          c=mix(vec3(.53,.028,.016),vec3(1.,.16,.025),smoothstep(0.,.46,hot));
          c+=vec3(.38,.78,.56)*smoothstep(.38,1.,hot);
        }else if(mode>1.5){
          c=tint.rgb*(.63+.37*sin(t*4.82+P.x));
        }else if(mode>.5)c=tint.rgb+.12*rim;
        c=mix(c,vec3(1.,.86,.51),.67*flight.z);
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
        #include <colorspace_fragment>
      }`,
  })
}

function resource(own,id,make){
  let shared=cached.get(own)
  if(!shared)cached.set(own,shared={})
  if(!shared[id]){
    shared[id]=make()
    own(shared[id])
  }
  return shared[id]
}

export function buildMedCrate(own){
  const o=new T.Group()
  const body=resource(own,'crate',crate)
  const material=resource(own,'enamel',()=>enamel({flight:{value:new T.Vector4()},spin:{value:0}}))
  o.add(new T.Mesh(body,material))
  return o
}

export function buildTug(own){
  const o=new T.Group(),lock=new T.Group(),cargo=buildMedCrate(own)
  const flight=new T.Vector4(),spin={value:0}
  const paintwork=enamel({flight:{value:flight},spin})
  own(paintwork)
  const hull=new T.Mesh(resource(own,'hull',aircraft),paintwork)
  lock.add(new T.Mesh(resource(own,'winch',winch),paintwork))
  lock.position.set(0,-6,0)
  cargo.position.set(0,-9,0)
  o.add(hull,lock,cargo)
  const muzzle=V()
  function animate(t,dt,{warn=0,hurt=0,depart=0}={}){
    // Bank only the airframe. The shackle and crate stay directly under
    // the suspension point so their visible centres match the hit tests.
    lock.visible=cargo.visible=depart<=0
    flight.set(t,warn,hurt,depart)
    spin.value=(!t&&!dt)?0:(spin.value+dt*(10+depart*11+warn*3))%tau
    hull.rotation.set(-.046*sin(t*1.88)+.09*depart-.051*warn+.053*hurt,
      .024*sin(1.13*t),.084*sin(1.77*t)+.026*cos(t*4.15)+.12*hurt,'YXZ')
    hull.position.set(0,.058*sin(t*3.35),-.092*hurt)
    muzzle.set(0,-.64,3.69).applyQuaternion(hull.quaternion).add(hull.position)
  }
  animate(0,0)
  return {o,animate,lock,muzzle}
}
