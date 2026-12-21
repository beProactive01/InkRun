// Run with node tools/combat-smoke.mjs from the game root (Playwright + Chrome).
// The browser and Vite bundle are disposable. Menus and weapon swaps use real
// input. Fixtures supply equipment, hits and a fixed clock, not a pilot AI.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'
import { getRegionTier, PILOT_RANKS } from '../progression.js'

const hooks = `
window.qa = {
  state, loadProgress, boss, foes, relays, crystals, pickups, relicVaults, crossed, resonanceOrbs, wound, hitRelay, hitResonanceOrb,
  addXP, bullet, fireEnemyMissiles, spawnPlasmaMine, snapToSpawn, resetRelays,
  get arena() { return activeArena },
  get hitstop() { return hitstop },
  get weapon() { return stats.weapon.id },
  get result() { return [state.bossKills, missionPhase, victoryTimer, victoryOpen, state.career.gauntletClears] },
  frame() { loop(prev + 50) },
  // Skip the GPU passes while advancing through death animations and intermissions.
  until(done) {
    for (let i = 0; i < 180 && !done(); i++) {
      dt = 0.05
      t += dt
      time.value = t
      step()
    }
    if (!done()) throw new Error('Timed out waiting for ' + done)
  },
  arenaObjects() {
    const hazards = [...shots, ...enemyMissiles, ...plasmaMines].filter(h => h.shooter?.arenaTag)
    return [...foes.filter(f => f.arenaTag), ...resonanceOrbs.filter(o => o.owner.arenaTag), ...hazards]
  },
  track() {
    this.nodes = this.arenaObjects().flatMap(x => [x.o, x.beam?.group]).filter(Boolean)
  },
  clean() {
    return !activeArena && !this.arenaObjects().length && this.nodes.every(node => !node.parent)
  }
}
`
const [bundle] = await build({
  configFile: false, logLevel: 'error',
  plugins: [{
    name: 'combat-probe',
    transform(source, id) {
      // Only suppress the game's RAF. Browser layout and Playwright still run normally.
      if (id === resolve('main.js')) return 'const requestAnimationFrame = () => 0\n' + source + hooks
    },
  }],
  build: { write: false, lib: { entry: 'main.js', name: 'ink', formats: ['iife'] } },
})

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 500)) })
  const html = readFileSync('index.html', 'utf8').replace(/<script type=module.*?<\/script>/, '')
  // Give localStorage an origin without touching the user's save or a live server.
  await page.route('**/*', route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: 'text/html', body: html })
    : route.abort())
  await page.goto('http://127.0.0.1/combat-smoke')
  await page.evaluate(() => localStorage.setItem('inkrun_gfx_preset_v1', 'perf'))
  await page.addScriptTag({ content: bundle.output[0].code })
  assert.deepEqual(errors, [])
  const click = selector => page.locator(selector).click({ timeout: 6000 })
  const health = () => page.evaluate(() => qa.foes.map(f => [f.region, f.hpBase, f.maxHp, f.hp, f.weakHp]))
  const initial = await health()
  for (const [region, base, maxHp] of initial) assert.equal(maxHp, Math.round(base * getRegionTier(region).hpMul), region)
  await page.evaluate(() => { qa.state.alloy += 120; qa.state.unlockedWeapons.push('scatter') })
  await click('#btn-launch-hangar')
  await click('[data-tab="loadout"]')
  await click('[data-liv="1"]')
  assert.equal(await page.evaluate(() => qa.state.livery), 1)
  assert.deepEqual(await health(), initial, 'painting changed enemy health')
  await click('[data-weap="scatter"]')
  await click('#hg-wep-act2')
  assert.deepEqual(await health(), initial, 'weapon swap changed enemy health')
  console.log('PASS regional HP after paint and equipment changes across', initial.length, 'enemies')

  const enterGauntlet = async () => {
    await click('[data-tab="missions"]')
    await click('#hg-gauntlet-btn')
    assert.deepEqual(await page.evaluate(() => [qa.arena.isGauntlet, qa.arena.wave]), [true, 1])
  }
  await enterGauntlet()
  await page.keyboard.press('2')
  assert.equal(await page.evaluate(() => qa.weapon), 'scatter')
  assert.equal(await page.evaluate(xp => { qa.addXP(xp); return qa.weapon }, PILOT_RANKS[1].xp), 'scatter')

  // End the first two rounds via the real damage, destruction and reward paths.
  const finalRound = async () => {
    for (const wave of [1, 2]) {
      const left = await page.evaluate(() => {
        for (const f of qa.arena.squad) qa.wound(f, f.maxHp * 10, 'missile')
        qa.until(() => qa.arena.intermission > 0)
        const count = qa.arenaObjects().length
        qa.until(() => !qa.arena.intermission)
        return [count, qa.arena.wave]
      })
      assert.deepEqual(left, [0, wave + 1])
    }
    const phase = await page.evaluate(() => {
      const guardian = qa.arena.squad.find(f => f.kind === 'boss')
      qa.wound(qa.boss, 20, 'blast')
      qa.wound(guardian, guardian.maxHp / 2, 'blast')
      const carrier = qa.arena.squad.find(f => f.kind === 'carrier')
      carrier.launchCool = 0
      qa.until(() => carrier.spawnedDrones > 0)
      return [qa.state.relaysCleared.length, qa.boss.hp === qa.boss.maxHp, guardian.hp < guardian.maxHp,
        guardian.bossPhase, qa.resonanceOrbs.filter(o => o.owner === guardian).length]
    })
    assert.deepEqual(phase, [0, true, true, 2, 3], 'only the campaign guardian requires the four relays')
  }
  await finalRound()
  await page.evaluate(() => {
    const shooter = qa.arena.squad[0], origin = shooter.o.position
    const count = qa.arenaObjects().length
    qa.bullet(origin, origin.clone().normalize(), true, { shooter })
    qa.fireEnemyMissiles(origin, 1, shooter)
    qa.spawnPlasmaMine(origin, shooter)
    if (qa.arenaObjects().length !== count + 3) throw new Error('Missing projectile or mine ownership')
    qa.track()
  })
  await page.keyboard.press('g')
  await click('[data-tab="map"]')
  await click('[data-tp="hub"]')
  assert.equal(await page.evaluate(() => qa.clean()), true, 'arena objects after fast travel')
  assert.equal(await page.evaluate(() => qa.foes.length), initial.length, 'orphaned escort after fast travel')
  console.log('PASS secondary weapon on promotion, shield isolation, arena cleanup on fast travel')

  await page.keyboard.press('g')
  await enterGauntlet()
  await finalRound()
  await page.evaluate(() => {
    qa.track()
    for (const orb of [...qa.resonanceOrbs]) if (orb.owner.arenaTag) qa.hitResonanceOrb(orb, orb.maxHp)
    for (const f of qa.arena.squad) qa.wound(f, f.maxHp * 10, 'missile')
    qa.until(() => !qa.arena)
  })
  assert.equal(await page.evaluate(() => qa.clean()), true, 'arena objects after victory')
  assert.equal(await page.evaluate(() => qa.foes.length), initial.length, 'orphaned escort after victory')
  assert.deepEqual(await page.evaluate(() => qa.result), [0, 1, 0, false, 1])
  assert.deepEqual(await page.evaluate(() => {
    const save = qa.loadProgress()
    return [save.bossKills, save.career.gauntletClears]
  }), [0, 1])
  console.log('PASS gauntlet completion and persisted reward without campaign victory')

  const respawn = await page.evaluate(() => {
    const ship = qa.foes.find(f => f.region === 'shipyard' && f.kind === 'cruiser')
    qa.snapToSpawn(ship.home.x, ship.home.y + 80, ship.home.z)
    qa.wound(ship, ship.maxHp * 10, 'missile', true)
    qa.until(() => !ship.o.visible)
    const broken = ship.weakBroken && !ship.weakpoint.visible && ship.respawn > 0
    ship.respawn = 0.01 // Skip the long cooldown, still reaching zero while nearby.
    qa.until(() => ship.respawn === 0)
    const waiting = !ship.o.visible
    qa.snapToSpawn(0, 58, 224)
    qa.until(() => ship.o.visible)
    const restored = !ship.weakBroken && ship.weakpoint.visible && ship.weakHp > 0 && ship.hp === ship.maxHp
    qa.wound(ship, ship.maxHp * 0.25, 'missile', true)
    return [broken, waiting, restored, ship.weakBroken]
  })
  assert.deepEqual(respawn, [true, true, true, true])
  console.log('PASS patrol waits for distance, respawns with a breakable reactor')

  const shield = await page.evaluate(() => {
    const tower = qa.relays.find(r => r.id === 'relay_canyon')
    qa.snapToSpawn(-8, 25, -135, 0.27, -0.04)
    qa.until(() => !qa.hitstop)
    qa.hitRelay(tower, tower.maxHp / 2)
    const orbs = qa.resonanceOrbs.filter(o => o.owner === tower)
    qa.frame()
    const before = orbs.map(o => o.o.position.clone())
    qa.frame()
    const animated = orbs.every((o, i) => o.beam.group.visible && o.o.position.distanceTo(before[i]) > 0)
    const locked = tower.locked
    for (const orb of orbs) qa.hitResonanceOrb(orb, orb.maxHp)
    return [locked, orbs.length, animated, tower.cleared, orbs.every(o => !o.o.parent && !o.beam.group.parent)]
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(shield, [true, 2, true, true, true])
  console.log('PASS canyon relay half-HP lock, moving beams, destruction and cleanup')
  const secondRun = await page.evaluate(() => {
    const [cleared, locked] = qa.relays
    qa.hitRelay(locked, locked.maxHp / 2)
    locked.hackProg = 0.6
    qa.state.relaysCleared = []
    qa.resetRelays()
    const fresh = qa.relays.every(r => !r.cleared && !r.locked && !r.lockdownDone && !r.hackProg && r.hp === r.maxHp)
    const empty = !qa.resonanceOrbs.some(o => o.ownerKind === 'relay')
    qa.hitRelay(cleared, cleared.maxHp / 2)
    return [fresh, empty, cleared.locked, qa.resonanceOrbs.filter(o => o.owner === cleared).length]
  })
  assert.deepEqual(secondRun, [true, true, true, 2])
  assert.deepEqual(errors, [])
  console.log('PASS second playthrough re-arms shields and removes old nodes and hacking progress')

  await page.keyboard.press('g')
  await click('[data-tab="settings"]')
  const legacy = await page.evaluate(() => ({
    alloy: 417, cores: 3, bossKills: 1, achievements: ['ach_campaign'], ringsCleared: [2],
    relaysCleared: qa.relays.filter(r => r.act !== 2).map(r => r.id),
    subBossesCleared: ['sub_canyon', 'sub_shipyard', 'sub_quarry', 'sub_skyline'],
    crystalsMined: [qa.crystals[0].id], cachesOpened: [qa.pickups[0].userData.id],
    relicsFound: [qa.relicVaults[0].id],
  }))
  page.once('dialog', dialog => dialog.accept(JSON.stringify(legacy)))
  await click('#hg-import-save')
  assert.deepEqual(await page.evaluate(() => [
    qa.loadProgress().alloy, qa.result[1], qa.relays.filter(r => r.cleared && r.hp === 0).length,
    qa.crystals[0].o.visible, qa.pickups[0].visible, qa.relicVaults[0].o.visible,
    qa.crossed.has(2), qa.resonanceOrbs.some(o => o.ownerKind === 'relay'), qa.state.operations,
  ]), [417, 3, 4, false, false, false, true, false, {}])
  assert.match(await page.locator('#ls-chapter').textContent(), /第 6 章/)
  await click('[data-tab="map"]')
  page.once('dialog', dialog => dialog.accept())
  await click('#hg-reset')
  assert.deepEqual(await page.evaluate(() => [
    qa.result[1], qa.crystals[0].o.visible, qa.pickups[0].visible, qa.relicVaults[0].o.visible,
    qa.crossed.size, qa.relays.some(r => r.cleared), qa.state.bossKills,
  ]), [1, true, true, true, 0, false, 0])
  assert.deepEqual(errors, [])
  console.log('PASS legacy import restores chapter 6 and collected objects, reset restores first campaign')
} finally {
  await browser.close()
}
