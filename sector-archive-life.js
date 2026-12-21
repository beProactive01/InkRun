import * as T from 'three'
import {kit,V,tau} from './sector-archive-kit.js'
const {sin,cos,PI,abs}=Math

// One instanced surface describes both the fluted umbrella and the
// trailing threads. Each medusa has its own pulse travelling down the veil.
function medusae(scene,track,uniforms,random){
  const position=[],indices=[],centres=[]
  function patch(n,m,get){
    const first=position.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=position.length/3
      position.push(...get(i/n,j/m))
      if(a>first&&i&&j)indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1)
    }
  }
  patch(48,14,(a,h)=>[a*tau,h,0])
  patch(24,9,(a,h)=>[a*tau,h,2])
  for(let i=0;i<17;i++)patch(1,18,(u,h)=>[i*tau/17,h,u?1:-1])
  for(let i=0;i<37;i++){
    const q=track(5.9+i*.175)
    const r=(i%5===0?24:5)+random()*10
    centres.push(q.x+(i%2?1:-1)*(115+r+random()*24),40+random()*145,q.z,r)
  }
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('centre',new T.InstancedBufferAttribute(new Float32Array(centres),4))
  geo.setIndex(indices)
  geo.instanceCount=centres.length/4
  geo.boundingSphere=new T.Sphere(V(38,86,-131),382)
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec4 centre;
      uniform float clock,power;
      varying vec4 pr;
      varying float rim,dist,tint;
      void main(){
        float a=position.x,h=position.y,side=position.z;
        float phase=centre.x+clock*(1.03+.17*cos(centre.y));
        float pulse=sin(phase-3.*h);
        tint=.5+.5*sin(centre.x*.13+power);
        vec3 ax=vec3(cos(a),0.,sin(a));
        vec3 p;
        if(abs(side)==1.){
          float width=.017+.021*pow(.5+.5*cos(a*4.+.2),2.);
          float reach=1.1+1.52*(.5+.5*sin(a*11.+2.));
          p=ax*(.59+.2*sin(a*8.)+.16*sin(phase-8.*h));
          p+=vec3(.33*sin(a+phase-4.4*h),-reach*h,.29*cos(a+5.*h-phase))*h;
          p+=vec3(-sin(a),.06,cos(a))*width*side;
          rim=1.-h;
        }else{
          float angle=h*1.72;
          p=ax*sin(angle)*(1.+.11*pulse+.043*cos(12.*a));
          p.y=.13+.77*cos(angle)+(.072*cos(12.*a+.4)+.05*pulse)*h*h;
          if(side>1.)p*=vec3(.65,.59,.65);
          rim=1.-abs(dot(normalize(p),normalize(cameraPosition-centre.xyz)));
        }
        p=p*centre.w+centre.xyz;
        p.y+=sin(phase*.5)*3.5;
        dist=length(cameraPosition-p);
        pr=vec4(a,h,side,pulse);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec4 pr;
      varying float rim,dist,tint;
      void main(){
        float a=pr.x,h=pr.y;
        vec3 c=mix(vec3(.04,.79,1.),vec3(.94,.19,.63),tint);
        float lit;
        if(abs(pr.z)>.5&&abs(pr.z)<1.5){
          lit=(.32+.53*pow(.5+.5*sin(h*42.+pr.w*2.),3.))*rim;
        }else{
          float ribs=pow(.5+.5*cos(a*12.+.82*sin(5.*h+pr.w*.32)),15.);
          float dots=pow(.5+.5*cos(a*24.),6.)*smoothstep(.8,.95,cos(h*43.));
          float hem=smoothstep(.88,.985,h);
          lit=.092+.42*pow(rim,2.)+.47*ribs+.61*dots+.82*hem;
          if(pr.z>1.)lit*=.57;
          c+=vec3(.45,.73,.65)*hem;
        }
        gl_FragColor=vec4(c,lit*(1.-smoothstep(165.,365.,dist)));
        #include <colorspace_fragment>
      }
    `,
  })
  scene.add(new T.Mesh(geo,mat))
}

function shoal(scene,track,uniforms,random){
  const shape=kit()
  for(let j=0;j<16;j++){
    const p=track(.27+j*.76),s=j%2?1:-1
    for(let i=0;i<88;i++){
      const x=p.x+s*(139+random()*48)
      const y=55+111*(.5+.5*sin(j*1.9))+random()*14+sin(i*.12)*5
      const z=p.z+random()*70-35
      const L=1.3+random()*2.2
      const a=V(x-L,y,z),b=V(x+L,y,z)
      shape.tri(a,b,V(x,y+L*.44,z),0x133c5d)
      shape.tri(a,b,V(x,y-L*.27,z),i%3===0?0x67e7db:0x1a6992)
      shape.tri(a,V(x-L*1.54,y+.38*L,z),V(x-L*1.38,y-.37*L,z),0x4dabc2)
    }
  }
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 coat;uniform float clock;varying vec4 fish;
      void main(){
        vec3 p=position;
        p.x+=11.*sin(clock*.43+floor(p.z*.06));p.y+=sin(p.z+clock*2.);p.z+=sin(p.y*1.3+clock*3.);
        fish=vec4(coat.rgb/255.,1.-smoothstep(130.,330.,length(p-cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec4 fish;void main(){
      gl_FragColor=sRGBTransferEOTF(fish);
      #include <colorspace_fragment>
    }`})
  shape.flush(scene,mat)
}

// The leading edge, gills and tail share a travelling wing deformation.
function rays(scene,uniforms){
  const ray=kit()
  const pt=(u,v,bottom=false)=>{
    const f=abs(u)
    const length=(1.-f)*28+1
    return V(u*39,(bottom?-1:1)*3.45*sin(PI*v)*(1.-f)+f*3,16*f-12+v*length)
  }
  for(let i=-20;i<20;i++){
    for(let j=0;j<7;j++){
      for(const bottom of [false,true]){
        const p=(a,b)=>pt(a/20,b/7,bottom)
        const edge=j===0||j===6
        const c=edge?0x55cfd0:bottom&&abs(i)<6?0xb5e4e1:0x102a48
        ray.face(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),c)
      }
    }
  }
  for(const s of [-1,1]){
    ray.pipe(0x193954,V(s*5,0,-8),V(s*8,1,-16),1.6,0,9,.48)
    ray.pipe(0x8cfaf4,V(s*5,-1,-8),V(s*6,-1,-8),.6,0,9)
    for(let j=-2;j<3;j++)ray.beam(0x3e708d,V(1*s,-3.46,j),V(5*s,-3.13,j+.45),.38,.44)
  }
  ray.pipe(0x11344d,V(0,0,11),V(0,1,53),1.21,0,9,.15)
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 coat;
      uniform float clock;
      varying vec3 c;
      void main(){
        vec3 p=position;
        p.y+=15.*pow(abs(p.x)/39.,1.7)*sin(clock*1.22-abs(p.x)*.092);
        p.x+=sin(clock*.92-.15*p.z)*max(0.,p.z-15.)*.16;
        vec3 w=(modelMatrix*vec4(p,1.)).xyz;
        c=mix(coat.rgb/255.,vec3(.096,.477,.59),smoothstep(88.,335.,length(w-cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`varying vec3 c;void main(){
      gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
      #include <colorspace_fragment>
    }`})
  const host=new T.Group(),master=ray.flush(host,mat)
  for(const [x,y,z,s,a] of [[-180,123,206,1,.62],[-188,145,263,.64,.54],
    [157,134,204,.91,-1.18],[6,224,236,1.47,.37],[243,148,66,1.17,2.25]]){
    const o=master.clone()
    o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.set(.05,a,.34)
    scene.add(o)
  }
}

export function wildlife(scene,track,uniforms,random){
  medusae(scene,track,uniforms,random)
  shoal(scene,track,uniforms,random)
  rays(scene,uniforms)
  const dust=[]
  for(let j=0;j<11500;j++){
    const p=track(random()*32-1)
    dust.push(p.x+random()*180-90,random()*191,p.z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(dust,3))
  const dots=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;varying float light;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+clock*(1.8+sin(p.z)),192.);
        p.x+=2.*sin(clock*.44+p.z);
        vec4 m=modelViewMatrix*vec4(p,1.);
        light=smoothstep(3.,15.,-m.z)*(1.-smoothstep(65.,173.,-m.z));
        gl_PointSize=clamp(119./max(1.,-m.z),1.,5.);
        gl_Position=projectionMatrix*m;
      }`,
    fragmentShader:`varying float light;void main(){
      gl_FragColor=vec4(.28,.78,.94,light*(1.-smoothstep(.19,.5,length(gl_PointCoord-.5))));
    }`}))
  scene.add(dots)
  return {update(t,index){dots.material.uniforms.clock.value=t}}
}
