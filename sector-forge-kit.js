import * as T from 'three'

const V = (...p) => new T.Vector3(...p)
export const LIGHT=1, STRIPE=2, METAL=3, GLASS=4, LAVA=5, FALL=6, WATER=7, MIST=8, ORE=9, STONE=10, RUNWAY=11, SIGNAL=12

// The light leaking out of the hot end gradually gives way to the blue
// pump room, mineral reflections in the mine and the hangar's sodium lamps.
const atmosphere = `
  uniform float clock;
  vec3 hall(vec3 w){
    return w.x < -40. ? vec3(w.z-48.,w.y,8.-w.x) : vec3(w.x-137.,w.y,w.z-182.);
  }
  vec3 air(float z,float h){
    vec3 hot=mix(vec3(1.,.30,.09),vec3(.35,.19,.34),smoothstep(-9.,163.,h));
    vec3 cool=mix(vec3(.15,.75,.85),vec3(.09,.23,.44),smoothstep(-15.,171.,h));
    vec3 mine=mix(vec3(.64,.31,.91),vec3(.18,.13,.32),smoothstep(1.,195.,h));
    vec3 col=mix(hot,vec3(.30,.38,.60),1.-smoothstep(0.,80.,z));
    col=mix(col,cool,1.-smoothstep(-334.,-254.,z));
    col=mix(col,mine,1.-smoothstep(-676.,-596.,z));
    return mix(col,mix(vec3(.84,.43,.21),vec3(.27,.37,.58),smoothstep(0.,142.,h)),1.-smoothstep(-1018.,-938.,z));
  }
`

function surface(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 paint;
      varying vec3 P,N;
      varying vec4 C;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;
        C=paint;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,N;
      varying vec4 C;
      ${atmosphere}
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec3 pool(bool hot,vec3 V){
        vec2 p=P.xz*.115;
        float t=clock*.17;
        float a=noise2(p+vec2(t,.25*t));
        float b=noise2(2.14*p+vec2(-t,.18*t)+a*1.82);
        float c=noise2(5.7*p-vec2(.54,t)+a+b);
        float f=a*.51+b*.34+c*.15;
        float r=distance(hall(P).xz,vec2(-24.,226.));
        float ring=sin(r*1.6-clock*4.+b*5.);
        if(hot){
          float heat=1.-smoothstep(3.,68.,r);
          f+=.3*heat+.12*ring*heat;
          vec3 basalt=mix(vec3(.12,.055,.125),vec3(.53,.07,.038),smoothstep(.17,.42,f));
          vec3 melt=mix(vec3(1.,.19,.038),vec3(1.,.84,.16),smoothstep(.43,.80,f));
          melt+=vec3(.06,.24,.31)*smoothstep(.72,.88,f);
          float bank=distance(vec2(abs(P.z-48.),P.x),vec2(96.,-154.));
          float shadow=min(bank-35.,147.-abs(P.z-48.));
          vec3 molten=mix(basalt,melt,smoothstep(.426,.44,f));
          if(P.y>90.)return mix(vec3(1.,.37,.04),vec3(1.,.93,.37),smoothstep(.26,.62,f));
          return molten*(.42+.58*smoothstep(0.,15.,shadow+P.y*.66));
        }
        float shaft=abs(mod(P.z+283.+56.,112.)-56.);
        float surf=abs(abs(hall(P).x)-131.);
        vec3 tint=mix(vec3(.04,.16,.30),vec3(.12,.51,.64),smoothstep(.25,.74,f));
        float shimmer=smoothstep(.29,.35,c)*exp(-abs(shaft+a*8.-4.)*.22);
        tint+=vec3(.20,.69,.72)*shimmer*(.38+abs(V.x));
        float foam=length(vec2(surf,shaft));
        float ripple=sin(foam*1.35+b*5.-clock*4.);
        tint+=vec3(.12,.38,.39)*smoothstep(.58,.74,ripple)*exp(-foam*.041);
        return mix(tint,vec3(.63,.99,1.),1.-smoothstep(14.,25.,foam-f*9.));
      }
      void main(){
        vec3 v=normalize(cameraPosition-P),n=normalize(N);
        float d=length(cameraPosition-P),mode=floor(C.a+.5);
        vec3 loc=hall(P);
        float x=abs(loc.x),y=P.y,z=loc.z;
        vec3 key=normalize(vec3(.63,.8,-.48));
        float k=dot(n,key),rim=1.-max(0.,dot(v,n));
        float spec=dot(reflect(-v,n),key);
        vec3 haze=air(mix(z,hall(cameraPosition).z,.56),y);
        float yoke=abs(mod(z-48.+28.5,57.)-28.5);
        float interior=1.-smoothstep(120.,198.,x);
        float bounce=1.-smoothstep(-8.,86.,y);
        float spill=1.-smoothstep(8.,100.,distance(hall(P).xz,vec2(-24.,226.)));
        float lobe=exp(-.045*abs(y-116.)-.038*abs(x-145.)-yoke*.022);
        float back=step(-.29,k)*.22+smoothstep(.28,.38,k)*.33;
        vec3 col=C.rgb*(.50+back+n.y*.10)+vec3(.014,.018,.047);
        col+=vec3(.24,.26,.36)*smoothstep(.90,.96,spec)+vec3(.51,.40,.25)*smoothstep(.977,.991,spec);
        col+=vec3(.16,.23,.31)*smoothstep(.65,.91,rim)*(.82+.55*k);
        col+=vec3(.085,.17,.21)*lobe;
        col+=air(z,0.)*bounce*.83*(.65-n.y*.67);
        col+=vec3(1.,.24,.022)*spill*(1.-smoothstep(96.,188.,y))*(.56-.35*n.y);
        col*=.7+.30*interior;
        if(z<0. && z>-294.){
          float r=length(P.xz-vec2(107.,47.));
          float sky=1.-smoothstep(70.,110.,r);
          col+=vec3(.14,.27,.36)*sky*(.63+.31*n.y);
          if(y<1.4){
            float dr=length(vec2(abs(P.x-137.)-129.,abs(P.z-59.)-108.));
            float seat=min(r-81.,dr-19.);
            col*=.51+.49*smoothstep(-1.,16.,seat);
            col+=vec3(.07,.20,.32)*exp(-abs(r-84.)*.1);
          }
        }
        if(n.y<.2)col*=.60+.40*smoothstep(.4,9.,y);
        if(mode==1. || mode==12.){
          col=C.rgb;
          if(mode==12.)col*=.52+.76*smoothstep(.18,.95,sin(clock*4.+z*.064));
        }else if(mode==2.){
          float u=(abs(n.x)>.64?P.z:P.x)+P.y*.56;
          float stripe=smoothstep(.35,.43,fract(u*.182));
          col=mix(col*.13,col+vec3(.22,.085,.006),stripe);
        }else if(mode==3.){
          vec2 uv=abs(n.x)>.6?P.zy:abs(n.z)>.6?P.xy:P.xz;
          vec2 q=uv/vec2(12.,9.);
          q.x+=mod(floor(q.y),2.)*.5;
          vec2 cell=abs(fract(q)-.5);
          float edge=max(cell.x,cell.y);
          col*=.88+.13*hash(floor(q));
          col*=1.-.38*smoothstep(.477,.492,edge);
          col+=vec3(.07,.07,.09)*(1.-smoothstep(.0,.006,abs(edge-.474)));
          float bolts=length(cell-vec2(.418,.405));
          col*=.62+.38*smoothstep(.012,.024,bolts);
        }else if(mode==4.){
          vec2 uv=vec2(abs(n.x)>.61?P.z:P.x,P.y);
          vec2 w=uv/vec2(4.2,3.8);
          float f=hash(floor(w));
          float panes=step(.10,fract(w.x))*step(.12,fract(w.y));
          col=mix(vec3(.056,.093,.16),mix(vec3(.17,.31,.45),C.rgb,step(.33,f))*(.7+.28*fract(w.y)),panes);
        }else if(mode==5. || mode==7.){
          col=pool(mode==5.,v);
        }else if(mode==6. || mode==8.){
          vec2 st=vec2(P.x+P.z*.68,y*.09+clock*3.9);
          float a=noise2(vec2(st.x*.63,st.y));
          float b=noise2(vec2(st.x*2.6,st.y*.42+a));
          float f=.53*a+.47*b;
          vec3 cold=mix(vec3(.05,.44,.61),vec3(.59,.98,1.),smoothstep(.28,.68,f));
          vec3 hot=mix(vec3(.99,.23,.015),vec3(1.,.87,.21),smoothstep(.22,.55,f));
          col=(mode==6.?hot:cold)+vec3(.27,.31,.36)*smoothstep(.56,.69,f);
          col+=vec3(.36,.48,.51)*(1.-smoothstep(2.,18.,y));
        }else if(mode==9.){
          float band=sin(P.y*.14+P.x*.09+P.z*.034-clock*.84);
          float face=.54+.28*k+.24*n.y;
          col=C.rgb*(face+.28*smoothstep(.82,.95,band))+.21*vec3(.1,.19,.4);
          col+=vec3(.39,.78,.93)*smoothstep(.15,.93,rim);
          col+=vec3(.36,.39,.71)*smoothstep(.17,.45,n.y);
        }else if(mode==10.){
          vec2 st=vec2(z*.033+P.x*.047,(y+P.z*.1)*.061);
          float a=noise2(st), b=noise2(st*4.14+a),c=noise2(st*9.8-b);
          float stratum=.6*a+.25*b+.15*c;
          col*=.46+.36*step(.32,stratum)+.32*step(.58,stratum);
          float seam=abs(.43-stratum);
          col+=vec3(.14,.08,.3)*(1.-smoothstep(.01,.032,seam))*smoothstep(.27,.69,c);
          float r=distance(P.xz,vec2(115.,-625.));
          col+=vec3(.23,.065,.34)*exp(-abs(r-43.)*.046);
          col+=vec3(.044,.057,.29)*(1.-smoothstep(96.,150.,x));
        }else if(mode==11.){
          vec2 q=abs(fract(P.xz/vec2(8.,16.))-.5);
          col*=1.-.4*smoothstep(.47,.492,max(q.x,q.y));
          float l=length(vec2(abs(x-43.),mod(z+9.,18.)-9.));
          col+=vec3(.52,.30,.127)*exp(-l*.13);
          float rack=length(vec2(x-126.,mod(P.z+35.,69.)-34.5));
          float pad=distance(P.xz,vec2(137.,-1109.));
          col*=.45+.55*smoothstep(4.,32.,min(rack-6.,pad-26.));
          col+=vec3(.19,.37,.54)*exp(-abs(pad-37.)*.14);
          col+=vec3(.35,.17,.05)*exp(-abs(x-48.)*.24-abs(mod(P.z+27.,108.)-54.)*.048);
        }
        float fog=1.-exp(-.0000134*d*d);
        col=mix(col,haze,fog*.98);
        gl_FragColor=sRGBTransferEOTF(vec4(max(vec3(0.),col),1.));
        #include <colorspace_fragment>
      }`,
  })
}

export function foundry(scene,solids,uniforms) {
  const mat=surface(uniforms), shapeCache=new Map(), block=new T.BoxGeometry()
  const room=new T.Matrix4(), base=new T.Matrix4(), local=new T.Matrix4(), m=new T.Matrix4()
  const q=new T.Quaternion(), p=V(), up=V(0,1,0), color=new T.Color()
  const halo={xyz:[],uv:[],paint:[]}
  let hull,trim,parent
  function at(x=0,y=0,z=0,yaw=0,roll=0,pitch=0) {
    base.makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z).premultiply(room)
  }
  function start(x=0,z=0,yaw=0,group=scene){
    room.makeRotationY(yaw).setPosition(x,0,z)
    parent=group
    hull={xyz:[],paint:[]}; trim={xyz:[],paint:[]}
    at()
  }
  function stamp(geo,c,center,scale,mode,solid) {
    m.multiplyMatrices(base,local.compose(center,q,scale))
    const {xyz,paint}=solid?hull:trim
    color.setHex(c,T.LinearSRGBColorSpace)
    const pos=geo.attributes.position, ix=geo.index
    for(let i=0;i<(ix?.count??pos.count);i++){
      p.fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(m)
      xyz.push(p.x,p.y,p.z)
      paint.push(color.r,color.g,color.b,mode)
    }
  }
  function box(c,x,y,z,w,h,d,mode=0,solid=false,roll=0,pitch=0,yaw=0){
    q.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
    stamp(block,c,V(x,y,z),V(w,h,d),mode,solid)
  }
  function drum(c,x,y,z,r,h,mode=0,solid=false,top=1,n=16,pitch=0,roll=0){
    const id=n+':'+top
    if(!shapeCache.has(id))shapeCache.set(id,new T.CylinderGeometry(top,1,1,n))
    q.setFromEuler(new T.Euler(pitch,0,roll))
    stamp(shapeCache.get(id),c,V(x,y,z),V(r,h,r),mode,solid)
  }
  function beam(c,a,b,w,d=w,mode=0,solid=false,round=false){
    const A=V(...a),B=V(...b),vec=B.clone().sub(A)
    q.setFromUnitVectors(up,vec.clone().normalize())
    const id='8:1'
    if(round&&!shapeCache.has(id))shapeCache.set(id,new T.CylinderGeometry(1,1,1,8))
    stamp(round?shapeCache.get(id):block,c,A.lerp(B,.5),V(w,vec.length(),d),mode,solid)
  }
  function glow(c,x,y,z,w,h=w,gain=1) {
    const {xyz,paint,uv}=halo
    color.setHex(c,T.LinearSRGBColorSpace)
    p.set(x,y,z).applyMatrix4(base)
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]){
      xyz.push(p.x,p.y,p.z)
      paint.push(color.r,color.g,color.b,gain)
      uv.push(i*w,j*h,i,j)
    }
  }
  function finish(){
    for(const b of [hull,trim])if(b.xyz.length) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3))
      g.setAttribute('paint',new T.Float32BufferAttribute(b.paint,4))
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,mat)
      ;(b===hull?solids:parent).add(mesh)
    }
    hull=trim=null
  }
  function lights(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(halo.xyz,3))
    g.setAttribute('paint',new T.Float32BufferAttribute(halo.paint,4))
    g.setAttribute('corner',new T.Float32BufferAttribute(halo.uv,4))
    const light=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec4 paint,corner;
        varying vec4 C;
        varying vec2 st;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          view.xy+=corner.xy;
          view.z+=.6;
          st=corner.zw;
          C=vec4(paint.rgb,paint.a*exp(-.000021*view.z*view.z));
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec4 C;
        varying vec2 st;
        void main(){
          float r=length(st);
          float f=pow(max(0.,1.-r),3.)*.46+.48*exp(-r*18.);
          gl_FragColor=vec4(C.rgb,C.a*f);
          #include <colorspace_fragment>
        }`,
    })
    scene.add(new T.Mesh(g,light))
  }
  return {start,at,box,beam,drum,glow,finish,lights}
}

// A single sprite stream covers slag sparks, coolant spray, mineral dust and
// glints from the gantry welders. Particle trajectories are deterministic.
export function airborne(scene,clock){
  const pos=[],attr=[],paint=[]
  let seed=2287
  function random(){
    seed=(1664525*seed+1013904223)>>>0
    return seed/4294967296
  }
  function spray(center,amount,color,rise,spread,speed,arc=0){
    const c=new T.Color().setHex(color,T.LinearSRGBColorSpace)
    for(let i=0;i<amount;i++){
      const a=random()*Math.PI*2, r=.1+.9*random()
      pos.push(...center)
      attr.push(spread*r*Math.sin(a),rise*(.28+.72*random()),spread*r*Math.cos(a),random())
      paint.push(c.r,c.g,c.b,(.7+random()*.6)*speed*(arc?-1:1))
    }
  }
  spray([-254,2,24],285,0xffba47,102,81,.18)
  spray([-254,2,24],165,0xffed83,18,32,.55,1)
  for(const s of [-1,1]){
    spray([-154,27,48+96*s],109,0xffda66,64,36,.23)
    for(const z of [-112,0,112])spray([137+129*s,2,-283+z],84,0x9bffff,13,32,.49,1)
    spray([137+112*s,89,-951],54,0xffcb5d,-48,17,.75)
  }
  spray([115,2,-625],377,0xb889ff,187,165,.08)
  spray([115,159,-625],135,0xffc632,-56,46,.68)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('path',new T.Float32BufferAttribute(attr,4))
  geo.setAttribute('paint',new T.Float32BufferAttribute(paint,4))
  const m=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 path, paint;
      uniform float clock;
      varying vec4 C;
      void main(){
        float u=fract(path.w+clock*abs(paint.w));
        vec3 p=position;
        p.xz+=path.xz*(.13+.87*u);
        if(paint.w<0.)p.y+=path.y*(4.*u*(1.-u));
        else{
          p.y+=path.y*u;
          p.x+=sin(u*7.+path.w*24.)*2.8*u;
        }
        vec4 v=modelViewMatrix*vec4(p,1.);
        float d=length(v.xyz);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(580./d,1.3,11.);
        C=vec4(paint.rgb,sin(3.14159*u)*exp(-d*d*.000011)*smoothstep(4.,21.,d));
      }`,
    fragmentShader:`
      varying vec4 C;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float gain=1.-smoothstep(.01,.49,length(q));
        gl_FragColor=vec4(C.rgb,C.a*gain);
        #include <colorspace_fragment>
      }`,
  })
  scene.add(new T.Points(geo,m))
}

// A soft cone per lamp bank gives the air depth below the skylights. The
// view-angle falloff keeps the silhouette invisible when crossing a shaft.
export function shafts(scene,clock){
  const pos=[],paint=[],radial=[]
  function shaft(x,y,z,r,h,dx,dz,c,gain){
    const col=new T.Color().setHex(c,T.LinearSRGBColorSpace)
    const n=22
    for(let i=0;i<n;i++){
      for(const [j,k] of [[i,0],[i,1],[i+1,1],[i+1,1],[i+1,0],[i,0]]){
        const a=j*Math.PI*2/n, u=Math.sin(a), v=Math.cos(a)
        pos.push(x+u*r*(1+k*1.7)+k*dx,y-k*h,z+v*r*(1+k*1.7)+k*dz)
        radial.push(u,k,v)
        paint.push(col.r,col.g,col.b,gain)
      }
    }
  }
  for(const s of [-1,1]){
    shaft(107+s*54,252,47,18,218,26,-28,0x7edaff,.15)
    shaft(137+s*68,180,-999,10,175,-s*22,8,0xffe6ba,.15)
    shaft(137+s*68,180,-891,10,175,-s*22,8,0xffe6ba,.15)
    shaft(137+s*65,228,-311,13,212,-s*28,6,0x54dbff,.095)
    shaft(-183,228,48+s*65,13,211,-22,-s*43,0xffc96f,.112)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('paint',new T.Float32BufferAttribute(paint,4))
  g.setAttribute('radial',new T.Float32BufferAttribute(radial,3))
  const m=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
    vertexShader:`
      attribute vec4 paint;
      attribute vec3 radial;
      varying vec4 C;
      varying vec3 eye,ray;
      void main(){
        C=paint;
        eye=position-cameraPosition;
        ray=radial;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 C;
      varying vec3 eye,ray;
      uniform float clock;
      void main(){
        float facing=max(0.,dot(normalize(eye),vec3(ray.x,0.,ray.z)));
        float h=1.-smoothstep(.01,.99,ray.y);
        float d=length(eye);
        float gain=h*facing*facing*exp(-.000012*d*d)*smoothstep(8.,41.,d);
        gain*=.87+.13*sin(ray.x*21.+ray.z*13.+clock*.49);
        gl_FragColor=vec4(C.rgb,C.a*gain);
        #include <colorspace_fragment>
      }`,
  })
  scene.add(new T.Mesh(g,m))
}
