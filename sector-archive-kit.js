import * as T from 'three'

export const tau=Math.PI*2
export const V=(...p)=>new T.Vector3(...p)
const {sin,cos}=Math

// Each half-district keeps a solid batch and a dressing batch. Four
// packed bytes cover both the pigment and surface finish of each vertex.
export function kit() {
  const xyz=[],rgba=[]
  const m=new T.Matrix4(), rotation=new T.Euler()
  const p=V()
  function at(x=0,y=0,z=0,rx=0,ry=0,rz=0){
    m.makeRotationFromEuler(rotation.set(rx,ry,rz,'YXZ'))
    m.setPosition(x,y,z)
  }
  function vertex(a,c,k){
    p.copy(a).applyMatrix4(m)
    xyz.push(p.x,p.y,p.z)
    rgba.push(c>>16,(c>>8)&255,c&255,k)
  }
  function tri(a,b,d,c,k=0){
    vertex(a,c,k);vertex(b,c,k);vertex(d,c,k)
  }
  function face(a,b,d,e,c,k=0){
    tri(a,b,d,c,k);tri(a,d,e,c,k)
  }
  function slab(low,high,c,k=0) {
    for(let j=0;j<low.length;j++){
      const n=(j+1)%low.length
      face(low[j],low[n],high[n],high[j],c,k)
    }
    for(let j=1;j<low.length-1;j++){
      tri(low[0],low[j+1],low[j],c,k)
      tri(high[0],high[j],high[j+1],c,k)
    }
  }
  function box(c,x,y,z,w,h,d,k=0){
    const r=w*.5,u=h*.5
    const side=q=>[V(x-r,y-u,q),V(x+r,y-u,q),V(x+r,y+u,q),V(x-r,y+u,q)]
    slab(side(z-d*.5),side(z+d*.5),c,k)
  }
  function frame(a,b){
    const d=b.clone().sub(a).normalize()
    const right=V().crossVectors(Math.abs(d.y)>.98?V(0,0,-1):V(0,1,0),d).normalize()
    return [right,V().crossVectors(d,right)]
  }
  function beam(c,a,b,w,h=w,k=0){
    const [r,u]=frame(a,b)
    r.multiplyScalar(w*.5);u.multiplyScalar(h*.5)
    const side=v=>[v.clone().sub(r).sub(u),v.clone().add(r).sub(u),v.clone().add(r).add(u),v.clone().sub(r).add(u)]
    slab(side(a),side(b),c,k)
  }
  function pipe(c,a,b,r,k=0,n=14,r2=r){
    const [x,y]=frame(a,b)
    const side=(v,s)=>Array.from({length:n},(_,i)=>v.clone().addScaledVector(x,s*cos(tau*i/n)).addScaledVector(y,s*sin(tau*i/n)))
    slab(side(a,r),side(b,r2),c,k)
  }
  // A milled ring has continuous inner and outer walls. Partial arcs close
  // their ends too, so passing through a gate reveals its actual thickness.
  function ring(c,x,y,z,r,w,d,k=0,n=40,start=0,span=tau){
    const step=span/n
    function arc(a){
      const q=(u,h)=>V(x+u*cos(a),y+u*sin(a),z+h)
      return [q(r+w*.5,-d*.5),q(r-w*.5,-d*.5),q(r-w*.5,d*.5),q(r+w*.5,d*.5)]
    }
    let row=arc(start)
    if(span<tau)face(...row,c,k)
    for(let i=1;i<=n;i++){
      const next=arc(start+i*step)
      for(let j=0;j<4;j++)face(row[j],next[j],next[(j+1)%4],row[(j+1)%4],c,k)
      row=next
    }
    if(span<tau)face(...row.reverse(),c,k)
  }
  function flush(parent,mat){
    if(!xyz.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('coat',new T.Uint8BufferAttribute(rgba,4))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,mat)
    parent.add(mesh)
    xyz.length=rgba.length=0
    return mesh
  }
  return {at,box,beam,pipe,ring,tri,face,slab,flush}
}
