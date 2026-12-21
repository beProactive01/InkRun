import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Group, Scene } from 'three'
import { operationArt } from '../operation-art.js'
import { buildSector } from '../sector-forge.js'
import { bindWorld } from '../collision.js'
import { sightLock, cutTow, leaveShaft, lowerBox, coverDistance, COVER_RADIUS } from '../shaft-rescue.js'

const V=(...p)=>new Vector3(...p)
const open={distance:(at,dir,length)=>length}
const silent={flash(){}}
function aircraft(){
  const art=operationArt(new Group(),null,true)
  const u={...art.unit('tug',V(0,6,0)),hp:47,warn:.7,objective:true}
  return {art,u}
}

test('lock follows the hanging shackle, rejects shots through the tug, medicine or walls',()=>{
  const {u,art}=aircraft()
  const origin=V(0,0,27),cam=V(0,0,36),front=V(0,0,-1)
  for(let i=0;i<120;i++){
    u.o.rotation.y=i/10
    u.tug.animate(i/30,1/30,{warn:i/120,hurt:Math.sin(i)**2})
    const point=sightLock(u,open,cam,origin,front,false)
    assert.ok(point.distanceTo(u.tug.lock.getWorldPosition(V()))<1e-6)
  }
  for(const blocked of [origin,cam]){
    const wall={distance:(at,dir,length)=>at===blocked?1:length}
    assert.equal(sightLock(u,wall,cam,origin,front,true),null)
  }
  for(const y of [-1,1])assert.equal(sightLock(u,open,V(0,y*24,0),V(0,y*20,0),V(0,-y,0),true),null)
  assert.equal(sightLock(u,open,cam,origin,V(0,6,-36).normalize(),true),null)
  assert.equal(sightLock(u,open,cam,origin,front.clone().negate(),true),null)
  art.dispose()
})

test('one cut cancels fire immediately and retry restores two independent loaded tugs',()=>{
  const {u,art}=aircraft()
  const other=art.unit('tug',V(12,9,4))
  assert.notEqual(u.tug,other.tug)
  const heard=[]
  for(let i=0;i<2;i++)cutTow(u,V(),art,{tug:s=>heard.push(s)})
  assert.deepEqual(heard,['lock'])
  assert.equal(u.warn,0)
  assert.ok(u.released&&!u.hp&&!u.objective&&!u.tug.lock.visible)
  assert.ok(other.tug.lock.visible)
  for(let i=0;i<200;i++)leaveShaft(u,i/60,1/60,art)
  assert.ok(u.o.position.y>40&&!u.o.visible)
  art.clear()
  const retry=art.unit('tug',V())
  assert.equal(retry.tug,u.tug)
  assert.ok(retry.tug.lock.visible&&retry.o.visible)
  assert.deepEqual(retry.o.rotation.toArray().slice(0,3),[0,0,0])
  art.dispose()
})

for(const hz of [20,30,60,120]){
  test(hz+' Hz: intact box deploys cover, damaged box and collected box cannot intercept',()=>{
    const {u,art}=aircraft()
    const box={...art.unit('medkit',V()),heading:0,hp:1,home:V(),secured:false}
    const dir=V(0,0,-1)
    const ray=(x,z,d=50)=>coverDistance([box],box.o.position.clone().add(V(x,0,z)),dir,d)
    lowerBox(box,0,0)
    assert.equal(ray(0,21),Infinity)
    box.secured=true
    for(let i=0;i<hz;i++){
      lowerBox(box,(i+1)/hz,1/hz)
      leaveShaft(u,(i+1)/hz,1/hz,silent)
    }
    assert.equal(u.o.visible,false)
    assert.ok(Math.abs(box.o.position.y+3)<.3)
    assert.equal(ray(0,21),21-COVER_RADIUS)
    assert.equal(ray(0,21,10),Infinity)
    assert.equal(ray(11,21),Infinity)
    assert.equal(ray(0,0),0)
    assert.equal(ray(0,-21),Infinity)
    assert.equal(ray(0,10.1,56/hz).toFixed(1),'0.1')
    box.hp=0
    assert.equal(ray(0,21),Infinity)
    art.dispose()
  })
}

test('both exit lanes and suspended crates clear the real industrial gate',()=>{
  const {solids}=buildSector(new Scene())
  const materials=new Set()
  solids.traverse(m=>{if(m.isMesh)materials.add(m.material)})
  const world=bindWorld(solids,[...materials])
  for(const sign of [-1,1]){
    const {u,art}=aircraft()
    u.released=true
    for(const x of [-2.5,2.5])for(const z of [-5,5]){
      u.exit=null
      u.o.visible=true
      u.o.position.set(85+sign*8.26+x,58+sign*6, -112-sign*8.71+z)
      assert.ok(world.distance(u.o.position,V(0,-1,0),16)>=16)
      for(let j=0;j<94;j++){
        leaveShaft(u,j/30,1/30,art)
        for(let n=0;n<12;n++){
          const angle=n*Math.PI/6
          assert.ok(world.distance(u.o.position,V(Math.sin(angle),0,Math.cos(angle)),6)>=5.5)
        }
      }
    }
    art.dispose()
  }
  world.tree.geometry.dispose()
})
