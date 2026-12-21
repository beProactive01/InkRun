// Injected only for --shaft. Each run flies the actual route from the forge
// entrance. No mission state, ammunition, velocity or health is written here.
import assert from 'node:assert/strict'

export const loadout=`
    equipShaft(difficulty,level){
      if(operation || state.xp || state.primary!=='pulse')throw Error('expected a fresh pilot at the hangar')
      state.difficulty=difficulty
      state.upgrades.weapon=state.upgrades.armor=level
    },
`

export const controls=`
        if(victim?.kind==='tug' && window.cutTow && (window.cutTow!=='mixed'||!units.some(u=>u.released))){
          const lock=victim.o.position.clone()
          lock.y-=6
          const dir=lock.clone().sub(cam.position).normalize()
          const turn=Math.atan2(-dir.x,-dir.z)-yaw
          yaw+=clamp(Math.atan2(sin(turn),cos(turn))*.55,-.117,.117)
          pitch+=clamp((Math.asin(dir.y)-pitch)*.5,-.09,.09)
          if(pos.distanceTo(lock)>38)keys.add('KeyW')
          if(target===victim && targetLock)keys.add(0)
          return
        }
`

// Keep references to pickups on the test side only. The game removes the
// entire unit list in the same frame as the final crate is recovered.
export const probe=`
    inspectShaft(){
      return {
        hp:Math.max(0,player.hp),shield:player.shield,mag:player.mag,
        maxHp:stats.maxHp,maxShield:stats.maxShield,capacity:stats.magSize,
        charged:!!player.charged,lock:typeof targetLock!=='undefined' && !!targetLock,
        camera:cam,radio:message,
        tugs:units.filter(u=>u.kind==='tug'||(u.kind==='guard' && u.name==='运输机')),
        drones:units.filter(u=>u.kind==='drone' && u.hp),
        crates:units.filter(u=>u.kind==='medkit'||u.kind==='case')
      }
    },
`

export async function testShaft(page,click,fly,shot){
  // Use the extra flag only with the previous build's two cargo guards.
  const baseline=process.argv.includes('--shaft-baseline')
  async function start(difficulty,level,cut){
    await page.evaluate(([difficulty,level,cut])=>{
      sim.equipShaft(difficulty,level)
      window.cutTow=cut
    },[difficulty,level,cut])
    await click('[data-operation="forge"]')
    const intro=await page.evaluate(()=>sim.op.read())
    assert.equal(intro.reel,'intro')
    for(let i=0;i<16;i++){
      const r=await fly(7800)
      if(r.panel)throw Error(JSON.stringify(r))
      if(r.leg===1){
        assert.equal(r.time,0)
        assert.equal(r.district,'货运竖井')
        return
      }
    }
    assert.fail('failed to enter the freight shaft')
  }

  // Step at the same 30 Hz as the full chapter timing test. Stop exactly on
  // the spawn frame for a matching view before the pilot picks a target.
  async function shaft(prefix,retry=false){
    await page.evaluate(()=>{
      const s=sim.op.inspectShaft()
      window.shaftTrace={start:sim.op.read().playTime,maxHp:s.maxHp,maxShield:s.maxShield,
        hp:s.hp,shield:s.shield,lockShots:0,events:[],frames:0}
    })
    for(;;){
      const result=await page.evaluate(retry=>{
        const log=window.shaftTrace
        const round=n=>+n.toFixed(2)
        while(log.frames++<30*150){
          const r=sim.fly(1)
          const s=sim.op.inspectShaft()
          log.hp=Math.min(log.hp,s.hp)
          log.shield=Math.min(log.shield,s.shield)
          if(!log.tugs && s.tugs.length){
            log.tugs=s.tugs
            log.drones=s.drones
            log.first=r.time
            log.fightHp=s.hp
            log.fightShield=s.shield
            log.camera=[...s.camera.position.toArray(),...s.camera.quaternion.toArray()].map(n=>+n.toFixed(5))
            log.pose=[...r.player,...s.tugs.flatMap(u=>u.o.position.toArray())].map(round)
          }
          let event
          if(log.tugs){
            log.fightHp=Math.min(log.fightHp,s.hp)
            log.fightShield=Math.min(log.fightShield,s.shield)
            if(r.leg===1 && s.crates.length)log.crates=s.crates
            if(log.lock && s.mag<log.mag)log.lockShots++
            log.lock=s.lock
            log.mag=s.mag
            const released=log.tugs.filter(u=>u.released).length
            if(log.first===r.time)event='arrival'
            else if(!log.events.includes('approach') && r.time-log.first>=.59)event='approach'
            else if(released===1 && !log.events.includes('released'))event='released'
            else if(released===2 && !log.events.includes('both'))event='both'
            else if(s.lock && !log.events.includes('lock'))event='lock'
            else if(s.crates.some(u=>u.hp>0) && !log.events.includes('cargo'))event='cargo'
            else if(s.crates.some(u=>u.hp&&u.secured&&u.fall>.6&&u.o.position.distanceTo(s.camera.position)<29)&&!log.events.includes('field'))event='field'
            if(event)log.events.push(event)
          }
          if(r.panel || r.leg!==1 || (retry&&event==='released')){
            const seconds=r.playTime-log.start
            const tugs=log.tugs||[],drones=log.drones||[],crates=log.crates||[]
            return {result:r.panel|| (r.leg===2?'clear':'retry'),leg:r.leg,seconds:round(seconds),
              fightStart:log.first==null?null:round(log.first),fightSeconds:log.first==null?null:round(seconds-log.first),
              maxHp:log.maxHp,maxShield:log.maxShield,lowestHp:round(log.hp),lowestShield:round(log.shield),
              fightMinHp:log.fightHp==null?null:round(log.fightHp),fightMinShield:log.fightShield==null?null:round(log.fightShield),
              fightHullPct:log.fightHp==null?null:round(100*log.fightHp/log.maxHp),
              haulers:tugs.map(u=>u.hp>0?'flying':u.released?'released':'down'),
              interceptor:drones.map(u=>u.hp>0?'flying':'down'),dropped:crates.length,
              collected:crates.filter(u=>!u.hp).length,charged:s.charged,lockShots:log.lockShots,
              camera:log.camera,pose:log.pose,events:log.events,radio:s.radio,
              medkits:crates.filter(u=>u.kind==='medkit').length}
          }
          if(event)return {event}
        }
        throw Error('shaft timeout '+JSON.stringify(sim.op.read()))
      },retry)
      if(prefix)await shot(prefix+'-'+(result.event||result.result))
      if(!result.event){
        await page.evaluate(()=>delete window.shaftTrace)
        return result
      }
    }
  }
  async function abort(){
    if(!await page.locator('#op-abort').isVisible())await page.keyboard.press('g')
    await click('#op-abort')
  }
  for(const [difficulty,level] of [['standard',0],['ace',0],['ace',2]]){
    for(const cut of baseline?[false]:[false,true]){
      await start(difficulty,level,cut)
      const name='shaft-'+difficulty+'-'+level+'-'+(cut?'locks':'direct')
      const r=await shaft(name)
      console.log(name,JSON.stringify(r))
      await abort()
      if(baseline&&r.result==='defeat' && difficulty==='ace'&&!level&&!cut)continue
      assert.equal(r.result,'clear',name)
      assert.equal(r.leg,2)
      assert.deepEqual(r.haulers,cut?['released','released']:['down','down'])
      assert.deepEqual(r.interceptor,['down'])
      assert.equal(r.dropped,2)
      assert.equal(r.collected,2)
      if(!baseline)assert.equal(r.medkits,2)
      if(!baseline)assert.match(r.radio,cut?/穿甲弹/:/药瓶/)
      assert.equal(r.charged,cut)
      if(cut)assert.equal(r.lockShots,2)
    }
  }
  if(!baseline){
    await start('standard',0,'mixed')
    const mixed=await shaft('shaft-mixed')
    assert.equal(mixed.result,'clear')
    assert.deepEqual(mixed.haulers.sort(),['down','released'])
    assert.equal(mixed.lockShots,1)
    assert.equal(mixed.charged,false)
    assert.equal(mixed.collected,2)
    assert.match(mixed.radio,/一箱药/)
    console.log('PASS single lock',JSON.stringify(mixed))
    await abort()
    await start('standard',0,true)
    const partial=await shaft('shaft-partial',true)
    assert.equal(partial.result,'retry')
    await page.keyboard.press('g')
    await click('#op-retry')
    const clean=await page.evaluate(()=>{
      const r=sim.op.read(),s=sim.op.inspectShaft()
      return [r.leg,r.time,s.hp===s.maxHp,s.shield===s.maxShield,s.mag===s.capacity,
        s.charged,s.lock,s.tugs.length,s.crates.length]
    })
    assert.deepEqual(clean,[1,0,true,true,true,false,false,0,0])
    const retry=await shaft(null)
    assert.equal(retry.result,'clear')
    assert.equal(retry.collected,2)
    assert.equal(retry.lockShots,2)
    assert.ok(retry.charged)
    console.log('PASS shaft retry from one cut lock',JSON.stringify(retry))
    await abort()
  }
}
