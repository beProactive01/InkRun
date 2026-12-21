import * as T from 'three'

// Room lighting is baked into the two maps' own shaders. They share the
// overworld render targets, edge filter and sharpen pass, but have no sky or
// water shadow map from the overworld. The intermediate target is linear.
export function operationPost() {
  const texel = { value: new T.Vector2() }
  const pic = { value: null }, dep = { value: null }, bloom = { value: null }
  const hot = { value: 0 }, clip = { value:new T.Vector2() }
  const vertexShader = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const material = (fragmentShader,uniforms) => new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
  })
  const extract = material(`
    varying vec2 uv0;
    uniform sampler2D pic;
    uniform vec2 texel;
    vec3 light(vec2 p) {
      vec3 c=texture2D(pic,p).rgb;
      float lum=dot(c,vec3(.26,.6,.14));
      float peak=max(c.r,max(c.g,c.b));
      return c*smoothstep(.60,.97,lum*.72+peak*.28);
    }
    void main(){
      vec2 d=texel*1.35;
      vec3 c=light(uv0+d)+light(uv0-d)+light(uv0+vec2(d.x,-d.y))+light(uv0+vec2(-d.x,d.y));
      gl_FragColor=vec4(c*.25,1.);
    }
  `,{pic,texel})
  const finish = material(`
    varying vec2 uv0;
    uniform sampler2D pic,dep,bloom;
    uniform vec2 texel,clip;
    uniform float hot;
    float depthAt(vec2 p) {
      float f=texture2D(dep,p).r;
      return clip.x/(1.-f*(1.-clip.x/clip.y));
    }
    // Exclude distant depth jumps so an object in front of the sky cannot
    // create a thick dark halo around its silhouette.
    float contact(float separation) {
      return smoothstep(.003,.024,separation)*(1.-smoothstep(.044,.20,separation));
    }
    void main(){
      vec3 c=texture2D(pic,uv0).rgb;
      float z=depthAt(uv0);
      vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
      float l=depthAt(uv0-dx),r=depthAt(uv0+dx),b=depthAt(uv0-dy),t=depthAt(uv0+dy);
      float dd=(abs(l+r-2.*z)+abs(t+b-2.*z))/z;
      float line=smoothstep(.016,.15,dd)*exp(-.013*z);
      vec2 stepUV=texel*clamp(36./max(z,1.),2.2,6.);
      vec2 diag=vec2(stepUV.x,-stepUV.y);
      float ambient=contact(1.-depthAt(uv0+stepUV)/z)+contact(1.-depthAt(uv0-stepUV)/z)
        +contact(1.-depthAt(uv0+diag)/z)+contact(1.-depthAt(uv0-diag)/z);
      c*=1.-min(ambient,2.)*vec3(.083,.075,.05);
      vec3 lit=texture2D(bloom,uv0).rgb;
      c+=lit*(1.-c)*mix(.26,.20,hot);
      vec3 color=sRGBTransferOETF(vec4(max(c,vec3(0.)),1.)).rgb;
      float y=dot(color,vec3(.299,.587,.114));
      // Wide sunlit edges keep a thin warm keyline, shaded edges a deep ink line.
      color=mix(color,mix(color*.22,vec3(.033,.044,.091),.53),line*(.70-.27*smoothstep(.55,1.,y)));
      vec2 off=uv0-.5;
      color*=1.016-.16*dot(off,off);
      color+=mix(vec3(-.007,.003,.018),vec3(.013,.001,.017),hot)*(1.-smoothstep(.04,.43,y));
      gl_FragColor=vec4(color,1.);
    }
  `,{pic,dep,texel,bloom,hot,clip})
  return {
    extract,finish,
    setup(target,glow,cam,forge) {
      pic.value=target.texture
      dep.value=target.depthTexture
      bloom.value=glow.texture
      texel.value.set(1/target.width,1/target.height)
      clip.value.set(cam.near,cam.far)
      hot.value=forge?1:0
    },
  }
}
