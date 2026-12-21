import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { batch } from '../sector-pass-kit.js'
import { buildWreckMasts } from '../wreck-masts.js'
import { TRAILS } from '../wild-routes.js'

// Compare by triangle since regrouping changes the order, never the faces.
// Include normals and paint so a lost seam, reversed face or different
// material channel cannot slip through the collision tests.
function triangles(root){
  const records=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry
    const {position,normal,paint}=g.attributes
    const bound=g.boundingSphere
    const p=new Vector3()
    for(let i=0;i<position.count;i+=3){
      const triangle=[]
      for(const attribute of [position,normal,paint]){
        const n=attribute.itemSize
        triangle.push(...attribute.array.subarray(i*n,(i+3)*n))
      }
      records.push(triangle.join(','))
      for(let j=i;j<i+3;j++){
        p.fromBufferAttribute(position,j)
        assert.ok(p.distanceTo(bound.center)<=bound.radius+1e-5)
      }
    }
    g.dispose()
  })
  return records.sort()
}

test('culling by cell preserves hull, rigging, paint and complete triangles across cell borders',()=>{
  const wreck=width=>{
    const b=batch(width),fine=batch(width)
    buildWreckMasts({path:TRAILS.archive[1].path,b,fine})
    return [b.mesh(null),fine.mesh(null)]
  }
  const original=wreck(0),cells=wreck(31)
  for(const [i,group] of cells.entries()){
    assert.ok(group.children.length>1)
    assert.deepEqual(triangles(group),triangles(original[i]))
  }
})
