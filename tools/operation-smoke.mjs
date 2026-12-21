// Simulated pilot, no teleportation, scripted hits, invulnerability or save injection.
// The test build exposes steering & telemetry only. No probes ship in the offline HTML.
import { build } from 'vite'
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const timed = process.argv.includes('--duration')
const balance = process.argv.includes('--balance') ? await import('./operation-balance.mjs') : null
const quarry=process.argv.includes('--quarry') ? await import('./quarry-pilot.mjs') : null
const shaft=process.argv.includes('--shaft') ? await import('./shaft-pilot.mjs') : null
const squid=process.argv.includes('--squid') ? await import('./squid-pilot.mjs') : null
const instrument = (squid?.probe || '') + (balance?.probe || '') + (quarry?.quarryTelemetry || '') + (shaft?.probe || '') + `
    read:()=>({creature:units.find(u=>u.animal&&u.hp&&!u.immune)?.kind,leg,step:step(),district:rescue?.name,dodge:player.dodge,stage,reel,panel,task,playTime,hp:player.hp, time:stageTime,player:pos.toArray(),
      route:rescue?.route, boat:rescue?.boat?.hp,wave:rescue?.wave, progress:rescue?.progress,
      targets:units.filter(e=>e.hp).map(e=>[e.kind,e.hp]),reward,outcome}),
    intent:()=>keys.has(0),
    changed:was=>!!panel||leg!==was.leg||stage!==was.stage||reel!==was.reel,
    steer(){
      const aimable = units.filter(e=>e.hp&&!e.device&&!e.immune)
      const lane=window.route||'inside'
      const node = units.find(e=>e.hp&&e.device&&e.objective&&(!e.route||e.route===lane)&& !(snow && e.kind==='lift' && lane==='express'))
      const targets = aimable.sort((a,b)=>pos.distanceTo(a.o.position)-pos.distanceTo(b.o.position))
      if(leg>=0){
        const victim = targets.find(u=>u.transmitting) || targets[0]
        const goal = victim || node
        keys.clear()
        if(!goal)return
        ${quarry?.quarryControls || ''}
        ${shaft?.controls || ''}
        ${squid?.controls || ''}
        const to=goal.o.position.clone().sub(pos)
        const dist=to.length()
        to.normalize()
        yaw=Math.atan2(-to.x,-to.z)
        pitch=Math.asin(to.y)
        if(!victim || dist>42 || (!target && dist>26))keys.add('KeyW')
        const lag=window.reaction
        if(lag){
          if(victim!==lag.previous){lag.previous=victim;lag.wait=lag.delay}
          lag.wait-=1/30
          lag.minimum[leg]=Math.min(lag.minimum[leg]??1,player.hp/stats.maxHp)
        }
        if(victim && (!lag||lag.wait<=0)){keys.add(0);keys.add('KeyE')}
        if((rescue.pulse?.left<.22 || targets.some(u=>u.attack && u.pose?.windup>.92)) && !player.dodge)keys.add('dodgeTap')
        return
      }
      const firstPump = units.find(e=>e.hp&&e.kind==='pump')
      const victim = firstPump || (snow && targets.find(u=>u.objective)) || targets.find(u=>u.door) || targets[0]
      // Fly around the tower via its western maintenance viaduct.
      const detour = hot && stage===0 && firstPump && (
        stageCount===0 && pos.x>-54 ? V(-67,30,64)
        : stageCount>=1 && pos.x< -12 && pos.z>-44 ? V(-72,42,-60)
        : stageCount===2 && pos.x<36 ? V(60,52,-64) : null)
      const align = node?.route && (Math.abs(pos.x-17)>6 || pos.z< -124) ? V(17,22,-100) : null
      const leaveTower = snow && stage===2 && node?.kind==='handle' && pos.x>32 && pos.z>-88 ? V(lane==='express'?34:54,44,-95):null
      const dest = leaveTower || detour || align || node?.o.position || victim?.o.position
      if(!dest)return
      const d=dest.distanceTo(pos)
      const reach = node?.kind==='lift'?13:node?.kind==='handle'?11:node?.kind==='conduit' ? .1 : node?.kind==='boat' ? (window.chase?31:17) : node?.kind==='capsule'?10 : stage===2?6:hot?23:11
      const near = leaveTower || detour || align ? false : node ? d<reach : d < (stage===3?84:66)
      const lookAt = near && victim ? victim.o.position :
        node?.kind==='handle' && near ? V(6,27,95-227*rescue.progress) : dest
      const direction = lookAt.clone().sub(pos).normalize()
      yaw=Math.atan2(-direction.x,-direction.z)
      pitch=Math.asin(direction.y)
      keys.clear()
      if (!near || (victim && !target && !node && d>35))keys.add('KeyW')
      if (victim) { keys.add(0); keys.add('KeyE') }
      if(rescue?.pulse?.left < .23 && !player.dodge)keys.add('dodgeTap')
      if (snow && ship?.sweep && ship.sweep.left<1.5 && Math.abs(ship.sweep.height-pos.y)<11)
        keys.add(ship.sweep.height<60?'Space':'KeyC')
      if (stage===3 && hot && pos.y<86)keys.add('Space')
      if (pulse && !hot && pulse.left<1.2 && pulse.left>.15)keys.add('KeyD')
      if (stage===1 && hot && Math.floor(stageTime*2)%4===1 && d<16) keys.add('dodgeTap')
    },
`
const [bundle]=await build({configFile:false,logLevel:'error',plugins:[{
  name:'op-pilot',
  transform(src,id){
    if(id===resolve('operations.js')){
      assert.ok(src.includes('    frame,down,pointer,look,up:'))
      return src.replace('    frame,down,pointer,look,up:',instrument+'    frame,down,pointer,look,up:')
    }
    if(id===resolve('main.js'))return 'const requestAnimationFrame=()=>0\n'+src+`
      window.sim = {
        ${balance?.loadout || ''}
        ${quarry?.bladeLoadout || ''}
        ${shaft?.loadout || ''}
        get op(){return operation},
        counts:[],
        resetMetrics(){this.counts=[]},
        get save(){return loadProgress()},
        home(){return [pos.toArray(),rig.parent===scene,foes.length,runTime]},
        fly(n,manual=false) {
          const was=operation.read()
          for (let i=0;i<n;i++){
            if(!manual&&!was.reel)operation.steer()
            if(!was.reel && !was.panel){
              const row=this.counts[was.step]??={play:0,attack:0}
              row.play++
              if(!manual && operation.intent())row.attack++
            }
            operation.frame(1/30,2560,1440,false)
            if(operation.changed(was))break
          }
          return operation.read()
        }
      }
    `
  }
}],build:{write:false,lib:{entry:'main.js',name:'ink',formats:['iife']}}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const output=process.env.INKRUN_SHOTS
if(output)mkdirSync(output,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:2560,height:1440}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  const html=readFileSync('index.html','utf8').replace(/<script type=module.*?<\/script>/,'')
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}))
  await page.goto('http://127.0.0.1/operation-qa')
  await page.addScriptTag({content:bundle.output[0].code})
  const click=selector=>page.locator(selector).click()
  const fly=(n,manual=false)=>page.evaluate(([n,m])=>sim.fly(n,m),[n,manual])
  const shot=async name=>{
    await page.evaluate(()=>sim.op.frame(0,2560,1440,true))
    if(output)await page.screenshot({path:output+'/'+name+'.jpg',quality:93})
    assert.deepEqual(errors,[])
  }
  const home=await page.evaluate(()=>sim.home())
  await click('#btn-launch-hangar')
  await click('[data-tab="operations"]')
  const report=async id=>{
    const steps=await page.evaluate(()=>sim.counts)
    const total=steps.reduce((n,row)=>n+row.play,0)
    const attack=steps.reduce((n,row)=>n+row.attack,0)
    assert.equal(steps.length,14)
    assert.ok(steps.slice(2,12).every(row=>row.attack>0))
    console.log('Pilot',id,JSON.stringify({total:+(total/30).toFixed(2),attacking:+(attack/30).toFixed(2),
      withoutTrigger:+((total-attack)/30).toFixed(2),stages:steps.map(row=>+(row.play/30).toFixed(2))}))
    return total/30
  }
  const districtShots=async (id,r,seen,repeat)=>{
    if(r.leg<0)return false
    const name=r.reel || (r.time===0?'area'+r.leg:r.creature?r.creature+r.leg:r.time>5?'battle'+r.leg:null)
    if(name && !seen.has(name)){
      seen.add(name)
      if(!repeat){
        if(r.reel)await fly(62)
        await shot(id+'-'+name)
      }
    }
    return true
  }
  // Fresh browser storage for each chapter: no rank bonuses from earlier
  // clears. Play every encounter with real physics and starter equipment.
  if(squid){
    await squid.testSquid(page,click,fly,shot)
    assert.deepEqual(errors,[])
  }else if(shaft){
    await shaft.testShaft(page,click,fly,shot)
    assert.deepEqual(errors,[])
  }else if(quarry){
    await quarry.testQuarry(page,click,fly,shot)
    assert.deepEqual(errors,[])
  }else if(process.argv.includes('--reaction')){
    // Apply the same aim delay on every target switch. Use the ordinary
    // initial loadout and the real attack, shield and movement rules.
    for(const delay of [0,.45,.5,.8,.85,.9]){
      await page.evaluate(delay=>window.reaction={delay,minimum:[],wait:0},delay)
      await click('[data-operation="archive"]')
      let r
      for(let i=0;i<16;i++){
        r=await fly(7800)
        if(r.panel||r.leg===2)break
      }
      const low=await page.evaluate(()=>window.reaction.minimum[1])
      console.log('Trench',delay,'s to aim, lowest hull',+(low*100).toFixed(2)+'%',r.panel||'next district')
      assert.equal(r.leg,2,'pilot failed to exit the trench at '+delay+'s')
      assert.ok(low>0&&low<=1)
      await page.keyboard.press('g')
      await click('#op-abort')
    }
    assert.deepEqual(errors,[])
  }else if(timed){
    for(const id of ['archive','forge','pass']){
      const save=await page.evaluate(()=>sim.save)
      assert.equal(save.xp,0)
      assert.equal(save.primary,'pulse')
      assert.equal(save.difficulty,'standard')
      assert.ok(!Object.values(save.upgrades).some(Boolean))
      await click('[data-operation="'+id+'"]')
      let r
      for(let i=0;i<36;i++){
        r=await fly(7800)
        if(r.panel || r.time>=259)break
      }
      assert.equal(r.panel,'victory',JSON.stringify(r))
      const total=await report(id)
      assert.ok(Math.abs(total-r.playTime)<.05)
      assert.ok(total>=810 && total<=990,id+' expected 15 minutes ± 10%')
      if(id==='pass')break
      // Only clear this test context's intercepted, disposable origin.
      await page.evaluate(()=>localStorage.clear())
      await page.reload()
      await page.addScriptTag({content:bundle.output[0].code})
      await click('#btn-launch-hangar')
      await click('[data-tab="operations"]')
    }
    assert.deepEqual(errors,[])
    console.log('PASS 3 isolated starter runs, gameplay only')
  }else await campaign()
  async function campaign(){
    for(const id of ['archive','forge','archive']){
      await page.evaluate(()=>sim.resetMetrics())
      const before=await page.evaluate(()=>sim.save)
      const repeat=!!before.operations?.[id]
      await page.evaluate(repeat=>{window.route=repeat?'outside':'inside'},repeat)
      await click('[data-operation="'+id+'"]')
      const marks = new Set(), seen = new Set()
      let current
      for(let i=0;i<1350;i++){
        current=await fly(45)
        if(current.panel)break
        if(await districtShots(id,current,seen,repeat))continue
        const key=current.reel||'stage'+current.stage
        if (current.stage===2 && !current.reel) {
          const name = current.route || 'convoy'+current.wave
          if (!seen.has(name)) {
            seen.add(name)
            await shot(id+'-'+name)
          }
        }
        if(!marks.has(key)){
          if(!repeat){
            if(current.reel==='rescue')await fly(63)
            if(current.reel==='climax'||current.reel==='outro')await fly(current.reel==='climax'?59:132)
            if(current.stage===3 && !current.reel)await fly(80)
            await shot(id+'-'+key)
          }
          marks.add(key)
        }
      }
      console.log(id, repeat?'replay':'first',current)
      assert.equal(current.panel,'victory')
      await report(id)
      assert.deepEqual([...marks],['intro','stage0','stage1','rescue','stage2','climax','stage3','outro'])
      if(output&&!repeat)await page.screenshot({path:output+'/'+id+'-victory.jpg',quality:93})
      await click('#op-continue')
      const after=await page.evaluate(()=>sim.save)
      assert.deepEqual(await page.evaluate(()=>sim.home()),home)
      assert.ok(!after.operationCheckpoints[id])
      assert.equal(after.operations[id].clears,repeat?2:1)
      if (id==='archive') {
        assert.equal(current.outcome.route,repeat?'outside':'inside')
        assert.equal(after.operations.archive.routes[current.outcome.route],true)
      } else {
        assert.ok(current.outcome.health>0)
        assert.ok(seen.has('convoy3'))
      }
      assert.equal(after.cores-before.cores,repeat?1:id==='forge'?7+Number(current.outcome.health>=.75):6)
      assert.equal(after.alloy-before.alloy,repeat?413:id==='forge'?1370:1180)
      assert.equal(after.xp-before.xp,repeat?273:id==='forge'?880:780)
    }
    for(const choice of ['worker','express']){
      const before=await page.evaluate(()=>sim.save)
      await page.evaluate(()=>sim.resetMetrics())
      const help=choice==='worker'
      await page.evaluate(choice=>{window.route=choice},choice)
      await click('[data-operation="pass"]')
      const seen=new Set()
      let current
      for(let step=0;step<1850;step++){
        current=await fly(30)
        if(current.panel)break
        if(await districtShots('pass',current,seen,!help))continue
        const mark=current.reel || 'stage'+current.stage
        if(!seen.has(mark)){
          seen.add(mark)
          if(current.reel)await fly(64)
          if(!help && current.reel==='outro'){
            const paid=await page.evaluate(()=>sim.save)
            await page.keyboard.press('Escape')
            assert.match(await page.locator('#op-menu h2').innerText(),/行动完成/)
            assert.deepEqual(await page.evaluate(()=>sim.save),paid)
            current=await fly(1)
            break
          }
          if(mark==='stage3')await fly(35)
          await shot('pass-'+choice+'-'+mark)
        }
        for(const [name,condition] of [
          ['under',current.stage===1 && current.progress>=.45 && current.progress<.7],
          ['lifting',current.task.includes('拉起')],
          ['bus',current.task.includes('守住开关') && current.progress>.5],
          ['engine',current.task.includes('机翼')],
        ])if(condition && !seen.has(name)){
          seen.add(name);await shot('pass-'+choice+'-'+name)
        }
      }
      console.log('pass',choice,current,[...seen])
      assert.equal(current.panel,'victory')
      await report('pass-'+choice)
      assert.ok(seen.has('under') && seen.has('engine') && seen.has('bus'))
      if(help)assert.ok(seen.has('lifting'))
      assert.equal(current.outcome.worker,help)
      if(output)await page.screenshot({path:output+'/pass-'+choice+'-victory.jpg',quality:94})
      await click('#op-continue')
      const after=await page.evaluate(()=>sim.save)
      assert.equal(after.operations.pass.workerSaved,true)
      assert.equal(after.operations.pass.clears,help?1:2)
      assert.equal(after.cores-before.cores,help?9:0)
      assert.equal(after.alloy-before.alloy,help?1560:546)
      assert.equal(after.xp-before.xp,help?980:343)
      assert.deepEqual(await page.evaluate(()=>sim.home()),home)
    }
    const before=await page.evaluate(()=>sim.save)
    await click('[data-operation="forge"]')
    let flight
    for(let i=0;i<42;i++) {
      flight=await fly(3500)
      if(flight.stage===2&&!flight.reel || flight.panel)break
    }
    assert.equal(flight.stage,2)
    assert.equal(flight.boat,600)
    const abandoned=await fly(3000,true)
    console.log('unattended boat',abandoned)
    assert.equal(abandoned.panel,'defeat')
    assert.equal(abandoned.boat,0)
    assert.match(await page.locator('#op-menu h2').innerText(), /救生艇/)
    await click('#op-continue')
    const retry = await fly(1,true)
    assert.ok(retry.stage===2 && retry.boat===600 && !retry.panel)
    await page.keyboard.press('g')
    assert.equal(await page.locator('#op-menu summary').textContent(),'回看本次通话')
    await page.locator('#op-menu summary').focus()
    await page.keyboard.press('Enter')
    assert.ok(await page.locator('#op-menu details').evaluate(el=>el.open))
    await page.locator('#op-abort').focus()
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('#op-menu').count(),0)
    assert.deepEqual(await page.evaluate(()=>({...sim.save,operationCheckpoints:{}})),before)
    await click('[data-resume="forge"]')
    assert.equal((await fly(1,true)).stage,2)
    await page.keyboard.press('g')
    await click('#op-abort')
    await click('[data-operation="archive"]')
    await page.keyboard.press('Enter')
    const checkpoint=await fly(450)
    assert.equal(checkpoint.stage,1)
    const dead=await fly(2500,true)
    assert.equal(dead.panel,'defeat')
    await click('#op-continue')
    const respawn=await fly(1,true)
    assert.ok(respawn.hp>0 && respawn.stage===1 && !respawn.panel)
    await page.keyboard.press('q')
    assert.ok((await fly(1,true)).dodge>0,'tap before the next frame still dodges')
    await page.keyboard.press('g')
    await click('#op-abort')
    assert.deepEqual(await page.evaluate(()=>({...sim.save,operationCheckpoints:{}})),before)
    assert.deepEqual(await page.evaluate(()=>sim.home()),home)
    const saved=await page.evaluate(()=>sim.save.operationCheckpoints)
    assert.equal(saved.forge.step,12)
    assert.equal(saved.archive.step,1)
    await page.reload()
    await page.addScriptTag({content:bundle.output[0].code})
    await click('#btn-launch-hangar')
    await click('[data-tab="operations"]')
    await click('[data-resume="archive"]')
    const restored=await fly(1,true)
    assert.ok(restored.playTime>=saved.archive.time && restored.step===1)
    for(let i=0;i<6;i++)if((await fly(4200)).step===4)break
    await fly(150)
    await page.keyboard.press('g')
    await click('#op-retry')
    const checkpointRetry=await fly(1,true)
    assert.equal(checkpointRetry.step,4)
    assert.equal(checkpointRetry.time,1/30)
    await page.keyboard.press('g')
    await click('#op-abort')
    const record=await page.evaluate(()=>sim.save.operationCheckpoints.archive)
    assert.equal(record.step,4)
    if(output)await page.screenshot({path:output+'/checkpoints.jpg',quality:93})
    await click('[data-resume="archive"]')
    const fromSave=await fly(1,true)
    assert.equal(fromSave.step,record.step)
    assert.ok(fromSave.playTime>=record.time)
    await page.keyboard.press('g')
    await click('#op-abort')
    if(balance){
      await balance.runBalance(page,click)
      await balance.runPassBalance(page,click)
    }
    assert.deepEqual(errors,[])
    console.log('PASS cinematics, 42 stages, mid-course save and reload, both bridge choices, both train routes, boat defeat and checkpoint, death, retry, abort, world restore and payouts')
  }
}finally{await browser.close()}
