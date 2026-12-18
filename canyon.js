import * as T from 'three'

// Folded beds of rock, cut into irregular, slightly tapered pillars.
// Every sampling point for vegetation is taken on the final triangulated surface.
let seed=1632
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const {sin,cos,abs,pow,max,min,PI}=Math
function signPow(a,p){return Math.sign(a)*pow(abs(a),p)}
export function ravine(scene,material){
 const sites=[]
 let wildSeed=17303
 const wild=()=>((wildSeed=wildSeed*16807%2147483647)/2147483647)
 function meadow(a,b,c){
   const r=Math.sqrt(wild()),s=wild()
   const [x,y,z]=a.map((v,k)=>(1-r)*v+r*(s*b[k]+(1-s)*c[k]))
   if(y<.32||x<0&&z>-39&&z<15)return
   sites.push([x,y-.024,z,.13+.25*wild(),6])
 }
 let verts=[],colors=[]
 function tri(a,b,c,k){
  verts.push(...a,...b,...c)
  for(let i=0;i<3;i++)colors.push(k,k*.92,k*.81)
 }
 function flush(){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  scene.add(new T.Mesh(g,material))
  verts=[];colors=[]
 }
 function plant(a,b,c,kind,height){
  const r=Math.sqrt(rand()),s=rand()
  const [x,y,z]=a.map((v,k)=>(1-r)*v+r*(s*b[k]+(1-s)*c[k]))
  if(z>-115&&z<0&&kind===5&&s<.88)return
  if(z>-118&&z<0&&kind<3&&height>5)height*=.58
  if(y<.34||abs(x)<17.8||(z>-44&&x<0&&x>-26&&y<10))return
  sites.push([x,y-.069*height,z,height,kind])
 }
 function slab(x,z,base,ht,rx,rz,quality,bed=0){
  const N=[7,11,16][quality],phase=rand()*6.28,lean=rx*(rand()-.5)*.35
  const pitch=(rand()-.5)*.27,roll=(rand()-.5)*.26
  const skew=(rand()-.5)*.34,cap=base+ht,shade=.68+rand()*.43
  const points=[]
  for(let i=0;i<N;i++){
    let a=(i+.18*rand())*2*PI/N
    let r=.89+rand()*.22
    points.push([r*signPow(cos(a),.68),r*signPow(sin(a),.68)])
  }
  const levels=quality===2?[0,.13,.38,.43,.62,.82,.951,1]:quality===1?[0,.38,.84,1]:[0,.72,1]
  let last
  for(let l=0;l<levels.length;l++){
    const u=levels[l],top=u===1
    const radius=(1.09-.165*u-(top?.21:0))*(1+.07*sin(u*12+phase))
    let fresh=[]
    for(let i=0;i<N;i++){
      const [a,b]=points[i]
      let e=(1+.046*cos(i*4+u*5)+.052*rand())*radius
      let X=rx*a*e, Z=rz*b*e
      let Y=base+ht*u+(pitch*X+roll*Z)+min(ht,rx)*((rand()-.5)*(top?.086:.127)+.042*sin(i*3+phase+u))
      fresh.push([x+X+u*lean+skew*Z,Y,z+Z])
    }
    if(last)for(let i=0;i<N;i++){
      const j=(i+1)%N,k=shade*(.78+.22*u)
      tri(last[i],fresh[i],fresh[j],k)
      tri(last[i],fresh[j],last[j],k)
    }
    last=fresh
  }
  const center=[x+lean,cap+.065*min(ht,rx),z]
  for(let i=0;i<N;i++){
   const a=last[i],b=last[(i+1)%N]
   tri(center,b,a,shade)
   if(Math.abs(x)<28&&z> -455&&z<15){
    if(x>6&&x<17&&z>-21&&z<0){
      if(wild()>.36)for(let k=0;k<3;k++)meadow(center,b,a)
    }else if(wild()<.19)meadow(center,b,a)
   }
   if(!bed)continue
   if(rand()<.56)plant(center,a,b,5,.32+rand()*.84)
   if(rand()<.16)plant(center,a,b,3+Math.floor(rand()*2),1.2+rand()*2.3)
   if(bed===2&&rand()<.22)plant(center,a,b,rand()<.68?0:rand()<.63?1:2,3.3+rand()*8)
   if(bed===1&&rand()<.015)plant(center,a,b,rand()<.62?2:1,2.7+rand()*3.1)
  }
 }
 for(let j=-2;j<=11;j++){
  for(const s of [-1,1])for(let i=0;i<6;i++){
   const z=-48*j-8*i
   const waterfall=s<0&&[-66,-199,-356].some(q=>abs(q-z)<10)
   const shore=25+2.4*sin(z*.079+s*4)+1.2*cos(z*.18+s)
   const valley=s<0&&z>-54&&z<18
   let h=23+9*sin(.059*z+s)+6*sin(.15*z+3*s)+rand()*8
   let opening=z>-152&&z<20
   if(opening){
     h=s<0? (valley?5+rand()*4:12+rand()*4) : 16+rand()*5
     if(z< -80)h=8+rand()*5
   }
   if(waterfall)h=16
   const x=shore+15+rand()*3
   if(opening)slab(s*(x+20),z,-8,h+5+rand()*3,18,14,1,0)
   else slab(s*(x+20),z,-8,h+17+rand()*18,18,14,1,2)
   slab(s*x,z,-6,h+6,12,9,2,valley?0:2)
   // Stacked faces follow a common bedding plane with vertical fracture columns.
   for(let k=0;k<3;k++){
     let pos=z-3.7+k*2.81,top=h*(.46+.47*rand()),xx=shore+6+rand()*3
     if(waterfall)top=min(top,15)
     let base=-4
     while(base<top-.8){
       const depth=min(top-base,3.6+rand()*8.5)
       slab(s*xx,pos,base,depth+.75,3.8+rand()*2.7,2.7+rand()*2.9,1,base+depth>top-.8?1:0)
       base+=depth;xx+=rand()*1.25
     }
   }
   for(let k=0;k<4;k++){
    let height=.65+rand()*(k+1)*(opening?.99:1.72)
    slab(s*(max(23,shore)+k*1.37),z-4+rand()*8,-2,height+2,3.3+rand()*1.55,3.1+rand()*3.94,1,1)
   }
   for(let k=0;k<14;k++){
    let r=.31+rand()**2*1.48
    slab(s*(19.4+rand()*4.9),z-4+rand()*8,-.9,r*(.89+rand()*.9)+.51,r,r*1.3,0,k%3?0:1)
   }
  }
  if(j===0){
    // A low sandstone shelf in the right foreground and a narrow side spur.
    slab(11.6,-11.9,-3,7.7,6.6,5.9,2,0)
    slab(15.6,-16.6,-2,6.55,5.1,5.5,2,0)
    slab(19,-23,-2,4.78,5.2,5.4,2,1)
    for(let k=0;k<14;k++){
     let x=8.9+rand()*6,z=-9.5-rand()*4.5
     sites.push([x,4.4,z,.41+rand()*.38,5])
    }
    slab(29.2,-35,-5,24,9.65,8.6,2,0)
    slab(24.3,-34.5,-4,19.3,4.3,3.8,1,0)
    slab(23.7,-35.3,9,8.7,4.2,3.7,1,0)
    slab(19.76,-29,-1,2.45,3.77,3.6,1,0)
    slab(17.84,-24,-.49,1.47,2.95,2.13,1,0)
    slab(15.7,-27,-1,2.55,1.44,1.4,0,0)
    slab(13.8,-24,-1,1.95,.89,1.1,0,0)
    slab(11,-12.4,-4,7.8,4.8,3.84,1,0)
    slab(28.5,-28.8,-4,22.1,6.4,6.1,1,0)
    for(let i=0;i<12;i++)sites.push([24+rand()*5,18.33,-35+rand()*5,2.45+rand()*4.9,0])
    for(let i=0;i<16;i++)sites.push([17.7+rand()*4.2,2.74,-24+rand()*2.6,1.1+rand()*3.4,3])
    for(let n=0;n<10;n++)sites.push([22+.3*n,17.35,-38+.37*n,2.4+n*.46,0])
    for(let i=0;i<14;i++)sites.push([10.1+.19*i,4.84,-11.4+.44*sin(i*34),.31+.25*sin(i*2)**2,5])
    sites.push([19.55,2.16,-23.95,6.06,7])
    sites.push([18.22,2.22,-22.34,3.21,7])
    sites.push([22.22,16.4,-35.65,6.25,0])
    sites.push([22.61,16.4,-36.3,5.16,0])
    sites.push([22.08,16.1,-37.1,4.91,1])
    slab(-31,-25,-4,20,6.8,6,1,0)
    slab(-29,-38,-4,14,5.3,6,1,0)
   }
  if(j===1){
    slab(-61,-143,-6,58,23,17,2,0)
    slab(-49,-144,-6,54,21,16,2,0)
    slab(-35,-66,-6,24,10.5,11,2,0)
    for(let k=0;k<6;k++){
      slab(-28.2+rand()*.4,-59.5-k*2.2,-3,21.85,4.86,2.9,1,0)
    }
    for(let k=0;k<30;k++)sites.push([-30+rand()*4.1,18,-55-rand()*21,2.3+rand()*3.1,k%3?2:0])
    for(let k=0;k<4;k++)slab(-30,-54,-5+k*6.46,6.75,5.1-k*.13,4.4,1,0)
    slab(-19,-49,-4,10,4.1,5.9,2,1)
    for(let i=0;i<18;i++)sites.push([-22-i*.39,18.15,-70.6+Math.abs(i-9)*.87,2.22+rand()*3.34,2])
    for(let k=0;k<3;k++)slab(-26.15,-54,6+4.1*k,4.52,3.8,3.1,1,0)
    sites.push([-19.4,5.51,-48.4,6.21,7])
    sites.push([-17.6,5.27,-49.2,3.82,7])
  }
  if(j===4||j===7){
    const z={4:-199,7:-356}[j]
    slab(-34,z,-5,29,13,11,2,2)
    for(let k=0;k<7;k++)slab(-26.9+rand()*.8,z-6+k*2.1,-4,28.25,5,2.8,1,1)
  }
  flush()
 }
 return sites
}
