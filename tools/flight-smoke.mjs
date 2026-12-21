// Replay an actual keyboard route against the offline bundle, in a fresh profile.
// Only the animation clock is controlled. No scene, save, or physics hooks.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const output = process.env.INKRUN_SHOTS
if (output) mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 480)) })
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  await page.addInitScript(() => {
    let now = 0, list = []
    window.requestAnimationFrame = fn => list.push(fn)
    window.advance = (n, dt) => {
      if (!now) now = performance.now()
      for (let i = 0; i < n; i++) {
        now += dt
        for (const cb of list.splice(0)) cb(now)
      }
    }
  })
  const tick = async (n = 1, ms = 50) => {
    await page.evaluate(([n, dt]) => advance(n, dt), [n, ms])
    assert.deepEqual(errors, [])
  }
  // Playwright's actionability checks use the page's RAF, which is paused here.
  const click = selector => page.locator(selector).click({ force: true, timeout: 5000 })
  const key = key => page.keyboard.press(key)
  const shot = async name => {
    if (output) await page.screenshot({ path: output + '/' + name + '.jpg', quality: 93 })
  }
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('inkrun_sandbox_v4')))
  const startTrial = async () => {
    await key('g')
    await click('[data-tab="trials"]')
    assert.equal(await page.locator('[data-trial]').count(), 8)
    await click('[data-trial="trial_windfarm"]')
    await tick(3)
    assert.equal(await page.locator('#tut-card').isVisible(), false)
  }
  await page.goto(pathToFileURL('破空.html').href)
  await tick(2, 40)
  const renderer = await page.evaluate(() => {
    const gl = document.getElementById('game').getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  console.log('WebGL 2:', renderer)
  await key('g')
  await click('[data-tab="map"]')
  assert.equal(await page.locator('[data-tp]').count(), 12)
  const farmPoint = '.hg-map-point[data-wp="windfarm"] text'
  await click(farmPoint)
  assert.equal((await save()).waypoint?.id, 'windfarm')
  await shot('map')
  await click(farmPoint)
  assert.equal((await save()).waypoint, null)
  await click('[data-tp="windfarm"]')
  await tick(6, 40)
  const discovered = await save()
  assert.ok(discovered.discovered.includes('windfarm'))
  assert.equal(discovered.xp, 45)
  assert.match(await page.locator('#score').innerText(), /海上风电场/)
  if (output) {
    await page.waitForTimeout(3100)
    await shot('windfarm')
  }
  await startTrial()
  await shot('start')
  await key('Escape')
  await tick(3)
  assert.ok(await page.locator('#pause-menu').isVisible())
  await key('Escape')
  await key('g')
  assert.equal(await page.locator('[data-trial="trial_windfarm"]').innerText(), '重试')
  await click('[data-trial="trial_windfarm"]')
  await tick(3)
  await key('g')
  await click('#hg-trial-exit')
  await key('g')
  assert.equal(await page.locator('#hg-trial-exit').count(), 0)
  assert.deepEqual((await save()).trialBests, {})
  await key('g')
  console.log('PASS map marker, first discovery, pause, restart and cancellation')

  const fly = async (capture) => {
    await startTrial()
    // [key, first frame held, release frame] on the starter frame at 50 ms.
    const inputs = [
      ['Shift', 0, 133], ['d', 29, 38], ['d', 45, 56], ['a', 68, 70], ['a', 80, 98],
      ['d', 114, 123], ['Space', 33, 35], ['Space', 49, 52],
      ['c', 69, 71], ['c', 87, 91], ['Space', 121, 123],
    ]
    let cursor = 0
    const marks = new Set(inputs.flatMap(([, a, b]) => [a, b]))
    for (const i of [...marks].sort((a, b) => a - b)) {
      if (i > cursor) await tick(i - cursor)
      cursor = i
      for (const [key, a, b] of inputs) {
        if (i === a) await page.keyboard.down(key)
        if (i === b) await page.keyboard.up(key)
      }
      if (capture && [29, 49, 68, 98].includes(i)) await shot('gate-' + i)
    }
    await tick(2)
    const result = await save()
    console.log('Run', result.trialBests, result.trialPrecision, { alloy: result.alloy, cores: result.cores, xp: result.xp })
    if (capture && output) { await page.waitForTimeout(450); await shot('finish') }
    assert.ok(result.trialBests.trial_windfarm > 5 && result.trialBests.trial_windfarm <= 10)
    assert.equal(result.trialPrecision.trial_windfarm, 8)
    assert.match(await page.locator('#phase-banner').innerText(), /获得金牌/)
    return result
  }
  const first = await fly(true)
  assert.equal(first.cores, 3)
  await page.reload()
  await tick(3)
  await key('g')
  await click('[data-tab="trials"]')
  const card = await page.locator('.hg-row-card:has([data-trial="trial_windfarm"])').innerText()
  assert.ok(card.includes(first.trialBests.trial_windfarm.toFixed(2) + 's') && card.includes('8/8'))
  await shot('records')
  await key('g')
  const repeat = await fly(false)
  assert.equal(repeat.cores, first.cores)
  assert.equal(repeat.alloy - first.alloy, 42)
  assert.equal(repeat.xp - first.xp, 36)
  console.log('PASS gold, 8/8 accuracy, reload and repeat payouts')
  await startTrial()
  await key('g')
  await click('[data-tab="map"]')
  await click('[data-tp="hub"]')
  await tick(3)
  await key('g')
  await click('[data-tab="trials"]')
  assert.equal(await page.locator('#hg-trial-exit').count(), 0)
  await page.reload()
  await tick(2)
  await key('Enter')
  await tick(35)
  assert.equal(await page.locator('#launch').isVisible(), false)
  assert.match(await page.locator('#score').innerText(), /苍穹号/)
  assert.deepEqual(errors, [])
  console.log('PASS fast travel cancels race, Enter launches, no network requests or runtime errors')
} finally { await browser.close() }
