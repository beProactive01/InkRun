import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,Group,Quaternion} from 'three'
import {WEAPONS} from '../progression.js'
import {operationArt} from '../operation-art.js'
import {shotDamage, secondaryHits, applyPull, creatureInSight} from '../operation-weapons.js'

const point=(x=0,z=0)=>new Vector3(x,0,z)
const unit=(x,z,kind='drone')=>({kind,hp:20,radius:2,o:{position:point(x,z)}})
const art={line(){},flash(){}}
const open={distance:(_p,_dir,far)=>far}
const wall={distance:(_p,_dir,far)=>Math.min(3,far)}

function shoot(weapon,units,world=open) {
  secondaryHits(WEAPONS[weapon],point(),units[0],units,world,art,(enemy,dmg)=>{enemy.hp-=dmg},10)
}

test('only scatter loses pellets at range, sustained damage includes magazine downtime',()=>{
  for(const gun of Object.values(WEAPONS)){
    const hit=d=>shotDamage(gun,gun.damage,d)
    if(gun.id==='scatter')assert.ok(hit(45)>hit(120))
    else assert.equal(hit(45),hit(120))
    const dps=hit(48)*gun.magSize/((gun.magSize-1)*gun.fireRate+gun.reload)
    assert.ok(dps>7 && dps<18,gun.id+' '+dps)
  }
})

test('piercing goes through an aligned target only once and cannot cross solid cover',()=>{
  const units=[unit(0,20),unit(0,24),unit(0,40),unit(10,40),unit(0,10),unit(0,182)]
  shoot('railgun',units,wall)
  assert.deepEqual(units.map(u=>u.hp),[20,20,20,20,20,20])
  shoot('railgun',units)
  assert.deepEqual(units.map(u=>u.hp),[20,11,11,20,20,20])
})

test('splash respects occlusion, objective devices, immune targets and blast distance',()=>{
  const units=[unit(0,20),unit(5,20),unit(7,20),{...unit(1,20),immune:true},{...unit(2,20),device:true}]
  shoot('solaris',units,wall)
  assert.equal(units[1].hp,20)
  shoot('solaris',units)
  assert.ok(units[1].hp<20)
  assert.deepEqual(units.slice(2).map(u=>u.hp),[20,20,20])
})

test('gravity can pull a light drone inside 16m with a clear line and releases it',()=>{
  const units=[unit(0,20),unit(13,20),unit(14,20,'guard'),unit(16.1,20)]
  shoot('singularity',units)
  assert.deepEqual(units.map(u=>!!u.pull),[false,true,false,false])
  const light=units[1]
  applyPull(light,.4,wall)
  assert.equal(light.o.position.x,13)
  applyPull(light,.4,open)
  assert.ok(Math.abs(light.o.position.x-2)<.001)
  applyPull(light,.9,open)
  assert.equal(light.pull,null)
})

test('a dive behind the pilot or behind a pillar must drop the lock',()=>{
  const camera=point(2,5),forward=point(0,-1),target=point(2,-36)
  const visible=(world,p)=>creatureInSight(world,camera,point(),forward,p)
  assert.equal(visible(open,target),true)
  assert.equal(visible(open,point(1,3)),false)
  for(const x of [0,2]){
    const pillar={distance:(from,d,far)=>from.x===x?far-2:far}
    assert.equal(visible(pillar,target),false)
  }
})

test('missile trails tighten at close range, stay at the shot and expire before reuse',()=>{
  const scene=new Group(), fx=operationArt(scene,{},false)
  const launcher=new Quaternion(), end=point(0,-4)
  const fire=()=>{
    fx.missile(0,point(),end,launcher)
    return scene.getObjectByProperty('frustumCulled',false)
  }
  const trail=fire()
  const {arc,goal,life}=trail.material.uniforms
  assert.ok(arc.value.length()<1)
  end.z=-60
  fx.update(.11)
  assert.equal(life.value,.5)
  assert.equal(goal.value.z,-4)
  fx.update(.12)
  assert.equal(trail.parent,null)
  assert.equal(fire(),trail)
  assert.ok(arc.value.length()>3)
  assert.equal(life.value,1)
  fx.clear()
  assert.equal(trail.parent,null)
  fx.dispose()
})
