// Exercise the distributed HTML in a fresh offline profile. The probe reads
// only the final canvas labels shown to the pilot. Inputs go through Playwright.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const output = process.env.INKRUN_SHOTS
if (output) mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, offline: true })
  const errors = []
  const url = pathToFileURL('破空.html').href
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 500)) })
  page.on('request', r => {
    if (r.url() !== url && !/^(blob:|data:)/.test(r.url())) errors.push('External request ' + r.url())
  })
  await page.addInitScript(() => {
    let now = 0, callbacks = []
    window.requestAnimationFrame = cb => callbacks.push(cb)
    const draw = CanvasRenderingContext2D.prototype.fillText
    const labels = []
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === 'fx') labels.push(String(args[0]))
      return draw.apply(this, args)
    }
    window.advance = count => {
      if (!now) now = performance.now()
      for (let i = 0; i < count; i++) {
        labels.length = 0
        now += 50
        for (const cb of callbacks.splice(0)) cb(now)
      }
      return labels.join('\n')
    }
  })
  const tick = async (n = 1) => {
    const text = await page.evaluate(n => advance(n), n)
    assert.deepEqual(errors, [])
    return text
  }
  const key = name => page.keyboard.press(name)
  async function hold(name, n) {
    await page.keyboard.down(name)
    const text = await tick(n)
    await page.keyboard.up(name)
    return text
  }
  const click = selector => page.locator(selector).click({ force: true, timeout: 5000 })
  async function shot(name) {
    if (output) await page.screenshot({ path: output + '/' + name + '.jpg', quality: 94 })
  }
  const save = () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('inkrun_sandbox_v4'))
    return s && [s.operations, s.alloy, s.cores, s.xp, s.totalKills]
  })
  await page.goto(url)
  await tick(2)
  const before = await save()
  await click('#btn-launch-hangar')
  await click('[data-tab="operations"]')
  const pane = page.locator('#pane-operations')
  assert.equal(await pane.isVisible(), true)
  assert.equal(await pane.locator('[data-operation]').count(), 3)
  assert.match(await pane.innerText(), /通关 0 \/ 3/)
  await tick()
  await shot('operations')

  const creatures=['电鳐','巨型灯笼鱼','火蝠','火龙','雪鹰','巨型雪鸮','火山蝎','巨型乌贼']
  async function compactGuide(index){
    for(const [width,height] of [[320,568],[667,375],[1024,768]]){
      await page.setViewportSize({width,height})
      await tick(5)
      const clipped=await page.locator('.wild-guide').evaluate(panel=>{
        const rect=selector=>panel.querySelector(selector).getBoundingClientRect()
        if(rect('article').bottom>rect('nav').top)return 'article overlaps selection'
        if(rect('article').top<rect('header').bottom)return 'article overlaps header'
        for(const b of panel.querySelectorAll('button')){
          const box=b.getBoundingClientRect()
          if(box.left<0||box.right>innerWidth||box.top<0||box.bottom>innerHeight||
            b.scrollWidth>b.clientWidth||!b.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))return b.innerText
        }
      })
      assert.equal(clipped,undefined,'Guide '+width+'×'+height+': '+clipped)
      await shot('guide-'+index+'-'+width)
    }
    await page.setViewportSize({width:2560,height:1440})
    await tick(5)
  }
  for(const [i,map] of ['archive','forge','pass'].entries()){
    await click('[data-guide="'+map+'"]')
    await tick(9)
    const name=page.locator('.wild-guide h1')
    assert.equal(await name.innerText(),creatures[2*i])
    for(let j=2*i;j<=2*i+1;j++){
      if(j%2)await key('ArrowRight')
      assert.equal(await name.innerText(),creatures[j])
      await tick(14)
      await shot('guide-'+j)
      await click('.wg-show')
      await tick(j%2?34:21)
      await click('.wg-hold')
      assert.equal(await page.locator('.wg-hold').innerText(),'继续动作')
      await tick(2)
      await shot('pose-'+j)
      await click('.wg-hold')
      await tick(15)
      await shot('attack-'+j)
      await tick(32)
    }
    await page.mouse.move(900,410)
    await page.mouse.down()
    await page.mouse.move(1190,580,{steps:5})
    await page.mouse.up()
    await page.mouse.wheel(0,-220)
    await tick(4)
    await shot('detail-'+i)
    await click('.wg-home')
    if(i===0){
      await click('[data-animal="7"]')
      assert.equal(await name.innerText(),creatures[7])
      assert.match(await page.locator('.wild-guide article small').innerText(),/第 7 段 · 沉船滩/)
      await tick(14)
      await shot('guide-7')
      await click('.wg-show')
      await tick(21)
      await click('.wg-hold')
      await tick(2)
      await shot('pose-7')
      await click('.wg-hold')
      await tick(9)
      await shot('attack-7')
      await tick(45)
      await shot('squid-right')
      await tick(51)
      await click('.wg-hold')
      await tick(2)
      await shot('squid-ink')
      await page.mouse.move(1480,540)
      await page.mouse.down()
      await page.mouse.move(1630,580,{steps:5})
      await page.mouse.up()
      await tick(2)
      await shot('squid-ink-angle')
      await click('.wg-home')
      await click('.wg-show') // Restart while the cloud is frozen.
      assert.equal(await page.locator('.wg-hold').innerText(),'暂停动作')
      await tick(4)
      await shot('squid-replay')
      await tick(122)
      await shot('squid-second-ink')
      await tick(24)
      await key('ArrowRight')
      assert.equal(await name.innerText(),creatures[0])
      await key('ArrowLeft')
      assert.equal(await name.innerText(),creatures[7])
      await compactGuide(7)
    }else if(i===1){
      assert.equal(await page.locator('[data-animal]').count(),creatures.length)
      await click('[data-animal="6"]')
      assert.equal(await name.innerText(),creatures[6])
      assert.match(await page.locator('.wild-guide article small').innerText(),/第 7 段 · 采石场/)
      await tick(14)
      await shot('guide-6')
      await click('.wg-show')
      await tick(27)
      await click('.wg-hold')
      await tick(2)
      await shot('pose-6')
      await click('.wg-hold')
      await tick(11)
      await shot('attack-6')
      await tick(33)
      await shot('claws-open')
      await tick(11)
      await shot('claws-closed')
      await tick(12)
      await click('.wg-show')
      await tick(38)
      await click('.wg-show') // Restart with a fireball still in flight.
      await tick()
      await key('ArrowRight')
      assert.equal(await name.innerText(),creatures[7])
      await key('ArrowLeft')
      assert.equal(await name.innerText(),creatures[6])
      await compactGuide(6)
    }
    if(i===1)await click('.wg-back')
    else await key('Escape')
    await tick()
    assert.equal(await page.locator('.wild-guide').count(),0)
    assert.equal(await pane.isVisible(),true)
    assert.deepEqual(await save(),before)
  }
  await click('[data-tab="trials"]')
  const shortcut=page.locator('#hg-creatures')
  assert.ok((await shortcut.innerText()).includes('查看 '+creatures.length+' 种野外生物'))
  await shortcut.scrollIntoViewIfNeeded()
  await tick()
  await shot('creature-shortcut')
  await click('#hg-creatures')
  await tick()
  assert.equal(await page.locator('[data-animal]').count(),creatures.length)
  await key('Escape')
  await tick()
  assert.equal(await shortcut.isVisible(),true)
  await click('[data-tab="operations"]')
  assert.deepEqual(await save(),before)
  console.log('PASS',creatures.length,'creature rigs, fireballs, claws, tentacles, ink, compact viewports, replay, freeze, rotation, reset, exit and unchanged save')

  async function enter(id, title) {
    await click('[data-operation="' + id + '"]')
    const intro = await tick(17)
    assert.match(intro, /ENTER\s+跳过/)
    assert.ok(intro.includes(title), intro)
    await shot(id + '-intro')
    await key('Enter')
    const hud = await tick()
    assert.match(hud, /01 \/ 14/)
    assert.match(hud, /HP/)
    assert.match(hud, /SHD/)
    assert.match(hud, /KM\/H/)
    assert.match(hud, /导弹就绪/)
    assert.match(hud, /闪避就绪/)
    await shot(id + '-flight')
    return hud
  }
  async function abort(id) {
    await key('Escape')
    await tick()
    assert.ok(await page.locator('#op-menu').isVisible())
    assert.match(await page.locator('#op-menu h2').innerText(), /行动暂停/)
    await shot(id + '-pause')
    await click('#op-abort')
    await tick()
    assert.equal(await page.locator('#op-menu').count(), 0)
    assert.ok(await pane.isVisible())
    assert.match(await pane.innerText(), /通关 0 \/ 3/)
    assert.deepEqual(await save(), before, 'withdrawal must not grant rewards')
  }

  const first = await enter('archive', '海底车站')
  assert.match(first, /记录仪\s+76m/)
  // Two 50 ms yaw steps line up the starting drone on the left.
  await hold('ArrowLeft', 2)
  const salvo = await hold('e', 1)
  assert.match(salvo, /导弹\s+\d+\.\ds/)
  await shot('archive-missile')
  await page.mouse.down()
  const fire = await tick(3)
  await page.mouse.up()
  const rounds = s => Number(s.match(/(\d+)\s+\/ ∞/)?.[1])
  assert.ok(rounds(fire) < rounds(first), fire)
  await key('r')
  let reload = await tick()
  for (let i=0; i<30 && !reload.includes('[R] 快速换弹'); i++) reload=await tick()
  assert.match(reload, /快速换弹/)
  await key('r')
  const charged = await tick()
  assert.match(charged, /本弹匣伤害 \+25%/)
  assert.equal(rounds(charged), rounds(first))
  await hold('ArrowRight', 2)
  const near = await hold('w', 56)
  assert.match(near, /读取记录仪\s+[1-9]\d*%/)
  await shot('archive-record')
  const roll = await hold('q', 3)
  assert.match(roll, /闪避冷却/)
  await shot('archive-dodge')
  await abort('archive')
  console.log('PASS archive cinematic, skip, missiles, weapon fire, flight, cabin capture, dodge and withdrawal')

  const second = await enter('forge', '火山工厂')
  assert.match(second, /击毁泵站\s+0 \/ 3/)
  await abort('forge')
  const third = await enter('pass', '雪山大桥')
  assert.match(third,/先打护航机/)
  await hold('w',18)
  await shot('pass-deck')
  await abort('pass')
  console.log('PASS mountain pass, approach, pause, abort, unchanged save')
  await click('#hg-close')
  await hold('w', 3)
  assert.match(await page.locator('#score').innerText(), /苍穹号/)
  assert.equal(await page.locator('.in-operation').count(), 0)
  await shot('return')
  assert.deepEqual(await save(), before)
  assert.deepEqual(errors, [])
  console.log('PASS forge cinematic, skip, pump objective, withdrawal, overworld return, isolated save and offline resources')
} finally { await browser.close() }
