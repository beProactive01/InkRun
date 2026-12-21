// Included only by the optional --balance build. The pilot starts from the
// rescue checkpoint, with no accumulated XP. No save data is read or written.
import assert from 'node:assert/strict'
import { WEAPONS } from '../progression.js'

export const probe = `
    escortTest(chase,delay,fps){
      if(panel)resume()
      else {cut();startStage(2,true)}
      const ship=rescue.boat
      let wait=0,prior=null
      for(let i=0;i<64*fps && !panel && stage===2;i++){
        const victim=units.find(e=>e.huntsBoat&&e.hp)
        if(prior!==victim){prior=victim;wait=delay}
        keys.clear()
        const center=ship.o.position
        const follow=pos.distanceTo(center)>(chase && victim?34:17)
        if (follow || victim) {
          const to=follow ? center : victim.o.position
          const d=to.clone().sub(pos).normalize()
          yaw=Math.atan2(-d.x,-d.z)
          pitch=Math.asin(d.y)
          if(follow || (chase && pos.distanceTo(to)>14))keys.add('KeyW')
          if(!follow && wait<=0){keys.add(0);keys.add('KeyE')}
        }
        wait-=1/fps
        frame(1/fps,2560,1440,false)
      }
      return stage===3 ? Math.floor(100*ship.hp/ship.max) : -1
    },
    endTest:leave,
`

export const loadout = `
    resources:()=>({...renderer.info.memory,programs:renderer.info.programs.length}),
    gear(primary,difficulty,level){
      state.primary=primary
      state.difficulty=difficulty
      state.xp=0
      state.upgrades.weapon=state.upgrades.armor=level
    },
`

export async function runBalance(page,click){
  console.log('Boat hull % | 30 Hz | 60 Hz | pursuit | 840 ms | instant')
  const cases=[[false,.42,30],[false,.42,60],[true,.42,60],[false,.84,60],[false,0,60]]
  for(const [difficulty,level] of [['standard',0],['ace',2],['inferno',4]]){
    for(const primary of Object.keys(WEAPONS)){
      await page.evaluate(gear=>sim.gear(...gear),[primary,difficulty,level])
      await click('[data-operation="forge"]')
      const samples=await page.evaluate(scenarios=>{
        const results=scenarios.map(c=>sim.op.escortTest(...c))
        sim.op.endTest()
        return results
      },cases)
      console.log(difficulty,primary,...samples)
      assert.ok(samples.every(x=>x>=0 && x<=100),difficulty+' '+primary+' escort failed')
      assert.ok(Math.abs(samples[0]-samples[1])<=15,primary+' frame-rate sensitivity')
    }
  }
}

// Complete the third chapter using the same pilot as the story smoke test.
// Render every stage boundary so renderer caches and level disposal are exercised.
export async function runPassBalance(page,click){
  let baseline
  for(const [difficulty,level] of [['standard',0],['ace',2],['inferno',4]]){
    for(const primary of Object.keys(WEAPONS)){
      const results=[]
      let warm
      for(const route of ['worker','express']){
        await page.evaluate(({gear,route})=>{
          window.route=route
          sim.gear(...gear)
        },{gear:[primary,difficulty,level],route})
        await click('[data-operation="pass"]')
        const status=await page.evaluate(()=>{
          let r
          for(let i=0;i<48;i++){
            sim.op.frame(0,2560,1440,true)
            r=sim.fly(4200)
            if(r.panel||r.time>250)break
          }
          return r
        })
        results.push(status.panel==='victory'?status.reward.time:'failed at '+status.stage)
        if(status.panel==='victory'){
          assert.equal(status.outcome.worker,route==='worker')
          await click('#op-continue')
        }else{
          if(!status.panel)await page.keyboard.press('g')
          await click('#op-abort')
        }
        const resources=await page.evaluate(()=>sim.resources())
        // Each weapon's shared meshes are uploaded on first use. Subsequent
        // runs must release every level-owned geometry, texture and program.
        if(baseline)assert.deepEqual(resources,baseline)
        if(warm)assert.deepEqual(resources,warm)
        warm=resources
      }
      console.log('Pass',difficulty,primary,...results)
      if(difficulty==='standard')assert.ok(results.every(Number.isFinite),'Starter weapon failed')
    }
    if(!baseline){
      baseline=await page.evaluate(()=>sim.resources())
      console.log('Pass after 16 exits',baseline)
    }
  }
  console.log('Pass after 48 exits',await page.evaluate(()=>sim.resources()))
}
