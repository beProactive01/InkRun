// Original geometry for the mountain facilities. No image maps or external
// meshes. Bake static parts in world space, leaving only the machinery mobile.
import * as T from 'three'

const { PI, cos, sin } = Math
const turn = 2 * PI
export const steel = 0x38465f, dark = 0x192643, red = 0xe04731, brass = 0xe8983c
export const white = 0xd2e0ea, snow = 0xdbecff, pane = 0x416582, amber = 0xffbb54, aqua = 0x6df3fe
export const METAL = 0, GLASS = 1, LAMP = 2, SNOW = 3, ICE = 4, ROCK = 5, BLINK = 6, PINE = 7

export function ring(x,y,z,r,n,phase=0) {
  return Array.from({length:n},(_,i)=>{
    const a=phase+turn*i/n
    return [x+r*cos(a),y,z+r*sin(a)]
  })
}

export function batch(cellSize=0) {
  // Keep whole triangles, including their vertex colours and flat normals.
  // Spatial batches let the renderer reject off-camera scenery at full detail.
  const cells=cellSize?new Map():null
  const vertices = [], paint = []
  function triangle(a,b,c,color,kind=METAL) {
    if(cells){
      const x=Math.floor((a[0]+b[0]+c[0])/(3*cellSize))
      const z=Math.floor((a[2]+b[2]+c[2])/(3*cellSize))
      const key=x+','+z
      if(!cells.has(key))cells.set(key,batch())
      cells.get(key).triangle(a,b,c,color,kind)
      return
    }
    vertices.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2])
    const r=color>>16, g=color>>8&255, l=color&255
    paint.push(r,g,l,kind,r,g,l,kind,r,g,l,kind)
  }
  function wall(a,b,c,d,color,kind) {
    triangle(a,b,c,color,kind)
    triangle(a,c,d,color,kind)
  }
  function join(lower,upper,color,kind) {
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length
      wall(lower[i],upper[i],upper[j],lower[j],color,kind)
    }
  }
  function cap(loop,color,kind,flip=false) {
    for(let i=1;i<loop.length-1;i++) {
      if(flip)triangle(loop[0],loop[i],loop[i+1],color,kind)
      else triangle(loop[0],loop[i+1],loop[i],color,kind)
    }
  }
  function block(x,y,z,w,h,d,color,kind=METAL,yaw=0) {
    const c=cos(yaw),s=sin(yaw)
    const lower=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[
      x+(u*w*c+v*d*s)*.5,y-h*.5,z+(v*d*c-u*w*s)*.5,
    ])
    const upper=lower.map(([x,y,z])=>[x,y+h,z])
    join(lower,upper,color,kind)
    cap(lower,color,kind,true)
    cap(upper,color,kind)
  }
  function drum(x,y,z,r,h,color,kind=METAL,n=16,r2=r) {
    const low=ring(x,y-h*.5,z,r,n), high=ring(x,y+h*.5,z,r2,n)
    join(low,high,color,kind)
    cap(low,color,kind,true)
    cap(high,color,kind)
  }
  function rod(a,b,r,color,kind=METAL,n=5,r2=r) {
    const up=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const side=new T.Vector3(1,0,0)
    if(Math.abs(up.x)>.93)side.set(0,0,1)
    side.cross(up).normalize()
    const other=new T.Vector3().crossVectors(side,up)
    const low=[],high=[]
    for(let i=0;i<n;i++) {
      const u=cos(turn*i/n),v=sin(turn*i/n)
      const x=side.x*u+other.x*v,y=side.y*u+other.y*v,z=side.z*u+other.z*v
      low.push([a[0]+x*r,a[1]+y*r,a[2]+z*r])
      high.push([b[0]+x*r2,b[1]+y*r2,b[2]+z*r2])
    }
    join(low,high,color,kind)
    cap(low,color,kind,true)
    cap(high,color,kind)
  }
  function mesh(material) {
    if(cells){
      const group=new T.Group()
      for(const cell of cells.values())group.add(cell.mesh(material))
      cells.clear()
      return group
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('paint',new T.Uint8BufferAttribute(paint,4,false))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    vertices.length=paint.length=0
    return new T.Mesh(geo,material)
  }
  return {triangle,wall,join,cap,block,drum,rod,mesh}
}

const light = `
  const vec3 sun=vec3(-.335,.283,-.899);
  float hash(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.0921,.1099));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p) {
    vec2 f=fract(p),s=f*f*(3.-2.*f),i=floor(p);
    return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
  }
  float flakes(vec2 p) {
    return .52*noise(p)+.31*noise(p*2.35)+.17*noise(p*6.33);
  }
  vec3 haze(vec3 d) {
    float face=max(0.,dot(d,sun));
    return mix(vec3(.48,.62,.86),vec3(1.,.67,.57),pow(face,6.));
  }
  uniform float clock;
  varying vec3 w;
`
const output = `
    gl_FragColor=sRGBTransferEOTF(vec4(max(col,vec3(0.)),1.));
    #include <colorspace_fragment>
`

export function snowMaterial(clock) {
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock},
    vertexShader:`
      attribute vec4 paint;
      varying vec3 w,N,C;
      varying float k;
      void main(){
        vec4 pt=modelMatrix*vec4(position,1.);
        w=pt.xyz;
        N=mat3(modelMatrix)*normal;
        C=paint.rgb/255.;
        k=paint.w;
        gl_Position=projectionMatrix*viewMatrix*pt;
      }`,
    fragmentShader:light+`
      varying vec3 N,C;
      varying float k;
      void main() {
        vec3 n=normalize(N);
        vec3 v=cameraPosition-w;
        float d=length(v);
        v/=max(d,.01);
        float y=n.y;
        float key=dot(n,sun);
        float rim=pow(1.-abs(dot(v,n)),3.);
        float bright=smoothstep(-.05,.14,key);
        vec3 direct=vec3(1.,.63,.38);
        vec3 cold=vec3(.37,.51,.78);
        vec3 bounce=vec3(.093,.12,.22);
        vec3 col;
        if (k<1.5) {
          // Baked panels catch a soft, broad strip of the sunrise.
          vec3 ref=reflect(-v,n);
          float glint=pow(max(0.,dot(ref,sun)),12.);
          if(k<.5) {
            vec2 p=vec2(w.x*.62+w.z*.35,w.y*.72+w.x*.25);
            float m=.97+.055*noise(p);
            col=C*(vec3(.62,.70,.86)+.19*y+.36*bright*direct)*m;
            col+=.09*rim*vec3(.75,.82,1.)+.12*glint*direct;
          }else{
            float shine=smoothstep(-.12,.02,ref.y);
            col=C*(.54+.25*key)+shine*.22*vec3(.38,.68,.91);
            col+=vec3(.66,.92,1.)*(.2*rim+.38*glint);
            col+=vec3(.2,.14,.1)*smoothstep(.76,.8,sin(7.*ref.y));
          }
        } else if(k<2.5 || (k>5.5&&k<6.5)) {
          float glow=k>5.5?.72+.61*pow(max(0.,cos(clock*3.3+w.z*.037)),8.):1.21;
          col=C*glow;
        } else if (k>6.5) {
          col=C*(.62+.22*y+.29*bright)+rim*vec3(.05,.08,.11);
        } else {
          // Granite strata, ridges under fresh powder and blue glacier ice.
          vec2 q=vec2(w.x*.056+w.z*.044,w.y*.076+w.z*.019);
          float f=flakes(q);
          float drift=flakes(vec2(w.x*.086-w.y*.017+w.z*.047,w.z*.052+w.y*.014));
          float wind=drift+.22*f;
          vec3 litSnow=mix(vec3(.48,.61,.83),vec3(.76,.84,.99),.5+.5*y);
          litSnow+=vec3(.35,.142,.051)*bright+.135*direct*max(0.,key);
          litSnow*=.88+.19*smoothstep(.36,.76,wind);
          litSnow+=.025*noise(w.xz*.98);
          if (k<3.5) {
            col=litSnow*C*1.07;
          } else if (k<4.5) {
            float seam=flakes(vec2(w.x+w.z*.6+w.y*.032,w.y*.042));
            float light=.45+.26*y+.21*key+.18*bright;
            float cracks=smoothstep(.59,.66,seam)+.28*smoothstep(.61,.644,drift);
            col=C*light+vec3(.052,.18,.24)*cracks;
            col+=vec3(.11,.23,.32)*rim+.2*pow(max(0.,dot(reflect(-v,n),sun)),7.);
            col=mix(col,litSnow,smoothstep(.65,.72,.61*y+f*.41));
          } else {
            float grain=.38*drift+.29*f;
            float flank=smoothstep(.58,.66,grain+.46*y+smoothstep(45.,239.,w.y)*.11);
            vec3 stone=C*(.52+.4*bright+.15*y+.12*key);
            stone+=vec3(.047,.054,.062)*smoothstep(.41,.51,f)+rim*.057;
            stone+=vec3(.093,.022,.003)*bright;
            col=mix(stone,litSnow,flank);
          }
        }
        // Inversions fill the lower cirques while summits remain clear.
        vec3 air=haze(-v);
        float low=1.-smoothstep(-25.,68.,w.y);
        float fog=1.-exp(-.0013*max(0.,d-32.)*(1.+.64*low));
        col=mix(col,air,min(.985,fog+.34*smoothstep(590.,1280.,d)));
        col=mix(col,vec3(.69,.76,.90),.41*low*smoothstep(40.,190.,d));
      `+output+'}',
  })
}

export function dawn(scene,clock) {
  scene.background=new T.Color(0x93a9dc)
  scene.fog=new T.FogExp2(0x98a4cd,.00193)
  const key=new T.DirectionalLight(0xffe0c6,2.25)
  key.position.set(-110,118,-285)
  scene.add(key,new T.HemisphereLight(0xd0edff,0x786fb7,1.5))
  const sky=new T.Mesh(new T.SphereGeometry(1,30,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{clock},
    vertexShader:`
      varying vec3 w;
      void main(){
        w=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*w,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:light+`
      void main(){
        vec3 d=normalize(w);
        float h=d.y;
        float r=distance(d,sun);
        float facing=pow(max(0.,dot(sun,d)),3.);
        vec3 col=mix(vec3(.57,.60,.87),vec3(.99,.58,.60),facing);
        col=mix(col,vec3(.143,.241,.55),smoothstep(.075,.54,h));
        col=mix(col,vec3(.026,.047,.19),smoothstep(.43,.91,h));
        // Alpenglow on high cirrus. A few stars and fading aurora remain.
        vec2 uv=d.xz/(max(.0,h)+.085);
        float t=clock*.013;
        vec2 sheet=uv*vec2(1.5,4.3)+t*.37;
        float cloud=flakes(sheet+noise(sheet*.3));
        col+=vec3(.27,.22,.27)*smoothstep(.475,.74,cloud)*(1.-smoothstep(.205,.51,h));
        vec2 p=d.xz/(max(h,0.)+1.)*289.;
        float star=hash(floor(p));
        col+=step(.895,star)*(1.-smoothstep(.017,.151,distance(fract(p),vec2(.5))))*smoothstep(.27,.64,h)*(.69+.29*sin(t*65.+star*721.));
        float u=d.x+.51*d.z;
        float rim=.52+.071*sin(u*6.+t)+.045*sin(u*11.-t);
        float veil=exp(-abs(h-rim)*10.)*(.39+.61*noise(vec2((u+.12*sin(u*5.+t))*127.+5.*h,t)));
        col+=vec3(.02,.41,.37)*veil*smoothstep(-.74,.26,u);
        col+=vec3(.52,.36,.136)*exp(-r*5.85);
        col+=vec3(.17,.15,.096)*exp(-abs(.092-r)*105.);
        col+=vec3(.093,.068,.039)*exp(-abs(.146-r)*361.);
        col=mix(col,vec3(1.06,1.,.81),1.-smoothstep(.073,.074,r));
        // Remote ridgelines remain at infinity behind the traversable peaks.
        float a=atan(d.x,-d.z)*3.6;
        for(int i=0;i<3;i++){
          float j=float(i);
          float ridge=.016+.181*flakes(vec2(a*1.51,j*4.67))+.023*noise(vec2(a*21.,j))-.049*j;
          float mask=1.-smoothstep(ridge-.001,ridge+.001,h);
          vec3 color=mix(haze(d),vec3(.39,.48,.73),.14+j*.23)+.099*smoothstep(ridge-.044,ridge,h);
          col=mix(col,color,mask);
        }
        col=mix(col,vec3(.64,.71,.87),1.-smoothstep(-.21,-.015,h));
      `+output+'}',
  }))
  sky.frustumCulled=false
  sky.renderOrder=20
  scene.add(sky)
}
