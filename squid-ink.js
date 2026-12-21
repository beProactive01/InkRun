import { Mesh, SphereGeometry, ShaderMaterial, DoubleSide } from 'three'

// A single animated shell. Curl the silhouette in object space, then break
// up the rim with advected wisps. Keep the sight usable inside the plume.
export function makeInk(own){
  const flow=`
    uniform float age;
    vec3 eddy(vec3 p) {
      return sin(3.6*p.yzx+3.*age+1.3*sin(2.4*p.zxy-4.*age));
    }
  `
  const material=own(new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{age:{value:0}},
    vertexShader:flow+`
      varying vec3 n,v,q;
      void main(){
        vec3 e=eddy(position);
        float r=.94+.065*dot(e,vec3(1.))+.056*sin(12.*position.z+2.*e.x+age*5.);
        q=position*r;
        q.xy+=.087*e.yz;
        q.y+=age*.13;
        q.z*=1.+.46*(1.-smoothstep(0.,.32,age));
        vec4 at=modelViewMatrix*vec4(q,1.);
        v=-at.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*at;
      }`,
    fragmentShader:flow+`
      varying vec3 n,v,q;
      void main(){
        vec3 a=eddy(q);
        vec3 b=eddy(q*2.5+a*.48);
        vec3 c=eddy(q*5.1+.58*b+.2*a);
        float density=.5+.22*a.x+.15*b.z+.08*c.y;
        float facing=abs(dot(normalize(n),normalize(v)));
        float rim=1.-smoothstep(.04,.7,facing);
        float curl=smoothstep(.61,.94,density+.19*rim);
        vec3 dye=mix(vec3(.006,.003,.022),vec3(.046,.013,.108),density);
        dye+=vec3(.067,.051,.27)*curl+vec3(.016,.08,.13)*rim*curl;
        float opacity=smoothstep(.1,.8,density+facing*.72-.23*rim);
        opacity*=.98*(1.-smoothstep(.69,1.,age));
        opacity*=gl_FrontFacing?.92:.51;
        gl_FragColor=vec4(dye,opacity);
        #include <colorspace_fragment>
      }`
  }))
  const o=new Mesh(own(new SphereGeometry(1,48,32)),material)
  o.geometry.computeBoundingSphere()
  o.geometry.boundingSphere.radius=1.9
  return o
}
