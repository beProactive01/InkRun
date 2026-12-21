// Inputs only. The camera and target positions are read from the live fight.
// Let the first volley through, then either shoot the raised stinger and
// close the distance, or fight at close range and evade the pincer attack.
import assert from 'node:assert/strict'
export const bladeLoadout=`
    equipBlade(difficulty,gear,melee){
      state.difficulty=difficulty
      state.xp=0
      state.upgrades.weapon=state.upgrades.armor=gear
      state.upgrades.melee=melee
      state.secondary='blade'
    },
`
export const quarryControls=`
        if(victim?.kind==='scorpion' && window.quarry){
          const q=window.quarry,u=victim
          const d=pos.distanceTo(u.o.position)
          const tip=liveTip(u)
          const air=q.save && q.volley && tip && u.attack.age>.35
          const goal=air?tip:u.o.position
          const to=goal.clone().sub(cam.position).normalize()
          const delta=Math.atan2(-to.x,-to.z)-yaw
          yaw+=clamp(Math.atan2(sin(delta),cos(delta))*.55,-.117,.117)
          pitch+=clamp((Math.asin(to.y)-pitch)*.5,-.09,.09)
          if(u.attack?.type==='sting'&&u.attack.fired===3)q.volley=true
          if(u.attack?.type==='claw'){
            q.claw=true
            if(u.attack.age>1.24 && !u.attack.fired && !player.dodge)keys.add('dodgeTap')
          }
          if(u.counter>0 && !u.stopped)q.counter=true
          if(u.stopped)q.stopped=true
          if(q.save){
            if(d>(u.stopped?8:30))keys.add('KeyW')
            if(air && u.attack.age>1.14 && targetTip)keys.add(0)
          }else{
            const melee=q.volley&&(!q.counter||q.bladeOnly)
            if(d>(melee?9:28))keys.add('KeyW')
            if(melee && pos.y>u.o.position.y+1.8)keys.add('KeyC')
            if(q.counter&&target&&!targetTip){
              if(q.bladeOnly&&!blade)throw Error('expected blade')
              keys.add(0)
              if(!q.bladeOnly)keys.add('KeyE')
            }
          }
          return
        }
`
export const quarryTelemetry=`
    inspectDen(){
      const u=units.find(e=>e.kind==='scorpion')
      if(!u)return null
      return {hp:u.hp,max:u.max,freed:!!u.freed,age:u.attack?.age,attack:u.attack?.type,
        stopped:u.stopped,counter:u.counter,task,charged:player.charged,phase,
        distance:Math.round(pos.distanceTo(u.o.position)),gear:player.mag,
        tagged:!!targetTip,time:stageTime,radio:message,shot:bolts.filter(b=>b.cinder).length}
    },
`

export async function testQuarry(page,click,fly,shot) {
  async function reachQuarry(){
    await click('[data-operation="forge"]')
    for(let i=0;i<21;i++){
      const pilot=await fly(7800)
      if(pilot.panel)throw Error(JSON.stringify(pilot))
      if(pilot.leg===4)return
    }
    assert.fail('pilot failed to reach the quarry')
  }
  await reachQuarry()
  const result=[]
  for(const save of [false,true]){
    if(save){
      await page.keyboard.press('g')
      await click('#op-retry')
    }
    const initial=await fly(1)
    assert.ok(initial.leg===4&&!initial.panel&&initial.time<.1,JSON.stringify(initial))
    await page.evaluate(save=>window.quarry={save},save)
    const seen=new Set()
    for(let i=0;i<300;i++){
      const r=await page.evaluate(()=>{
        const pilot=sim.fly(9)
        if(pilot.panel||pilot.leg!==4)throw Error(JSON.stringify(pilot))
        return sim.op.inspectDen()
      })
      if(!r)continue
      const pose=r.task.includes('井口')?'hoist':r.freed?'freed':r.hp===0?'fall':r.stopped?'stunned':r.counter?'counter':
        r.shot?'volley':r.attack==='claw'?'claw':r.tagged?'tip':r.attack==='sting'?'charge':null
      if(pose&&!seen.has(pose)){
        seen.add(pose)
        await shot('quarry-'+pose)
      }
      if(r.task.includes('3/5')){
        const q=await page.evaluate(()=>window.quarry)
        assert.ok(q.volley)
        assert.equal(r.freed,save)
        assert.equal(r.phase,'journey')
        if(save)assert.ok(q.stopped && r.hp===r.max && r.gear===35)
        else assert.ok(q.claw&&q.counter&&r.hp===0)
        if(save)await page.keyboard.press('2')
        const reached=await page.evaluate(()=>{
          for(let i=0;i<600;i++){
            sim.fly(1)
            if(sim.op.read().task.indexOf('3/5')<0)return true
          }
        })
        assert.ok(reached,'exit obstructed after pickup')
        if(save)await page.keyboard.press('1')
        const bonus=await page.evaluate(()=>sim.op.inspectDen())
        assert.equal(bonus.gear,36)
        assert.equal(bonus.charged,save)
        for(const key of ['1','2','1']){
          await page.keyboard.press(key)
          const weapon=await page.evaluate(()=>sim.op.inspectDen())
          assert.equal(weapon.charged,save && key==='1','magazine bonus after pressing '+key)
          if(key==='1')assert.equal(weapon.gear,36)
        }
        assert.ok(seen.has('hoist'))
        result.push({save,health:r.hp,clearedAt:r.time,bonus:bonus.charged,seen:[...seen]})
        break
      }
    }
    if(result.length!==1+Number(save))throw Error(JSON.stringify(
      await page.evaluate(()=>[window.quarry,sim.op.read(),sim.op.inspectDen()])))
  }
  await page.keyboard.press('g')
  await click('#op-abort')
  console.log('PASS quarry rescue, attack, dodge, retry, survivor extraction and next supply',JSON.stringify(result))
  // Use matched gear for the first three runs, then keep blade damage
  // at starter level without changing the approach through the shaft.
  for(const [difficulty,gear,melee] of [['standard',0,0],['ace',2,2],['inferno',4,4],['ace',2,0],['inferno',4,0]]){
    await page.evaluate(loadout=>{
      window.quarry=null
      sim.equipBlade(...loadout)
    },[difficulty,gear,melee])
    await reachQuarry()
    const route=await page.evaluate(()=>{
      window.quarry={bladeOnly:true}
      for(let i=0;i<2700&&!sim.op.inspectDen();i++){
        const pilot=sim.fly(1)
        if(pilot.panel||pilot.leg!==4)throw Error(JSON.stringify(pilot))
      }
      sim.op.down({code:'Digit2'})
      const start=sim.op.read().time
      for(let j=0;j<1500;j++){
        const pilot=sim.fly(1)
        const u=sim.op.inspectDen()
        if(pilot.panel||!u)throw Error(JSON.stringify(pilot))
        if(!u.hp)return {elapsed:+(pilot.time-start).toFixed(2),hp:pilot.hp,...window.quarry}
      }
      throw Error(JSON.stringify(sim.op.inspectDen()))
    })
    assert.ok(route?.counter&&route.claw&&route.hp>0,JSON.stringify(route))
    await page.keyboard.press('g')
    await click('#op-abort')
    console.log('PASS scorpion blade only',difficulty,{gear,melee,...route})
  }
}
