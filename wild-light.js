import * as T from 'three'
import { dawn, snowMaterial } from './sector-pass-kit.js'

const air=`
  varying vec3 w;
  uniform float clock;
  float rand(vec2 p){
    vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(rand(i),rand(i+vec2(1.,0.)),f.x),mix(rand(i+vec2(.0,1.)),rand(i+1.),f.x),f.y);
  }
  float cloud(vec2 p){return noise(p)*.58+noise(p*2.17)*.29+noise(p*5.1)*.13;}
  vec3 haze(vec3 d){
    float low=smoothstep(-.52,.27,d.y);
    #ifdef SEA
      float cold=smoothstep(-1040.,-218.,cameraPosition.z);
      return mix(vec3(.10,.185,.31),mix(vec3(.17,.30,.56),vec3(.13,.60,.71),cold),low);
    #else
      return mix(vec3(.87,.32,.132),vec3(.71,.30,.31),low)+.14*max(0.,d.x);
    #endif
  }
`
const output=`
  gl_FragColor=sRGBTransferEOTF(vec4(clamp(col,0.,1.),1.));
  #include <colorspace_fragment>
`
export function wildLight(scene,id,clock,den){
  const sea=id==='archive'
  if(id==='pass'){
    dawn(scene,clock)
    return snowMaterial(clock)
  }
  const defines=sea?{SEA:1}:{}
  const key=new T.DirectionalLight(sea?0xc0ffff:0xffc382,2.32)
  key.position.set(130,241,-93)
  scene.add(key,new T.HemisphereLight(sea?0x97f4ff:0xfbc9ab,sea?0x455486:0xcb4332,1.38))
  scene.fog=new T.FogExp2(sea?0x296c92:0xa64d50,sea?.0035:.0021)
  const sky=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    uniforms:{clock},defines,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 w;void main(){
      w=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader:air+`
    void main(){
      vec3 d=normalize(w);
      vec2 uv=d.xz/(.21+max(0.,d.y));
      float t=.014*clock;
      vec3 col=haze(d);
      #ifdef SEA
        vec2 p=uv*3.1+cameraPosition.xz*.006;
        float sun=dot(d,normalize(vec3(.25,1.,-.16)));
        float f=cloud(p*vec2(3.,6.)+t*2.);
        float waves=cloud(p*vec2(3.7,8.)-f-t*4.);
        float sheen=smoothstep(.34,.74,waves)*.46+.33*f;
        float shafts=pow(max(0.,.5+.36*sin(d.x*45.+d.z*17.+t)+.14*sin(d.x*87.-d.z*45.)),3.);
        vec3 surface=vec3(.09,.59,.72)+vec3(.59,.41,.32)*sheen+vec3(.29,.54,.63)*pow(max(0.,sun),16.);
        col=mix(col,surface,smoothstep(.09,.85,d.y));
        col+=vec3(.12,.32,.34)*shafts*smoothstep(-.2,.7,d.y);
      #else
        vec3 sun=normalize(vec3(.66,.37,-.79));
        float r=distance(sun,d);
        vec2 p=uv*vec2(2.6,5.7)+t;
        float smoke=cloud(p+cloud(p*.3)+t*1.6);
        vec3 amber=vec3(1.,.55,.27);
        col=mix(col,vec3(.16,.089,.24),smoothstep(.09,.8,d.y));
        col+=amber*pow(max(0.,dot(d,sun)),6.)*.53;
        vec3 sky=mix(vec3(.22,.13,.25),vec3(1.,.57,.31),smoothstep(.28,.81,smoke));
        col=mix(col,sky,smoothstep(.35,.69,smoke)*smoothstep(.02,.39,d.y));
        col+=vec3(.52,.31,.15)*exp(-r*6.6);
        col=mix(col,vec3(1.,.94,.71),1.-smoothstep(.123,.125,r));
      #endif
      float a=atan(d.x,-d.z);
      for(int i=0;i<3;i++){
        float j=float(i);
        float rim=cloud(vec2(a*5.,5.*j))*.31-.055*j+.016*noise(vec2(a*132.,j));
        vec3 distant=haze(d)*(.965-.051*j);
        col=mix(col,distant,1.-smoothstep(rim-.002,rim+.002,d.y));
      }
    `+output+'}',
  }))
  sky.frustumCulled=false;sky.renderOrder=30;scene.add(sky)
  const quarry=den?new T.Vector4(den.centre.x,den.centre.z,den.right.x,den.right.z):null
  return new T.ShaderMaterial({
    uniforms:{clock,quarry:{value:quarry}},defines,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 paint;varying vec3 w,N;varying vec4 c;
      void main(){
        c=vec4(paint.rgb/255.,paint.a);
        N=mat3(modelMatrix)*normal;
        w=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:air+`
      varying vec4 c;varying vec3 N;
      uniform vec4 quarry;
      void main(){
        vec3 v=cameraPosition-w;
        float d=length(v);v/=max(.01,d);
        #ifdef SEA
          // At full haze the final mix below is independent of surface light.
          if(d>=930.){
            vec3 sky=mix(haze(-v),vec3(.12,.51,.63),smoothstep(.1,.55,-v.y));
            gl_FragColor=sRGBTransferEOTF(vec4(sky,1.));
            #include <colorspace_fragment>
            return;
          }
        #endif
        vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;
        float k=dot(n,normalize(vec3(.55,.88,-.38)));
        float edge=pow(max(0.,1.-dot(n,v)),3.);
        float sun=.13*smoothstep(-.06,.05,k)+.24*smoothstep(.39,.5,k);
        vec2 q=vec2(w.x*.05+w.z*.034,w.y*.06-w.z*.051);
        float tex=cloud(q);
        float grain=noise(q*12.);
        vec3 col=c.rgb*(.51+sun+.14*n.y);
        if(c.a>4.5 && c.a<5.5){
          float band=smoothstep(.39,.55,fract(w.y*.094+.46*tex+.21*cloud(q*3.5)));
          col*=.51+tex*.65+.17*band+.13*grain;
        }
        #ifdef SEA
          float wave=cloud(w.xz*.053+w.y*.023+vec2(.046,-.12)*clock);
          float shine=1.-smoothstep(.0,.071,abs(wave-.54));
          if(c.a>7.5){
            // Pitted enamel, tide marks and exposed bronze on the wreck.
            vec2 uv=vec2(w.x+w.z*.93,w.y);
            float patina=cloud(uv*vec2(1.41,.47)+grain*.25);
            float chips=patina+.19*noise(uv*6.4)+.15*grain;
            vec3 metal=mix(vec3(.34,.17,.083),vec3(.1,.21,.22),smoothstep(.81,.91,chips));
            col*=.8+.29*patina+.16*grain;
            col=mix(col,metal,smoothstep(.865,.917,chips)*.85);
            col+=vec3(.21,.23,.19)*pow(max(0.,dot(n,normalize(v+vec3(.55,.88,-.38)))),28.);
          }
          float ray=pow(.5+.5*sin(w.x*.041+w.y*.028+w.z*.037+tex*.5+clock*.14),5.);
          col+=vec3(.024,.124,.175)*(.56+.7*n.y+edge);
          col+=vec3(.059,.215,.213)*(shine*.57+.22*ray)*(.59+.41*n.y);
          col+=.07*grain*vec3(.24,.66,.8);
          float fog=1.-exp(-.00345*max(0.,d-49.));
        #else
          float heat=exp(-.024*max(0.,w.y-17.));
          col+=vec3(.095,.085,.16)*(.44+.77*edge);
          col+=vec3(.67,.16,.041)*heat*(.7-.48*n.y);
          col+=vec3(.17,.063,.022)*sun;
          if(c.a>7.5){
            // Quarry floor and fresh cuts. Two distinct scales of grain,
            // mineral seams and cooler pools of shade at the foot of the rock.
            vec2 uv=c.a>8.5 ? vec2(w.x+w.z*.7,w.y*1.58+w.x*.3) : w.xz;
            float rough=noise(uv*.96)+.47*noise(uv*3.4)+.23*noise(uv*8.5);
            float cut=cloud(uv*.34+vec2(tex,grain*.09));
            float split=abs(cut-.42-.1*noise(uv*.21));
            float width=max(.002,fwidth(split));
            float vein=(1.-smoothstep(.001,.012+width,split))*min(1.,.014/width);
            vein*=smoothstep(.32,.76,noise(uv*.41+tex));
            float chips=smoothstep(.22,.27,cut)+smoothstep(.56,.63,cut);
            col*=.47+.18*chips+.27*rough;
            col+=vec3(.13,.049,.038)*smoothstep(.53,.61,tex);
            col=mix(col,vec3(.094,.064,.14),vein*.52);
            if(c.a<8.5){
              vec2 l=mat2(quarry.z,-quarry.w,quarry.w,quarry.z)*(w.xz-quarry.xy);
              vec2 b=vec2(abs(l.x),l.y);
              float shade=smoothstep(9.,22.,length((b-vec2(28.,5.))*vec2(1.1,.89)));
              shade*=smoothstep(-32.,-18.,l.y+rough*2.);
              float rail=abs(l.x-.005*pow(max(0.,l.y+7.),2.));
              col=mix(col,vec3(.06,.054,.12),.44*(1.-shade)+.37*(1.-smoothstep(1.9,3.4,rail+cut)));
              col+=vec3(.69,.19,.035)*vein*smoothstep(.55,.77,tex)*smoothstep(14.,23.,b.x);
            }
          }
          if(c.a>3.5 && c.a<4.5){
            vec2 f=w.xz*.038+vec2(w.y*.031,w.y*.028+clock*.57);
            float flow=cloud(f+cloud(f*.32+clock*.11));
            float crust=cloud(f*1.5+vec2(.0,w.y*.025)-clock*.08);
            col=mix(vec3(.61,.055,.03),vec3(1.,.41,.035),smoothstep(.27,.64,flow));
            col=mix(col,vec3(1.,.82,.21),smoothstep(.58,.66,crust));
            col=mix(vec3(.27,.11,.158),col,smoothstep(.24,.32,flow+.21*crust));
          }
          float fog=1.-exp(-.00235*max(0.,d-46.));
        #endif
        if(c.a>1.5 && c.a<2.5)col=c.rgb*1.19;
        if(c.a>5.5 && c.a<7.5)col=c.rgb*(.87+.32*cos(w.y*.08+clock*2.));
        float horizon=smoothstep(410.,930.,d);
        col=mix(col,haze(-v),min(1.,fog));
        vec3 mist=haze(-v);
        #ifdef SEA
          float causticGlow=pow(max(0.,.49+.46*sin(w.x*.058+w.z*.033+.035*w.y+clock*.16)),4.);
          col+=vec3(.009,.068,.071)*causticGlow*smoothstep(9.,85.,d)*(1.-horizon);
          mist=mix(mist,vec3(.12,.51,.63),smoothstep(.1,.55,-v.y));
        #else
          float smoke=cloud(.005*w.xz+vec2(w.y*.018,clock*.053));
          col+=vec3(.085,.045,.043)*smoothstep(.4,.7,smoke)*smoothstep(15.,91.,d);
          mist=mix(mist,vec3(.44,.22,.33),smoothstep(.18,.52,-v.y));
        #endif
        col=mix(col,mist,horizon);
      `+output+'}',
  })
}

// Three different fields follow the camera without rebuilding the buffers.
export function motes(scene,id,clock,random) {
  const positions=[],sea=id==='archive',ash=id==='forge'
  for(let i=0;i<2600;i++)positions.push(random(),random(),random())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const mat=new T.ShaderMaterial({
    uniforms:{clock,flow:{value:sea?.014:ash?.054:-.029},tone:{value:new T.Color(sea?0xacf9ff:ash?0xff9833:0xe1edff)}},
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,flow;
      varying float fade;
      void main(){
        vec3 p=position*200.+vec3(2.,200.*flow,.8)*clock;
        p.x+=sin(p.y*.16+clock)*1.7;
        p=mod(p-cameraPosition,vec3(200.))-100.;
        float d=length(p);
        fade=(1.-smoothstep(36.,98.,d))*smoothstep(4.,17.,d)*(.31+.55*position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
        gl_PointSize=clamp(160./d,1.3,8.);
      }`,
    fragmentShader:`
      uniform vec3 tone; varying float fade;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tone,fade*(1.-smoothstep(.06,.5,r)));
        #include <colorspace_fragment>
      }`
  })
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  scene.add(points)
}
