import * as T from 'three'
import url from './props.bin?url'
import manifest from './props.json'
import {paint} from './ink.js'

let cached = null

export function loadProps(){
 if(cached)return cached
 const raw=Uint8Array.from(atob(url.split(',')[1]),v=>v.charCodeAt(0))
 const view=new DataView(raw.buffer)
 const scale=manifest.scale
 const geometries={},mat=paint(5)
 let offset=0
 for(const [part,[n,m]] of Object.entries(manifest.sections)){
  const g=new T.BufferGeometry(),p=[],c=[],normal=[],ao=[],index=[]
  for(let i=0;i<n;i++,offset+=13){
   for(let j=0;j<3;j++){
    p.push(view.getInt16(offset+2*j,true)/scale)
    normal.push(view.getInt8(offset+6+j)/127)
    c.push(raw[offset+9+j]/255)
   }
   ao.push(raw[offset+12]/255)
  }
  for(let i=0;i<m;i++,offset+=2)index.push(view.getUint16(offset,true))
  for(const [key,a] of Object.entries({position:p,color:c,normal,ao}))g.setAttribute(key,new T.Float32BufferAttribute(a,key==='ao'?1:3))
  g.setIndex(index)
  geometries[part]=g
 }
 if(offset!==raw.length)throw Error('Incomplete prop mesh')
 cached={geometries,mat}
 return cached
}
