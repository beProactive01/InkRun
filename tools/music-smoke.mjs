// node tools/music-smoke.mjs [--wav <directory>] renders the actual game music
// through Chrome's offline audio graph. No speakers or user settings are used.
// --wav writes each score, its journey and rescue cues, the wreck and
// quarry fights, the two creatures' isolated gestures and the bridge signal.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { chromium } from 'playwright'

const out = process.argv[2] === '--wav' && process.argv[3]
const [bundle] = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, lib: { entry: 'audio.js', name: 'gameAudio', formats: ['iife'] } },
})

async function render({ id, clips }) {
  const snow = id === 'pass', forge = id === 'forge', sea = id === 'archive'
  const sr = 32000, seconds = sea ? 247 : forge ? 238 : 198, ctx = new OfflineAudioContext(2, seconds * sr, sr)
  window.AudioContext = class { constructor() { return ctx } }
  // Drive the independent score scheduler with audio time instead of wall time.
  const timers = new Set()
  window.setInterval = fn => { timers.add(fn); return fn }
  window.clearInterval = fn => timers.delete(fn)
  let decodes = 0
  const decode = ctx.decodeAudioData.bind(ctx)
  ctx.decodeAudioData = async bytes => { const value = await decode(bytes); decodes++; return value }
  const audio = gameAudio.createAudio()
  audio.setInstanceScore(id, 'intro')
  audio.init()
  for (let i = 0; i < 400 && decodes < 2; i++) await new Promise(r => setTimeout(r, 10))
  if (decodes !== 2) throw new Error('Expected embedded overworld and voice audio')
  const phases = {
    7: 'explore', 17: 'combat', 25: 'boss', 33: 'victory', 40: 'defeat', 46: 'explore', 47: 'pause', 49: 'combat',
    60: 'combat', 62: 'rescue', 100: 'pause', 102: 'rescue', 105: 'boss',
    122: 'journey', 186: 'pause', 188: 'journey', 190: 'combat', 192: 'journey', 194: 'rescue',
  }
  const actions = {
    50: () => audio.toggleMute(), 51: () => audio.toggleMute(),
    52: () => audio.toggleBgm(), 53: () => audio.toggleBgm(),
    54: () => audio.setVolumes({ bgm: 0 }), 55: () => audio.setVolumes({ bgm: 1 }),
    56: () => { audio.setInstanceScore(null); audio.setVolumes({bgm: 0}) },
    56.25: () => audio.hatchSignal(), 58: () => audio.setVolumes({bgm: 1}),
    106: () => audio.setInstanceScore(null), 196: () => audio.setInstanceScore(null),
  }
  const steps = []
  if (sea) {
    // Direct start before the journey has built its glass resonator. Later,
    // play a full loop, return to the route, then isolate the arm and ink.
    Object.assign(phases, {
      59:'wreck', 199:'wreck', 230:'journey', 232:'pause', 233.5:'wreck', 239:'journey',
      240:'wreck', 240.25:'pause', 241.25:'wreck', 242.75:'defeat', 243.25:'journey', 243.5:'wreck',
    })
    Object.assign(actions, {
      198: () => audio.setVolumes({bgm:0}),
      199: () => audio.setVolumes({bgm:1}),
      233: () => audio.setVolumes({bgm:0}),
      234: () => { for (let i=0; i<8; i++) audio.squid('windup') },
      235: () => audio.squid('lash'),
      235.25: () => audio.squid('snag'),
      236.25: () => audio.squid('ink'),
      237.5: () => audio.squid('windup'),
      238: () => audio.squid('lash'),
      238.75: () => audio.squid('fall'),
      240: () => audio.squid('windup'),
      240.5: () => audio.squid('lash'),
      241.25: () => audio.squid('windup'),
      241.5: () => audio.toggleMute(),
      241.75: () => audio.squid('ink'),
      242: () => audio.toggleMute(),
      242.5: () => audio.squid('ink'),
      243: () => audio.squid('lash'),
      243.5: () => audio.squid('windup'),
      243.75: () => audio.setInstanceScore(null),
      244: () => audio.squid('fall'),
      244.5: () => audio.squid('windup',true),
      245: () => audio.squid('stop',true),
      245.5: () => audio.setVolumes({sfx:0}),
      246: () => audio.squid('ink',true),
    })
  }
  if (forge) {
    // Play past the loop point, switch back to the journey and isolate the
    // effects. A broken tail should cut its warning short. The landing can
    // carry into the next scene, but nothing should survive a pause or exit.
    Object.assign(phases, {
      59:'quarry', // Direct start, before the forge journey has built its steel plate.
      199:'quarry', 221:'journey', 224:'quarry', 231.25:'journey',
      232.5:'quarry', 232.75:'pause', 233.5:'quarry',
    })
    Object.assign(actions, {
      198: () => audio.setVolumes({bgm:0}),
      199: () => audio.setVolumes({bgm:1}),
      223: () => audio.setVolumes({bgm:0}),
      224: () => { for (let i=0; i<12; i++) audio.scorpion('step') },
      224.25: () => audio.scorpion('step'),
      224.5: () => audio.scorpion('windup'),
      226.25: () => audio.scorpion('shoot'),
      226.5: () => audio.scorpion('shoot'),
      226.75: () => audio.scorpion('shoot'),
      227.5: () => audio.scorpion('raise'),
      228.75: () => audio.scorpion('claw'),
      229.5: () => audio.scorpion('windup'),
      230: () => audio.scorpion('crack'),
      231: () => audio.scorpion('fall'),
      232.5: () => audio.scorpion('windup'),
      233: () => audio.scorpion('shoot'),
      233.5: () => audio.scorpion('raise'),
      233.75: () => audio.toggleMute(),
      234: () => audio.scorpion('shoot'),
      234.25: () => audio.toggleMute(),
      234.75: () => audio.scorpion('windup'),
      235: () => audio.setInstanceScore(null),
      235.25: () => audio.scorpion('fall'),
      235.75: () => audio.scorpion('windup',true),
      236: () => audio.scorpion('stop',true),
      236.5: () => audio.setVolumes({sfx:0}),
      237: () => audio.scorpion('claw',true),
    })
  }
  if (snow) {
    // Let all three bars of the opening play. Then test direct transfers
    // between maps, pausing and separating the signal from the music fader.
    delete phases[7]
    steps.push(ctx.suspend(7.2).then(() => {
      audio.setInstanceScore(id, 'explore')
      return ctx.resume()
    }))
    Object.assign(actions, {
      108: () => audio.setInstanceScore('archive', 'combat'),
      109: () => audio.setInstanceScore('forge', 'combat'),
      110: () => audio.setInstanceScore(id, 'rescue'),
      110.75: () => audio.bridgeSignal(),
      111: () => audio.setInstanceScore(id, 'pause'),
      113: () => { audio.setInstanceScore(id, 'combat'); audio.setVolumes({ bgm: 0 }) },
      113.25: () => audio.bridgeSignal('whistle'),
      114: () => audio.bridgeSignal(0),
      114.5: () => audio.bridgeSignal(1),
      115: () => { audio.bridgeSignal(); audio.setInstanceScore(id, 'rescue') },
      116.5: () => audio.setVolumes({ sfx: 0 }),
      117: () => audio.bridgeSignal(),
      118: () => audio.setVolumes({ sfx: 1 }),
      118.5: () => audio.bridgeSignal(),
      119: () => audio.setInstanceScore(null),
      119.25: () => audio.bridgeSignal(),
      120: () => audio.setVolumes({ bgm: 1 }),
    })
  }
  for (let t = 0.25; t < seconds; t += 0.25) {
    steps.push(ctx.suspend(t).then(() => {
      if (phases[t]) audio.setInstanceScore(id, phases[t])
      if (actions[t]) actions[t]()
      for (const fn of timers) fn()
      if (timers.size > 1) throw new Error('Overlapping music schedulers')
      if (t >= 122 && t < 196 && timers.size !== Number(t < 186 || t >= 188)) throw new Error('Journey scheduler at ' + t)
      if (snow && t >= 108 && t < 111 && timers.size !== 1) throw new Error('Map switch lost the score')
      if (snow && t >= 111 && t < 113 && timers.size) throw new Error('Paused score kept scheduling bars')
      if (forge && t >= 199 && timers.size !== Number(t<232.75 || t>=233.5 && t<235)) throw new Error('Quarry scheduler at ' + t)
      if (sea && t >= 199 && timers.size !== Number(t<232 || t>=233.5 && t<240.25 || t>=241.25 && t<243.75))
        throw new Error('Wreck scheduler at ' + t)
      return ctx.resume()
    }))
  }
  const [buffer] = await Promise.all([ctx.startRendering(), ...steps])
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  function db(from, to) {
    let sum = 0
    const start = Math.round(from * sr), end = Math.round(to * sr)
    for (let i = start; i < end; i++) sum += left[i] ** 2 + right[i] ** 2
    return Math.round(10 * Math.log10(1e-12 + sum / ((end - start) * 2)))
  }
  // Listen for all four PA notes when the call returns in bar five. Test
  // actual PCM, so a silent instrument or a wrong starting bar fails too.
  function toneDb(at, pitch) {
    const step = 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12) / sr
    const count = Math.round(0.16 * sr), first = Math.round(at * sr)
    let x = 0, y = 0
    for (let i = 0; i < count; i++) {
      const value = left[first + i] + right[first + i]
      x += value * Math.cos(i * step)
      y += value * Math.sin(i * step)
    }
    return Math.round(20 * Math.log10(Math.hypot(x, y) / count))
  }
  const [pitches, beats, first, step] = {
    archive: [[69, 74, 77, 76], [0, 2, 4, 7], 9.6, 2.34 / 12],
    forge: [[71, 76, 79, 78], [0, 3, 6, 10], 7.52, 1.82 / 16],
    pass: [[66, 71, 74, 73], [0, 2, 4, 8], 9.6, 2.26 / 12],
  }[id]
  const call = pitches.map((pitch, i) => toneDb(62.17 + first + beats[i] * step, pitch))
  const signal = snow ? [113.32, 113.75, 114.03, 114.53, 115.03, 115.27, 115.63, 115.82].map(t => db(t, t + .06)) : []
  const silences = snow ? [db(112.75, 113), db(115.18, 115.23), db(115.44, 115.55), db(117.1, 118), db(119.5, 120)] : []
  if (forge) silences.push(db(230.61,230.95),db(232.85,233.49),db(234.18,234.7),db(235.12,235.74),db(236.1,238))
  if (sea) silences.push(db(233.33,233.49),db(238.42,238.72),db(240.33,241.22),db(241.78,242.49),
    db(242.84,243.45),db(243.83,244.46),db(245.09,247))
  let peak = 0
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
  for (const [name, [from, to]] of Object.entries(clips)) {
    const pcm = new Int16Array((to - from) * sr * 2)
    for (let i = 0; i < pcm.length / 2; i++) {
      pcm[2 * i] = Math.round(left[from * sr + i] * 32767)
      pcm[2 * i + 1] = Math.round(right[from * sr + i] * 32767)
    }
    const bytes = new Uint8Array(pcm.buffer)
    for (let i = 0; i < bytes.length; i += 32768) await append(name, btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))))
  }
  return {
    peak, sr, timers: timers.size, call, signal,
    wreck: sea ? Array.from({length:16}, (_,i) => db(199+i*2,201+i*2)) : [],
    hull: sea ? [[0,74],[2,75],[5,69],[8,65],[12,62]].map(([at,n]) => toneDb(199.09+at*1.98/12,n)) : [],
    squid: sea ? [234.24,234.79,235.04,235.25,236.38,237.74,238.04,239.04,241.29,242.58,243.54,244.77].map(t => db(t,t+.1)) : [],
    quarry: forge ? Array.from({length:12}, (_,i) => db(199+i*2,201+i*2)) : [],
    steel: forge ? [[0,64],[3,65],[5,59],[10,64],[16,67]].map(([at,n]) => toneDb(199.05+at*1.84/16,n)) : [],
    shell: forge ? [224,224.25,224.99,225.77,226.25,226.5,226.75,227.5,228.34,228.75,230,231.21,231.52,235.87].map(t => db(t,t+.1)) : [],
    journey: Array.from({length: 32}, (_, i) => db(122 + i * 2, 124 + i * 2)),
    theme: ({
      archive: [[0,69],[.66,76],[1.32,74]],
      forge: [[0,52],[.68125,59],[1.3625,53]],
      pass: [[0,66],[.393,66],[.787,71]],
    })[id].map(([beat,note]) => toneDb(122.12 + beat, note)),
    lights: snow ? [toneDb(.09, 66), toneDb(.46, 66), toneDb(.94, 71), toneDb(39.6, 74)] : [],
    rescue: Array.from({length: 19}, (_, i) => db(62 + i * 2, 64 + i * 2)),
    knocks: [db(56.53,56.59),db(56.77,56.83),db(57.16,57.22),db(57.28,57.36)],
    gaps: [db(56.69,56.74),db(56.98,57.09)],
    playing: [db(0, 7), db(7, 17), db(17, 25), db(25, 33), db(33, 40), db(40, 46), db(49, 50), db(55, 56), db(58, 60), db(102.5, 105), db(105.25, 106), db(107, 108), db(188.4, 190), db(190.4, 192), db(192.4, 194), db(194.4, 196), db(197, 198)],
    quiet: [db(48.75, 49), db(50.75, 51), db(52.75, 53), db(54.75, 55), db(101.75, 102), db(187.75, 188), ...silences],
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const id of ['archive', 'forge', 'pass']) {
    const page = await browser.newPage()
    const clips = { [id]: [0, 40], [id + '-journey']: [122, 186], [id + '-rescue']: [62, 100] }
    if (id === 'pass') clips['pass-signal'] = [114, 116.5]
    if (id === 'archive') {
      clips['archive-wreck'] = [199,232]
      clips['archive-squid'] = [234,240]
    }
    if (id === 'forge') {
      clips['forge-quarry'] = [199,223]
      clips['forge-scorpion'] = [224,232.5]
    }
    const chunks = Object.fromEntries(Object.keys(clips).map(name => [name, []]))
    if (out) await page.exposeFunction('append', (name, data) => chunks[name].push(Buffer.from(data, 'base64')))
    await page.addScriptTag({ content: bundle.output[0].code })
    const result = await page.evaluate(render, { id, clips: out ? clips : {} })
    await page.close()
    console.log(id, result)
    assert.equal(result.timers, 0)
    assert.ok(result.knocks.every(x=>x>-53) && result.gaps.every(x=>x< -58), 'hatch signal must be short, short, long')
    assert.ok(result.peak < 1 && result.peak > 0.05)
    assert.ok(result.call.every(x => x > -44), 'missing rescue melody')
    assert.ok(result.lights.every(x => x > -44), 'missing piano signal or final resolution')
    assert.ok(result.signal.every(x => x > -44), 'missing bridge or gate sound')
    assert.ok(result.journey.every(x => x > -46), 'journey cue dropped out')
    assert.ok(result.theme.every(x => x > -48), 'missing journey melody')
    assert.ok(result.hull.every(x => x > -48), 'missing wreck melody')
    assert.ok(result.wreck.every(x => x > -46), 'wreck or return to journey dropped out')
    assert.ok(result.squid.every(x => x > -48 && x < -12), 'missing or overloaded squid sound')
    if (id === 'archive') {
      const [start,late,,,,repeat] = result.squid
      assert.ok(Math.abs(start-repeat) <= 2, 'repeated windup events stacked')
      assert.ok(late-start >= 5, 'arm warning must grow louder before release')
    }
    assert.ok(result.steel.every(x => x > -48), 'missing quarry melody')
    assert.ok(result.quarry.every(x => x > -46), 'quarry or return to journey dropped out')
    assert.ok(result.shell.every(x => x > -48 && x < -12), 'missing or overloaded scorpion sound')
    if (id === 'forge') {
      const [burst,step,start,late] = result.shell
      assert.ok(Math.abs(burst-step) <= 3, 'simultaneous feet stacked their impacts')
      assert.ok(late-start >= 5, 'tail warning must grow louder before release')
    }
    assert.ok(result.rescue.every(x => x > -46), 'rescue cue dropped out')
    assert.ok(result.playing.every(x => x > -46), 'missing score or overworld track')
    assert.ok(result.quiet.every(x => x < -60), 'pause, mute or BGM control leaked sound')
    if (out) for (const [name, [from, to]] of Object.entries(clips)) {
      const data = Buffer.concat(chunks[name])
      assert.equal(data.length, result.sr * 4 * (to - from))
      const header = Buffer.alloc(44)
      header.write('RIFF'); header.writeUInt32LE(36 + data.length, 4)
      header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16)
      header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22)
      header.writeUInt32LE(result.sr, 24); header.writeUInt32LE(result.sr * 4, 28)
      header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34)
      header.write('data', 36); header.writeUInt32LE(data.length, 40)
      mkdirSync(out, { recursive: true })
      writeFileSync(join(out, 'inkrun-' + name + '.wav'), Buffer.concat([header, data]))
    }
  }
} finally { await browser.close() }
