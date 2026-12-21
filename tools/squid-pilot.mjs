// Two approaches with a new pilot. The test only sets flight inputs, heading
// and trigger state. The arm and the player use the playable collision mesh.
import assert from 'node:assert/strict'

export const probe=`
    wreck(){
      const u=units.find(e=>e.kind==='squid')
      if(!u)return null
      const a=u.attack
      return {hp:u.hp,age:u.age,attack:a?.type,clock:a?.age,side:a?.side,reach:u.pose.reach,ink:u.cloud?.age,hold:u.hold,
        hit:a?.damaged,dodge:a?.dodged,retired:u.retired,counter:u.counter,wrapped:!!u.snarled,
        task,phase,message,playerHp:player.hp,shield:player.shield,elapsed:stageTime,
        location:pos.toArray().map(Math.round),d:Math.round(pos.distanceTo(u.o.position))}
    },
`

export const controls=`
        if(victim?.kind==='squid'&&window.wreck){
          const q=window.wreck,u=victim,a=u.attack
          const hiding=q.bait&&!u.snarled
          const aimAt=hiding?u.wreck.point(27,-4,46):u.o.position
          const delta=aimAt.clone().sub(pos)
          const d=delta.length()
          const to=hiding&&d>4?delta.normalize():u.o.position.clone().sub(pos).normalize()
          yaw=Math.atan2(-to.x,-to.z)
          pitch=Math.asin(to.y)
          if(q.exposed){
            if(d>31)keys.add('KeyW')
            return
          }
          if(hiding){
            if(d>4){
              // Strafe right on approach, keeping the mast in the frame.
              yaw+=Math.atan2(.85,Math.cos(pitch))
              keys.add('KeyW');keys.add('KeyD')
            }
            return
          }
          if(q.bait){
            if(u.hold>1.72)keys.add('KeyA')
            if(u.counter>0&&target)q.counter=true
          }else{
            if(a?.type==='lash'&&a.age>1.03&&!a.ended&&!player.dodge)keys.add('dodgeTap')
            if(u.counter>0)q.counter=true
            if(u.cloud?.age>.47){q.ink=true;if(u.cloud.age<1.32)keys.add('KeyA')}
          }
          if(d>(q.bait?38:31))keys.add('KeyW')
          if((q.bait||q.ink)&&target){keys.add(0);keys.add('KeyE')}
          return
        }
`

export async function testSquid(page,click,fly,shot){
  await click('[data-operation="archive"]')
  for(let i=0;i<21;i++){
    const p=await fly(7800)
    if(p.panel)throw Error(JSON.stringify(p))
    if(p.leg===4)break
  }
  for(const route of ['exposed','dodge','mast']){
    const bait=route==='mast'
    if(route!=='exposed'){
      await page.keyboard.press('g')
      await click('#op-retry')
    }
    const first=await fly(1)
    assert.ok(first.leg===4&&first.time<.1&&!first.panel)
    assert.equal(await page.evaluate(()=>sim.op.wreck()),null)
    const entry=await page.evaluate(route=>{
      window.wreck={bait:route==='mast',exposed:route==='exposed'}
      for(let i=0;i<5100;i++){
        const p=sim.fly(1)
        if(p.panel||p.leg!==4)throw Error(JSON.stringify(p))
        if(p.creature==='squid')return sim.op.wreck()
      }
      throw Error('did not reach the wreck')
    },route)
    assert.ok(!entry.ink&&!entry.wrapped&&!entry.hold&&!entry.counter)
    if(route==='exposed'){
      // Fly straight into a cast and linger in the ink. Retry mid-cloud.
      const hits=await page.evaluate(()=>{
        let lash
        for(let i=0;i<360;i++){
          if(sim.fly(1).panel)throw Error('pilot died during the opening')
          const r=sim.op.wreck()
          if(!lash&&r.hit)lash=r
          if(lash&&r.ink>1.6)return {lash,ink:r}
        }
      })
      assert.ok(hits&&hits.lash.shield<entry.shield)
      assert.ok(!hits.lash.counter&&!hits.ink.counter)
      const life=r=>r.shield+r.playerHp
      assert.ok(life(hits.ink)<life(hits.lash))
      console.log('No evasion, armour plus shield', [entry,hits.lash,hits.ink].map(life))
      continue
    }
    const seen=new Set()
    let r,clear,windowLength=0
    for(let n=0;n<310;n++){
      r=await page.evaluate(()=>{
        const p=sim.fly(3)
        if(p.leg!==4||p.panel)throw Error(JSON.stringify(p))
        return sim.op.wreck()
      })
      if(r.hp)assert.equal(r.phase,'wreck')
      else clear??=r.age
      windowLength=Math.max(windowLength,r.counter)
      if(!bait&&r.ink>.47&&!seen.has('pause')){
        seen.add('pause')
        await page.keyboard.press('g')
        assert.equal((await fly(30,true)).panel,'pause')
        const paused=await page.evaluate(()=>sim.op.wreck())
        assert.equal(paused.ink,r.ink)
        assert.equal(paused.elapsed,r.elapsed)
        await click('#op-continue')
      }
      const key=r.task.includes('5/5')?'recording':!r.hp?(r.retired?'recorder':'fall'):
        r.hold>1.6&&r.hold<2.1?'snag':r.hold>0&&r.hold<1.4?'opening':
        r.ink>.77?'cloud':r.ink>.45?'ink':r.attack==='ink'&&r.clock>.84?'breath':
        r.reach>.68?'lash':r.clock>.82&&r.attack==='lash'?'coil':r.age>.55&&!r.attack?'arrival':null
      if(key&&!seen.has(key)){
        seen.add(key)
        await shot((bait?'mast-':'squid-')+key)
      }
      if(key==='recording'||r.age>26)break
    }
    const q=await page.evaluate(()=>window.wreck)
    console.log({q,seen:[...seen],clear,windowLength,r})
    assert.ok(Math.abs(windowLength-(bait?2.65:1.65))<.11)
    assert.ok(q.counter&&seen.has('recording')&&seen.has('fall'))
    assert.equal(r.wrapped,bait)
    assert.equal(r.phase,'journey')
    assert.match(r.message,/船长的录音/)
    if(bait)assert.ok(seen.has('snag')&&seen.has('opening'))
    else assert.ok(seen.has('pause')&&seen.has('lash')&&seen.has('cloud'))
    const p=await fly(950)
    assert.ok(!p.panel&&p.task!==r.task,'pass the next supply gate')
  }
}
