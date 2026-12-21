import * as T from 'three'

const common=`
 uniform float clock,power;
 varying vec3 P;
 float hash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.0973,.1099));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float noise(vec2 p){
   vec2 f=fract(p),q=floor(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
 }
 float trench(float z){
   return smoothstep(-420.,-195.,z)*(1.-smoothstep(14.,125.,z));
 }
 vec3 haze(float z){
   vec3 sea=mix(vec3(.11,.49,.55),vec3(.086,.267,.368),smoothstep(-670.,-252.,z));
   sea=mix(sea,vec3(.065,.378,.46),smoothstep(-50.,185.,z));
   sea=mix(sea,vec3(.195,.142,.37),trench(z));
   sea=mix(sea,vec3(.39,.21,.29),smoothstep(-692.,-551.,z)*(1.-smoothstep(-389.,-263.,z)));
   return mix(vec3(.11,.29,.393),sea,smoothstep(-1150.,-921.,z));
 }
 float fade(float d){return smoothstep(40.,355.,d);}
`
const end=`
 gl_FragColor=sRGBTransferEOTF(vec4(max(col,vec3(0)),alpha));
 #include <colorspace_fragment>
`
const surface=`
 vec3 eye=cameraPosition-P;
 float d=length(eye);
 eye/=max(.01,d);
 vec3 n=normalize(N);
 if(dot(n,eye)<0.)n=-n;
 float side=pow(max(0.,1.-dot(n,eye)),3.);
 vec3 r=reflect(-eye,n);
 float light=dot(n,normalize(vec3(-.57,.83,.31)));
 float lum=.53+.26*smoothstep(-.1,.11,light)+.29*smoothstep(.5,.57,light);
 float phase=(390.-P.z)/342.;
 float on=smoothstep(-.055,.015,power-phase);
 float angle=(P.x+P.z*.56+P.y*.32)*.085;
 float bay=.5+.5*sin(angle+.42*sin(.1*P.z+clock*.21));
 float tint=trench(P.z);
 vec3 rim=mix(vec3(.061,.44,.54),vec3(.36,.19,.56),tint);
 vec3 C=paint.rgb;
 vec3 col=C*lum*mix(vec3(.71,.88,.98),vec3(1.,1.,1.),bay);
 float k=paint.a;
 if(k<1.5||k>7.5){
   vec3 wall=abs(n);
   vec2 uv=vec2(P.x*wall.z+P.z*wall.x+P.x*wall.y,P.y+P.z*wall.y);
   float textureGrain=noise(uv*vec2(2.,11.));
   float beam=pow(max(0.,1.-abs(r.y-.48)),16.);
   float panel=pow(abs(sin(3.12*r.x+1.89*r.z)),9.);
   float glint=(.56*panel+beam*.86)*(.63+.37*bay);
   float wet=sin(angle*4.2+clock*.8+sin(P.x*.77+clock*.38))+
             cos(P.x*.28-P.z*.24+sin(P.z*.73-clock*.24));
   col*=.94+textureGrain*.096;
   col+=rim*(.33*side+.115*glint+.24*smoothstep(1.55,1.96,wet)*bay);
   if(k>.5&&k<1.5){
     float strip=pow(max(0.,1.-abs(r.y+.13)),20.);
     col*=vec3(.85,.77,.64)*(.88+.14*panel);
     col+=vec3(1.,.66,.26)*(.38*glint+.46*strip+.3*side);
     col+=vec3(.3,.55,.66)*pow(panel,4.)*.38;
   } else if(k>7.5){
     // Interlocking enamel panels with a narrow lip and a countersunk
     // fixing in each corner. Interrupt the rhythm with vent louvers.
     vec2 pi=vec2(P.z+P.x*.08,P.y);
     vec2 id=floor(pi/vec2(14.25,11.));
     vec2 panel=abs(mod(pi,vec2(14.25,11.))-vec2(7.125,5.5));
     vec2 edge=vec2(7.125,5.5)-panel;
     float seam=min(edge.x,edge.y);
     float aa=clamp(fwidth(seam),.015,.31);
     float joint=1.-smoothstep(.079,.1+aa,seam);
     float lip=1.-smoothstep(.038,.052+aa,abs(seam-.19));
     float rivet=1.-smoothstep(.088,.113+aa,length(edge-.52));
     float grille=step(.84,hash(id))*smoothstep(1.1,1.23,seam)*step(.27,fract(pi.y*1.15));
     col*=.94+.28*hash(id+4.1)-joint*.76-rivet*.81-grille*.46;
     col+=vec3(.1,.17,.2)*lip;
   }
 } else if(k<3.5){
   col=C*1.22;
   if(k>2.5){
     float blink=pow(.5+.5*sin(P.z*.11+clock*3.),6.);
     col=mix(vec3(1.,.53,.106)*(.87+.43*blink),C*(1.02+.32*blink),on);
   }
 } else if(k<4.5){
   vec2 tile=abs(mod(P.xz,vec2(7.5,9.5))-vec2(3.75,4.75));
   float seam=min(tile.x,tile.y);
   float pix=clamp(fwidth(seam),.01,.36);
   float lip=1.-smoothstep(.038,.05+pix,abs(seam-.19));
   float grout=1.-smoothstep(.04,.06+pix,seam);
   col*=1.-.75*grout;
   col+=vec3(.095,.21,.24)*lip;
   vec2 ref=P.xz-eye.xz*77./max(.08,eye.y);
   float glaze=.26+.68*pow(abs(sin(ref.y*.076)),3.);
   float streak=noise(P.xz*vec2(.29,1.3));
   col+=rim*glaze*(.21+.25*streak+side*.54);
   col+=vec3(.49,.3,.104)*pow(.5+.5*cos(ref.x*.58),7.)*streak;
 } else if(k<5.5){
   float strata=noise(vec2(P.y*.39,P.x*.034+P.z*.05));
   col*=.59+.46*strata;
   col+=rim*(.25*side+.17*max(0.,n.y));
 } else if(k<6.5){
   vec2 q=P.xz*vec2(.16,.33)+clock*.39;
   float foam=noise(q)*.64+noise(q*2.2)*.36;
   vec2 ref=P.xz-eye.xz*69./max(.084,eye.y)+vec2(foam*7.,foam*2.);
   float stripes=pow(.5+.5*cos(ref.y*.154),6.)+.52*pow(.5+.5*sin(ref.x*.32),5.);
   col=vec3(.045,.18,.27)+rim*(foam+.27*side)+vec3(.85,.47,.11)*stripes*(.7*foam+.42*side);
   col+=vec3(.38,.51,.59)*smoothstep(.7,.77,foam);
 } else {
   col=C*(.63+.57*smoothstep(-.35,.31,sin(clock*4.+P.x*.09)));
 }
 float mist=fade(d);
 vec3 fog=haze(cameraPosition.z);
 float depot=smoothstep(-668.,-555.,P.z)*(1.-smoothstep(-380.,-283.,P.z));
 float rack=exp(-abs(P.y-62.)*.065)+exp(-abs(P.y-129.)*.06);
 col+=vec3(.49,.18,.05)*depot*(.11+.76*rack)*(.29+.71*bay);
 col=mix(col,fog,mist);
 col=mix(col,fog,.36*(1.-smoothstep(0.,35.,P.y))*smoothstep(20.,126.,d));
 float alpha=1.;
`
const ocean=`
 vec3 v=normalize(P-cameraPosition);
 float u=clamp(.43+v.y*.79+.0014*(cameraPosition.y-80.),0.,1.);
 vec2 xy=v.xz/(.44+max(.01,v.y))*vec2(11.,18.)+cameraPosition.xz*.038;
 float a=noise(xy+clock*.049);
 float b=noise(2.16*xy-clock*.092);
 float glint=smoothstep(.55,.71,a*.64+b*.36);
 vec3 deep=haze(cameraPosition.z);
 float indigo=trench(cameraPosition.z);
 vec3 high=mix(vec3(.12,.84,.85),vec3(.5,.41,.96),indigo);
 float lines=.79*sin(v.x*21.+v.z*29.+sin(v.y*4.)+clock*.13)+.21*sin(v.x*37.+v.z*45.);
 float shaft=pow(.5+.5*lines,8.);
 float crest=noise(4.8*xy+clock*.12);
 vec3 col=mix(deep*.62,high,u*u)+vec3(.41,.73,.74)*(glint*.39+shaft*.57+crest*.13)*u;
 col+=vec3(.66,.92,.87)*smoothstep(.55,1.,v.y)*(.42+.58*glint);
 float alpha=1.;
`

export function optics(scene) {
  const clock={value:0},power={value:0},uniforms={clock,power}
  function mat(code,attrs=false,extra={}){
    const outputs=attrs?'varying vec4 paint; varying vec3 N;':''
    return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
      vertexShader:(attrs?'attribute vec4 coat;':'')+outputs+`
        varying vec3 P;
        void main(){
          P=(modelMatrix*vec4(position,1.)).xyz;
          `+(attrs?'paint=vec4(coat.rgb/255.,coat.a);N=mat3(modelMatrix)*normal;':'')+`
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        }`,
      fragmentShader:outputs+common+'void main(){'+code+end+'}',...extra})
  }
  const sea=new T.Mesh(new T.SphereGeometry(1370,28,18),mat(ocean,false,{depthWrite:false,side:T.BackSide}))
  sea.onBeforeRender=(r,s,camera)=>sea.matrixWorld.setPosition(camera.position)
  sea.frustumCulled=false
  sea.renderOrder=-8
  scene.add(sea)
  const opaque=mat(surface,true)
  const glass=mat(`
    vec3 q=cameraPosition-P;
    float side=pow(1.-abs(dot(normalize(N),normalize(q))),3.);
    float gleam=smoothstep(.92,1.,cos(P.z*.13-P.x*.081+P.y*.17+sin(P.z*.29)));
    float alpha=(.045+side*.29+.041*gleam);
    vec3 col=mix(vec3(.25,.91,1.),vec3(.78,.56,.99),trench(P.z));
    float fog=fade(length(q));
    col=mix(col,haze(cameraPosition.z),fog);
    alpha=mix(alpha,1.,fog);
  `,true,{transparent:true,depthWrite:false,forceSinglePass:true})
  const rays=mat(`
    float dist=length(cameraPosition-P);
    float alpha=.27*paint.r*(1.-fade(dist))*smoothstep(0.,45.,dist)*smoothstep(0.,150.,P.y);
    alpha*=.71+.29*sin(P.z*.6+P.x*.42+clock*.72);
    vec3 col=mix(vec3(.45,.91,.96),vec3(.84,.53,.99),trench(P.z));
  `,true,{blending:T.AdditiveBlending,depthWrite:false,transparent:true,forceSinglePass:true})
  return {opaque,glass,rays,uniforms}
}


// Camera-facing pools of light around the bulkhead and platform lamps.
// Each halo uses scene depth, so it disappears behind the steel ribs.
export function lanterns(scene,uniforms,lights){
  const positions=[],colors=[],sizes=[]
  for(let i=0;i<lights.length;i+=5){
    positions.push(lights[i],lights[i+1],lights[i+2])
    sizes.push(lights[i+3])
    colors.push(...new T.Color(lights[i+4]).toArray())
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('paint',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,power;
      attribute vec3 paint;
      attribute float size;
      varying vec4 C;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float d=length(p.xyz);
        gl_PointSize=clamp(size*950./max(1.,d),1.,224.);
        float lit=.58+.42*smoothstep(-.2,0.,power-(390.-position.z)/342.);
        C=vec4(paint,lit*(.51+.06*sin(clock*2.+position.z))*(1.-smoothstep(80.,320.,d))*smoothstep(3.,16.,d));
      }`,
    fragmentShader:`
      varying vec4 C;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float r=length(uv)*2.;
        float glow=.42*pow(max(0.,1.-r),2.8)+.23*exp(-48.*abs(uv.y)-9.*abs(uv.x));
        gl_FragColor=vec4(C.rgb,C.a*glow);
        #include <colorspace_fragment>
      }`
  })
  scene.add(new T.Points(geometry,mat))
}
