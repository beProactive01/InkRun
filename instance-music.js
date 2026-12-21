// Original instance scores. Pitch is MIDI, time is in subdivisions of a bar.
// Archive uses two compound beats (6/8), Forge four straight beats (4/4),
// and the mountain pass is in three (3/4).
const { PI, sin, exp, min, max } = Math
const hz = note => 440 * 2 ** ((note - 69) / 12)

// Only synthesize the resonator needed by the current expedition. Two nearly
// identical modes make the rim of the glass beat as the higher partials fade.
function resonator(ctx, glass) {
  const sr = 24000
  const buffer = ctx.createBuffer(1, sr * (glass ? 3.6 : 1.25), sr)
  const pcm = buffer.getChannelData(0)
  const attack = glass ? 0.043 : 0.002
  const partials = glass ? [
    [1, .53, 1.62], [1.003, .23, 1.8], [2.32, .094, 3.8], [3.97, .052, 5.3], [6.12, .028, 9],
  ] : [
    [1, .59, 4.8], [2.015, .19, 6.9], [2.72, .17, 12], [4.19, .12, 15], [7.27, .09, 21],
  ]
  for (const [ratio, amp, decay] of partials) {
    const w = 2 * PI * hz(glass ? 74 : 52) * ratio / sr, fall = exp(-decay / sr)
    for (let i = 0, a = amp; i < pcm.length; i++, a *= fall) {
      pcm[i] += a * sin(w * i) * min(1, i / (sr * attack), (pcm.length - i) / 1800)
    }
  }
  return buffer
}

// A small, deterministic kit shared across the scores. Resonances have their own
// decay times: the impact loses its high partials long before the bell stops.
function instruments(ctx) {
  let seed = 937
  const noise = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2147483648) - 1
  const sr = 24000
  function sample(seconds, synth) {
    const buf = ctx.createBuffer(1, Math.ceil(sr * seconds), sr)
    const data = buf.getChannelData(0)
    let lp = 0, slow = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / sr, white = noise()
      lp += 0.47 * (white - lp)
      slow += 0.09 * (lp - slow)
      data[i] = synth(t, lp - slow, white - lp) * min(1, t * 800, (seconds - t) * 40)
    }
    return buf
  }
  const bell = sample(3.6, (t, air) => air * 0.23 * exp(-92 * t))
  const metal = bell.getChannelData(0)
  for (const [ratio, amp, decay] of [
    [0.501, 0.16, 1.7], [1, 0.48, 1.5], [1.003, 0.14, 1.7], [2.01, 0.21, 2.8],
    [2.73, 0.10, 4.1], [3.95, 0.075, 5.1], [5.42, 0.05, 9.0], [7.18, 0.04, 13],
  ]) {
    const w = 2 * PI * hz(69) * ratio / sr
    const fall = exp(-decay / sr)
    for (let i = 0, a = amp; i < metal.length; i++, a *= fall) {
      metal[i] += a * sin(i * w) * min(1, i / 90, (metal.length - i) / 2000)
    }
  }
  // The station bell has a short metal clang above a much slower bronze hum.
  const toll = sample(4.2, (t, air, edge) => {
    const p = 2 * PI * hz(50) * t
    return (sin(p) * 0.46 + sin(p * 1.007) * 0.18 + sin(p * 0.5) * 0.14) * exp(-1.1 * t)
      + (sin(p * 2.014) * 0.19 + sin(p * 2.37) * 0.16 + sin(p * 3.027) * 0.14) * exp(-1.78 * t)
      + (sin(p * 5.1) * 0.12 + sin(p * 6.41) * 0.08 + sin(p * 9.32) * 0.074) * exp(-3.2 * t)
      + (air * 0.66 + edge * 0.17) * exp(-56 * t)
  })
  const drum = sample(1.18, (t, air) => {
    const p = 2 * PI * (58 * t + 2.8 * (1 - exp(-32 * t)))
    return Math.tanh(1.45 * sin(p) * exp(-5.7 * t) + 0.48 * sin(1.58 * p) * exp(-9 * t)
      + 0.24 * sin(2.16 * p) * exp(-12 * t) + air * 1.4 * exp(-34 * t))
  })
  const hammer = sample(0.72, (t, air, edge) =>
    0.55 * sin(2 * PI * (167 * t + 0.9 * (1 - exp(-54 * t)))) * exp(-16 * t)
    + (1.5 * air + 0.25 * edge) * exp(-11 * t)
    + (0.19 * sin(7280 * t) + 0.1 * sin(13653 * t)) * exp(-8 * t))
  const air = sample(1.55, (t, air, edge) => (0.42 * air + edge * 0.6) * exp(-3.8 * t))
  // Asymmetric early reflections and a diffuse, damped stereo tail.
  const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.65), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = room.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate
      lp += 0.35 * (noise() - lp)
      data[i] = lp * min(1, max(0, (t - 0.02) * 40)) * exp(-2.3 * t)
    }
    for (const time of [0.047, 0.092, 0.176]) data[Math.round(ctx.sampleRate * (time + ch * 0.011))] += 1.5
  }
  // The platform PA chime bends up a few cents as the speaker comes on.
  const station = sample(1.45, (t, air) => {
    const p = 2 * PI * (440 * t - 0.12 * (1 - exp(-32 * t)))
    return (0.67 * sin(p) + 0.14 * sin(2.004 * p)) * exp(-3.3 * t) * min(1, t * 65)
      + (0.11 * sin(3.06 * p) + 0.16 * air) * exp(-16 * t)
  })
  // A swell rolls in slowly and breaks into foam. Offset two copies across
  // the stereo field, leaving the centre clear for the radio.
  let wash = 0
  const tide = sample(3.2, (t, air, edge) => {
    wash += 0.035 * (air - wash)
    const crest = sin(PI * t / 3.2) ** 2
    return crest * (3.2 * wash + 0.18 * air + edge * 0.06 * crest)
  })
  const rail = sample(0.28, (t, air, edge) =>
    (0.54 * sin(2 * PI * 215 * t) + 1.3 * air) * exp(-40 * t)
    + (0.19 * sin(2 * PI * 987 * t) + 0.11 * sin(2 * PI * 1620 * t)) * exp(-19 * t)
    + edge * 0.5 * exp(-105 * t))
  const wave = partials => ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials))
  return {
    bell, toll, station, tide, rail, drum, hammer, air, room,
    passSamples: () => passSamples(sr, sample),
    flute: wave([1, 0.17, 0.24, 0.028, 0.04, 0.015]),
    strings: wave([1, 0.58, 0.38, 0.36, 0.25, 0.18, 0.14, 0.15, 0.11, 0.12, 0.08, 0.05, 0.04]),
    horn: wave([0.68, 1, 0.62, 0.50, 0.52, 0.32, 0.19, 0.21, 0.11, 0.08, 0.07, 0.05]),
    pulse: wave([1, 0.37, 0.62, 0.42, 0.17, 0.30, 0.25, 0.08, 0.18, 0.12, 0.11, 0.09]),
    bass: wave([1, 0.36, 0.16, 0.06]),
  }
}

// Only build the piano when the pilot flies to the pass. Each register has a
// different amount of string stiffness, hammer noise and sympathetic beating.
function passSamples(sr, sample) {
  function key(root) {
    const buffer = sample(3.3, (t, air) => 0.29 * air * exp(-93 * t))
    const data = buffer.getChannelData(0)
    const stiffness = root === 48 ? 0.00017 : root === 60 ? 0.00027 : 0.00051
    const overtones = [0.52, 0.255, 0.112, 0.073, 0.053, 0.024, 0.019, 0.008]
    for (const [i, gain] of overtones.entries()) {
      const n = i + 1
      const f = hz(root) * n * Math.sqrt(1 + stiffness * (n * n - 1))
      const decay = exp(-(1.4 + (root - 60) * 0.022 + i * 0.38 + i * i * 0.18) / sr)
      for (const detune of [1, 1.0018]) {
        // Recurrence for a damped sinusoid. No oscillators per partial at runtime.
        const w = 2 * PI * f * detune / sr
        const c = 2 * Math.cos(w) * decay, d = decay * decay
        let y0 = 0, y1 = sin(w) * gain * (detune === 1 ? 0.68 : 0.32)
        for (let j = 0; j < data.length; j++) {
          data[j] += y1 * min(1, j / 102, (data.length - j) / 3600)
          const y2 = c * y1 - d * y0
          y0 = y1
          y1 = y2
        }
      }
    }
    return buffer
  }
  let gust = 0
  const wind = sample(5.1, (t, air) => {
    gust += 0.052 * (air - gust)
    const crest = sin(PI * t / 5.1) ** 2
    return crest * (gust * (2.4 + sin(t * 3.5)) + 0.066 * air
      + 0.038 * sin(2 * PI * hz(66) * t + 3 * sin(2.2 * t)))
  })
  return { piano48: key(48), piano60: key(60), piano72: key(72), wind }
}

// Notes are scheduled on the audio clock. Each cue owns a bus so a change of
// scene fades sustained voices and any already queued percussion together.
function player(ctx, kit, cue) {
  const { bus, sources, next: start } = cue
  const unit = cue.duration / cue.score.units
  function play(source, time, end) {
    sources.set(source, end)
    source.onended = () => sources.delete(source)
    source.start(time)
    source.stop(end)
  }
  function pan(value) {
    const p = ctx.createStereoPanner()
    p.pan.value = value
    p.connect(bus)
    return p
  }
  function hit(type, at, level, rate = 1, side = 0, hold = Infinity) {
    const s = ctx.createBufferSource(), amp = ctx.createGain()
    s.buffer = kit[type]
    s.playbackRate.value = rate
    amp.gain.value = level
    s.connect(amp).connect(pan(side))
    const time = start + at * unit
    const end = time + s.buffer.duration / rate
    const release = time + hold * unit
    if (release < end) {
      amp.gain.setValueAtTime(level, release)
      amp.gain.exponentialRampToValueAtTime(0.0001, release + 0.54)
    }
    play(s, time, min(end, release + 0.54))
  }
  function bell(at, pitch, level, side = 0) {
    hit('bell', at, level, hz(pitch) / 440, side)
  }
  function note(type, at, pitch, length, level, side = 0) {
    const time = start + unit * at, dur = unit * length
    const bowed = type === 'strings', brass = type === 'horn', pulse = type === 'pulse'
    const flute = type === 'flute'
    const attack = min(dur * 0.4, bowed ? 0.44 : brass ? 0.078 : flute ? 0.11 : 0.009)
    const release = bowed ? 0.82 : brass || flute ? 0.28 : 0.10
    const end = time + dur + release
    const amp = ctx.createGain(), lp = ctx.createBiquadFilter()
    amp.gain.setValueAtTime(0, time)
    amp.gain.linearRampToValueAtTime(level, time + attack)
    amp.gain.linearRampToValueAtTime(level * (pulse ? 0.27 : 0.77), time + dur)
    amp.gain.exponentialRampToValueAtTime(0.0001, end)
    lp.type = 'lowpass'
    lp.Q.value = pulse ? 2.1 : 0.32
    const top = min(4600, hz(pitch) * (bowed ? 5 : brass ? 10 : pulse ? 12 : 4))
    lp.frequency.setValueAtTime(top * (brass ? 0.23 : bowed ? 0.58 : 1), time)
    lp.frequency.linearRampToValueAtTime(top, time + attack)
    lp.frequency.exponentialRampToValueAtTime(top * (pulse ? 0.22 : 0.6), time + dur)
    lp.connect(amp).connect(pan(side))
    for (const detune of bowed ? [-8, 1, 7] : brass ? [-5, 5] : [0]) {
      const osc = ctx.createOscillator()
      osc.setPeriodicWave(kit[type])
      osc.frequency.value = hz(pitch)
      osc.detune.setValueAtTime(detune - (brass ? 24 : bowed ? 7 : flute ? 14 : 0), time)
      osc.detune.linearRampToValueAtTime(detune, time + attack)
      if (bowed || brass || flute) {
        const step = 0.109 + detune * 0.001
        for (let i = 1; time + attack + i * step < end; i++) {
          osc.detune.linearRampToValueAtTime(detune + (i % 2 ? 4 : -4), time + attack + i * step)
        }
      }
      osc.connect(lp)
      play(osc, time, end)
    }
  }
  return { hit, bell, note }
}

// Xiaoyu's four-note call rises a fourth, reaches for the minor third,
// then steps back. The boat answers the platform chime a tone higher.
const rescueCall = [0, 5, 8, 7]
const callFrom = pitch => rescueCall.map(offset => pitch + offset)

// The rescue train. The public address chime and the submerged bell call
// to each other from opposite platforms over the double click of the rails.
const trainBars = [
  [38, 53, 57, callFrom(69)], [34, 53, 62, [74, 69, 65]],
  [31, 50, 58, [67, 69, 70, 74]], [33, 52, 61, [76, 73, 69]],
  [38, 53, 57, callFrom(69)], [40, 55, 60, [79, 76, 72]],
  [29, 53, 60, [69, 72, 77, 81]], [33, 52, 61, [79, 76, 73]],
  [31, 53, 58, callFrom(74)], [41, 57, 62, [77, 74, 69]],
  [34, 53, 62, [70, 74, 77, 81]], [36, 55, 64, [79, 76, 72]],
  [34, 53, 62, callFrom(69)], [36, 52, 55, [72, 76, 79]],
  [33, 53, 62, [77, 76, 74, 69]], [33, 55, 61, [64, 67, 73]],
]
function train({ note, hit, bell }, phase, bar) {
  const i = bar % trainBars.length
  const [root, a, b, melody] = trainBars[i]
  const call = i % 4 === 0
  note('bass', 0, root, 11.8, 0.20)
  note('strings', 0, a, 11.5, 0.068, -0.48)
  note('strings', 0.14, b, 11.4, 0.065, 0.49)
  if (call) {
    hit('toll', 0, 0.34, hz(root + 12) / hz(50), -0.23)
    hit('tide', 0, 0.24, 1, -0.7)
    hit('tide', 1.4, 0.19, 0.88, 0.69)
  }
  const line = call ? [0, 2, 4, 7] : melody.length === 4 ? [0, 3, 6, 8] : [0, 5, 8]
  melody.forEach((pitch, j) => {
    const at = line[j]
    if (call) hit('station', at, 0.37, hz(pitch) / 440, -0.28)
    else bell(at, pitch, j ? 0.22 : 0.30, 0.29)
    if (!call || i >= 8) note('strings', at, pitch - 12, (line[j + 1] ?? 12) - at, 0.053, -0.14)
  })
  for (const s of [0, 6]) {
    hit('drum', s, s ? 0.18 : 0.31, 1.06)
    hit('rail', s + 3, 0.18, 1.08, -0.48)
    hit('rail', s + 4, 0.14, 0.9, 0.45)
    note('pulse', s, root + 12, 1.4, 0.17, -0.22)
    note('pulse', s + 2, a, 1.3, 0.118, 0.25)
    note('pulse', s + 4, b, 1.4, 0.12, 0.16)
    if (i >= 8) note('pulse', s + 5, a + 12, 0.7, 0.087, -0.39)
  }
}

// «潮下挽歌» — D minor. The bell's falling fourth returns in the second
// phrase over a raised sixth. The bass moves independently of the strings.
const archiveBars = [
  [38, 53, 57, 64, [[0, 74], [3, 69], [5, 72], [8, 77]]],
  [34, 53, 57, 62, [[0, 76], [2, 74], [6, 69]]],
  [29, 53, 60, 64, [[0, 72], [4, 69], [6, 67], [9, 69]]],
  [36, 52, 55, 62, [[0, 62], [6, 64], [10, 67]]],
  [38, 53, 57, 64, [[0, 74], [3, 69], [5, 72], [8, 81]]],
  [31, 53, 59, 62, [[0, 79], [2, 77], [6, 74], [10, 71]]],
  [34, 53, 57, 62, [[0, 72], [4, 69], [7, 65]]],
  [33, 52, 55, 61, [[0, 64], [3, 67], [8, 73]]],
  [34, 53, 57, 62, [[0, 77], [2, 81], [6, 79], [8, 77]]],
  [36, 52, 55, 60, [[0, 76], [6, 72], [9, 67]]],
  [33, 52, 57, 60, [[0, 69], [3, 72], [6, 76], [8, 79]]],
  [38, 53, 57, 62, [[0, 77], [4, 76], [6, 74]]],
  [31, 50, 55, 58, [[0, 70], [5, 69], [8, 67]]],
  [34, 53, 57, 62, [[0, 65], [6, 69], [9, 72]]],
  [33, 52, 57, 62, [[0, 74], [3, 69], [7, 64]]],
  [33, 52, 55, 61, [[0, 61], [6, 64], [10, 69]]],
]
const archiveEnd = [
  [34, 53, 57, 62, [[0, 74], [3, 69], [5, 72], [8, 77]]],
  [38, 54, 57, 64, [[0, 78], [2, 81], [6, 86]]],
]
function archive({ note, hit, bell }, phase, bar) {
  const boss = phase === 'boss', fight = boss || phase === 'combat'
  const ending = phase === 'victory', lost = phase === 'defeat'
  const i = bar % 16
  const [root, a, b, c, melody] = ending ? archiveEnd[bar] : archiveBars[lost ? [12, 0][bar] : i]
  const low = lost ? 0.73 : 1
  note('bass', 0, root, 11.9, 0.19 * low)
  for (const [j, pitch] of [a, b, c].entries()) note('strings', j * 0.09, pitch, 11.7, 0.064 * low, (j - 1) * 0.53)
  if (bar % 4 === 0 || ending) {
    hit('toll', 0, phase === 'intro' ? 0.46 : 0.31, hz(root + 12) / hz(50), -0.24)
    hit('air', 0, 0.13, 0.58)
  }
  if (lost) {
    bell(0, bar ? 62 : 65, 0.34)
    if (!bar) bell(6, 64, 0.25)
    return
  }
  for (const [at, pitch] of melody) {
    bell(at, pitch, at === 0 ? 0.36 : 0.26, at % 3 ? 0.26 : -0.12)
    if (at === 0 && (boss || i >= 8 || ending)) note('strings', 0, pitch - 12, 6, 0.057, 0.14)
  }
  if (ending) {
    if (bar === 1) note('strings', 2, 69, 9, 0.065, 0.32)
    return
  }
  if (phase !== 'intro') {
    // The harp pattern doubles in density as the fight starts.
    const arpeggio = [root + 12, a, b, c, b, a, root + 19, a, b, c, b, a]
    for (let s = 0; s < 12; s += fight ? 1 : 2) {
      note('pulse', s + (s % 2) * 0.034, arpeggio[s], 0.8, (s % 3 ? 0.095 : 0.15), s % 4 ? 0.32 : -0.35)
    }
  }
  if (!fight) return
  for (const s of boss ? [0, 3, 5, 6, 8, 10] : [0, 5, 6, 10]) {
    hit('drum', s, s % 6 ? 0.20 : 0.46, s % 6 ? 1.7 : 1.13, s % 6 ? -0.25 : 0)
  }
  if (boss || i % 4 === 3) {
    note('horn', 0, root + 12, 3.8, 0.12, -0.27)
    note('horn', 6, root + 19, 2.6, 0.08, 0.3)
    hit('hammer', 6, 0.21, 0.77)
  }
}

// Lifeboat escort. Low brass first carries the call over an E pedal.
// The motor picks up sixteenths and the upper horns join on the outer turn.
const escortBars = [
  [28, 47, 52, callFrom(59)], [28, 43, 47, [64, 59, 55]],
  [29, 45, 48, [57, 60, 65, 64]], [31, 47, 50, [62, 59]],
  [36, 43, 52, callFrom(59)], [35, 43, 50, [67, 62, 59]],
  [33, 48, 52, [60, 64, 69, 67]], [35, 42, 51, [66, 63, 59]],
  [33, 48, 52, callFrom(64)], [31, 47, 50, [71, 67, 62]],
  [29, 45, 48, [65, 69, 72, 71]], [28, 47, 52, [67, 65, 64]],
  [28, 43, 52, callFrom(59)], [38, 45, 50, [69, 66, 62]],
  [36, 43, 52, [67, 64, 60, 64]], [35, 42, 51, [66, 71]],
  [28, 47, 52, callFrom(59)], [29, 45, 48, [69, 65, 60]],
  [33, 48, 52, [64, 69, 72, 76]], [35, 42, 51, [75, 71, 66]],
]
function escort({ note, hit, bell }, phase, bar) {
  const i = bar % escortBars.length
  const [root, a, b, melody] = escortBars[i]
  const call = i % 4 === 0
  note('bass', 0, root, 15.7, 0.22)
  note('strings', 0, b, 15.3, 0.057, 0.45)
  const line = melody.length === 4 ? [0, 3, 6, 10] : melody.length === 3 ? [0, 6, 11] : [0, 8]
  melody.forEach((pitch, j) => {
    const at = line[j], length = (line[j + 1] ?? 16) - at
    note('horn', at, pitch, length * 0.81, 0.122, -0.25)
    if (call) {
      // The distant station PA is still audible through the engines.
      hit('station', at, 0.19, hz(pitch + 12) / 440, 0.28)
      if (i >= 8) bell(at, pitch + 12, 0.16, 0.32)
    } else if (i >= 8) note('horn', at + 0.09, pitch - 12, length * 0.88, 0.127, 0.22)
  })
  for (const [j, pitch] of [root + 12, a, b, root + 12, a, b, root + 12, a].entries()) {
    const s = j * 2
    note('pulse', s, pitch, 1.4, j % 3 ? 0.162 : 0.248, -0.22)
    if (i >= 12 || (i >= 4 && s >= 8)) note('pulse', s + 1, pitch + 12, 0.75, 0.105, 0.46)
    if (j % 2) hit('air', s, 0.095, 3.7 + j * 0.1, 0.38)
  }
  for (const s of i < 8 ? [0, 6, 11] : [0, 3, 6, 8, 11, 14]) {
    hit('drum', s, s % 8 ? 0.30 : 0.56, s % 8 ? 1.49 : 0.92, s % 8 ? -0.21 : 0)
  }
  for (const s of [4, 12]) hit('hammer', s, 0.27, 0.94, 0.18)
  if (i % 4 === 3) {
    for (const s of [13, 14, 15]) hit('drum', s, 0.16 + (s - 13) * 0.078, 1.93 - (s - 13) * 0.27, 0.29)
  }
}

// «铁心点火» — E Phrygian. Bass and mechanical impacts mark a 3+3+2
// grouping against the sustained horn line. The last four bars turn it around.
const forgeBars = [
  [28, 47, 52, [64, 65, 64, 59]], [28, 43, 47, [55, 59, 64]],
  [29, 45, 48, [65, 69, 67, 65]], [31, 47, 50, [62, 59]],
  [28, 47, 52, [64, 65, 64, 71]], [28, 43, 47, [67, 64, 59]],
  [36, 43, 52, [60, 64, 67, 72]], [35, 42, 51, [71, 66, 63]],
  [33, 48, 52, [69, 67, 64]], [36, 43, 52, [67, 64, 60]],
  [38, 45, 53, [62, 65, 69, 74]], [29, 48, 53, [72, 69]],
  [28, 43, 52, [71, 67, 64]], [31, 47, 50, [67, 62, 59]],
  [29, 45, 48, [65, 64, 60]], [35, 42, 51, [59, 63, 66]],
  [28, 47, 52, [64, 65, 64, 59]], [38, 45, 53, [62, 65, 69]],
  [36, 43, 52, [72, 67, 64]], [35, 42, 51, [63, 66, 71, 75]],
]
const forgeEnd = [
  [36, 43, 52, [64, 67, 72]], [38, 45, 54, [69, 74, 78]], [28, 47, 56, [76, 71]],
]
function forge({ note, hit, bell }, phase, bar) {
  const i = bar % 20, boss = phase === 'boss', fight = boss || phase === 'combat'
  const ending = phase === 'victory', lost = phase === 'defeat'
  const [root, a, b, melody] = ending ? forgeEnd[bar] : forgeBars[lost ? [2, 0, 1][bar] : i]
  note('bass', 0, root, 15.8, 0.21)
  note('strings', 0, b, 15.4, 0.051, 0.46)
  note('strings', 0, a, 15.4, 0.052, -0.47)
  if (lost) {
    if (bar < 2) {
      hit('drum', 0, 0.5, 0.8)
      note('horn', 0, root + 12, 10, 0.17)
      bell(0, b + 12, 0.25, 0.3)
    }
    return
  }
  if (bar % 4 === 0 || ending) hit('air', 0, 0.18, 0.72)
  const line = melody.length === 4 ? [0, 3, 6, 10] : melody.length === 3 ? [0, 6, 10] : [0, 8]
  const call = phase !== 'explore' || i % 4 < 2 || i >= 16
  if (call) {
    melody.forEach((pitch, j) => {
      const length = (line[j + 1] ?? 16) - line[j]
      note('horn', line[j], pitch - 12, length * 0.83, 0.13, -0.15)
      if (boss || ending || i >= 8) note('horn', line[j] + 0.1, pitch, length * 0.69, 0.064, 0.34)
    })
  }
  if (ending && bar === 2) {
    // With the foundry shut down, the first train's four-note call returns
    // a tone higher, now resolved in E major.
    hit('drum', 0, 0.46, 0.88)
    for (const [at, pitch] of [[0, 76], [4, 71], [7, 75], [11, 80]]) bell(at, pitch, 0.36, 0.18)
    return
  }
  const pulse = [root + 12, a, root + 12, b, a, root + 12, root + 19, a]
  for (let s = 0; s < 16; s += 2) {
    const pitch = pulse[s / 2]
    note('pulse', s, pitch, 1.56, s % 4 ? 0.15 : 0.23, s % 4 ? 0.25 : -0.22)
    if (boss || (fight && s >= 8)) note('pulse', s + 1, pitch + 12, 0.75, 0.10, 0.48)
    if (fight || !call) hit('air', s, s % 4 ? 0.085 : 0.046, 4.1 + s * 0.08, 0.38)
  }
  for (const s of fight ? [0, 3, 6, 8, 11, 14] : [0, 6, 11]) {
    hit('drum', s, s % 8 ? 0.30 : 0.58, s % 8 ? 1.42 : 0.9, s % 8 ? -0.25 : 0)
  }
  for (const s of fight ? [4, 12] : [8]) hit('hammer', s, 0.36, 0.91, 0.18)
  if (i % 4 === 3) {
    for (let s = 13; s < 16; s++) hit('hammer', s, 0.13 + (s - 13) * 0.059, 1.18 - 0.11 * (s - 13), -0.35)
  }
}

// «雪地里的灯» — a B minor waltz. F# F# B is the short-short-long
// signal. The right hand leaves space for the answering cello on alternate
// bars. The same melody opens out into D major when the bridge lights up.
// Each row contains the bass, three string parts and the right hand.
const lights = [66, 66, 71, 69, 66]
const passBars = [
  [35, 50, 54, 61, lights], [31, 50, 55, 59, [74, 73, 71]],
  [40, 55, 59, 62, [67, 66, 64, 66]], [30, 49, 58, 64, [61, 66, 70]],
  [35, 50, 54, 61, [66, 66, 71, 73, 74]], [33, 52, 57, 61, [76, 73, 69]],
  [31, 50, 55, 59, [71, 69, 67, 66]], [38, 54, 57, 62, [62, 64, 66]],
  [40, 55, 59, 62, [71, 71, 76, 74, 71]], [35, 54, 59, 62, [78, 76, 74]],
  [31, 50, 55, 59, [74, 73, 71, 69]], [33, 52, 55, 61, [64, 69, 73]],
  [38, 54, 57, 62, [69, 69, 74, 76, 78]], [31, 50, 55, 59, [79, 78, 74]],
  [40, 55, 59, 62, [76, 74, 71, 67]], [30, 49, 58, 64, [66, 61, 58]],
]
const passRescue = [
  [35, 50, 54, 61, callFrom(66)], [31, 50, 55, 59, [71, 66, 62]],
  [40, 55, 59, 62, [64, 67, 71, 74]], [33, 52, 57, 61, [73, 71, 69]],
  [35, 54, 59, 62, callFrom(66)], [38, 54, 57, 62, [74, 76, 78]],
  [31, 50, 55, 59, [79, 78, 74, 71]], [33, 52, 57, 61, [69, 71, 73]],
  // A sudden borrowed minor chord interrupts the reply.
  [31, 50, 55, 58, [74, 74, 79, 77, 74]], [38, 54, 57, 62, [78, 76, 74]],
  [40, 55, 59, 62, [71, 67, 66, 64]], [30, 49, 58, 64, [66, 70, 73]],
  [35, 50, 54, 61, lights], [33, 52, 57, 61, [73, 74, 76]],
  [31, 50, 55, 59, [79, 78, 74, 71]], [30, 49, 58, 64, [73, 70, 66]],
]
const passEnd = [
  [31, 50, 55, 59, lights], [33, 52, 57, 61, [69, 73, 76, 81]],
  [38, 54, 57, 64, [78, 76, 74]],
]
const passLost = [
  [40, 55, 59, 62, [71, 69, 67]], [30, 49, 58, 64, [66, 64, 61]],
  [35, 50, 54, 59, [59]],
]

function piano(hit, at, pitch, volume, hold) {
  const key = pitch < 54 ? 48 : pitch < 66 ? 60 : 72
  hit('piano' + key, at, volume, hz(pitch) / hz(key), (pitch - 61) * 0.017, hold)
}

function pass({ note, hit, bell }, phase, bar) {
  const intro = phase === 'intro', rescue = phase === 'rescue'
  const boss = phase === 'boss', fight = boss || phase === 'combat'
  const ending = phase === 'victory', lost = phase === 'defeat'
  const bars = rescue ? passRescue : ending ? passEnd : lost ? passLost : passBars
  const i = bar % bars.length
  const [root, a, b, c, melody] = bars[i]
  const hush = lost || (intro && !i) || (rescue && i === 8)
  if (i % 4 === 0 && !ending) {
    hit('wind', 0, fight ? 0.086 : 0.16, 1, -0.73)
    hit('wind', 2.3, fight ? 0.073 : 0.105, 0.985, 0.71)
  }
  if (hush) {
    hit('toll', 0, 0.16, hz(root + 12) / hz(50), -0.31)
  } else {
    note('bass', 0, root, 11.8, fight ? 0.19 : 0.13)
    note('strings', 0, a, 11.6, 0.056, -0.54)
    note('strings', 0.09, c, 11.6, 0.06, 0.46)
  }
  piano(hit, 0, root + 12, 0.29, 10.8)
  const call = rescue && (i === 0 || i === 4)
  const line = melody.length === 5 ? [0, 1.75, 4, 8, 10] : melody.length === 4 ? [0, 2, 4, 8] : [0, 6, 8]
  melody.forEach((pitch, j) => {
    const at = line[j], length = (line[j + 1] ?? 12) - at
    piano(hit, at + (j % 2 ? 0.045 : 0), pitch, (j === 1 ? 0.31 : 0.42) * (lost ? 0.74 : 1), length + 0.6)
    if (call) hit('station', at, 0.135, hz(pitch) / 440, -0.24)
    if (!hush && (boss || ending || i % 2)) {
      note('strings', at, pitch - 12, length, boss ? 0.083 : 0.061, -0.18)
    }
  })
  if (hush) return
  if (ending && i === 2) {
    for (const [j, pitch] of [50, 57, 62, 66, 69, 74, 78, 81].entries()) piano(hit, j * 0.49, pitch, 0.19, 12)
    bell(8, 86, 0.18, 0.38)
    return
  }
  if (!fight) {
    piano(hit, 2.05, a, 0.17, 5)
    piano(hit, 4, b, 0.21, 5)
    piano(hit, 6.08, c, 0.15, 4)
    piano(hit, 8, b, 0.20, 3)
    if (i % 4 === 3 || (rescue && i >= 9)) {
      note('strings', 0, b, 10, 0.055, 0.14)
      bell(10, b + 12, 0.16, 0.32)
    }
    if (rescue && i >= 9) hit('drum', 0, 0.27, 0.94)
    return
  }
  // Under the bridge each pair of rail joints answers the left hand.
  // Above it the brass and low drums take over the three signal accents.
  const ostinato = [root + 12, a, b, root + 12, c, b]
  for (const [j, pitch] of ostinato.entries()) {
    note('pulse', j * 2, pitch, 1.52, j % 3 ? 0.13 : 0.22, j % 2 ? 0.33 : -0.35)
    if (boss) piano(hit, j * 2 + 1, pitch + 12, 0.13, 1.1)
  }
  for (const s of boss ? [0, 2, 4, 7, 8, 10] : [0, 4, 8]) {
    hit('drum', s, s === 0 ? 0.47 : s % 4 ? 0.18 : 0.27, s % 4 ? 1.57 : 1.04)
  }
  hit('rail', 5, 0.19, 0.86, -0.48)
  hit('rail', 6, 0.14, 0.72, 0.46)
  if (boss) {
    note('horn', 0, b, 1.4, 0.117, -0.21)
    note('horn', 2, b, 1.4, 0.103, -0.21)
    note('horn', 4, c, 6.3, 0.14, -0.21)
    hit('air', 4, 0.13, 0.84, 0.39)
  }
}

// The tunnel carries a pair of glass notes across a bar line. A recording
// from the platform gradually comes into focus, then slips behind the tide.
// Each row is the bass, two inner parts and the notes of the lead.
const tunnelBars = [
  [38, 53, 57, [69, 76, 74]], [34, 53, 62, [69, 65]],
  [31, 50, 58, [67, 74, 72]], [33, 52, 61, [69, 67, 64]],
  [38, 53, 57, [69, 76, 74, 77]], [36, 52, 60, [79, 76, 72]],
  [34, 53, 62, [77, 74, 72, 69]], [33, 52, 61, [67, 64, 69]],
  [29, 53, 60, [72, 79, 81]], [33, 53, 60, [77, 76, 72]],
  [34, 53, 62, [74, 81, 82]], [36, 55, 64, [79, 76]],
  [38, 53, 57, [77, 76, 74]], [33, 52, 60, [72, 69, 67]],
  [31, 50, 58, [65, 67, 69, 70]], [33, 52, 61, [73, 76]],
  [38, 50, 57, [74, 69]], [38, 53, 57, [65]],
  [34, 53, 62, [69, 76, 74]], [36, 52, 60, [72, 67]],
  [31, 50, 58, [67, 74, 77, 79]], [34, 53, 62, [77, 74, 69]],
  [33, 52, 62, [76, 74, 69, 67]], [33, 52, 61, [64, 61]],
]
function tunnel({ note, hit }, phase, bar) {
  const i = bar % tunnelBars.length
  const [root, a, b, tune] = tunnelBars[i]
  const open = i >= 8 && i < 16, still = i === 16 || i === 17
  if (!still) note('bass', 0, root, 11.6, .165)
  note('strings', 0, a, 11.7, .064, -.48)
  note('strings', .12, b, 11.6, .055, .42)
  if (i % 4 === 0) {
    hit('tide', 0, .24, .82, -.74)
    hit('tide', 2.1, .19, .9, .67)
    hit('toll', 0, still ? .37 : .20, hz(root + 12) / hz(50), -.21)
  }
  const beats = tune.length === 4 ? [0, 3, 5, 8] : i % 2 ? [1, 6, 9] : [0, 3, 6]
  for (const [j, pitch] of tune.entries()) {
    const at = beats[j]
    hit('glass', at, j ? .30 : .36, hz(pitch) / hz(74), -.21, 6)
    hit('glass', at + 1.5, .099, hz(pitch) / hz(74), .64, 4)
    if (open || still) hit('station', at + .09, still ? .23 : .14, hz(pitch - 12) / 440, .14, 5)
  }
  if (still) return
  // Two groups of three against three groups of two under the PA.
  for (const [j, pitch] of [root + 12, a, b, root + 19, b, a].entries()) {
    note('pulse', j * 2, pitch, 1.54, j % 3 ? .097 : .17, j % 2 ? .28 : -.34)
  }
  if (open || i >= 20) {
    for (const at of [0, 4, 8]) hit('drum', at, at ? .18 : .30, at ? 1.4 : .9)
    hit('rail', 5, .16, .83, -.37)
    hit('rail', 6, .14, .72, .38)
  }
}

// A suspended steel plate picks out the lift's uneven three-stroke pattern.
// A horn takes the melody upstairs while the plate keeps the lower line.
// The central eight bars turn the semitone around, from E–F to E–D#.
const liftBars = [
  [28, 43, 47, [52, 59, 53, 52]], [28, 43, 47, [47, 50, 52]],
  [29, 45, 48, [53, 60, 57]], [31, 47, 50, [55, 50]],
  [28, 47, 52, [52, 59, 53, 52]], [36, 43, 52, [55, 60, 64]],
  [33, 48, 52, [64, 60, 57]], [35, 42, 51, [59, 54, 51]],
  [28, 47, 55, [64, 63, 59, 64]], [31, 47, 50, [67, 62]],
  [36, 43, 52, [60, 64, 67, 71]], [33, 48, 52, [69, 64, 60]],
  [38, 45, 54, [62, 69, 66, 62]], [31, 50, 55, [67, 62, 59]],
  [33, 48, 52, [60, 64, 69]], [35, 42, 51, [71, 66, 63]],
  [28, 47, 52, [64, 59]], [29, 48, 53, [65, 60]],
  [28, 43, 52, [64, 59, 55]], [38, 45, 53, [62, 57]],
  [36, 43, 52, [60, 67, 64, 60]], [33, 48, 52, [57, 60, 64]],
  [29, 48, 53, [65, 60, 57, 53]], [35, 42, 51, [59, 54, 51]],
]
function lift({ note, hit }, phase, bar) {
  const i = bar % liftBars.length
  const [root, a, b, tune] = liftBars[i]
  const high = i >= 8 && i < 16, free = i >= 16 && i < 20
  note('bass', 0, root, 15.6, free ? .14 : .20)
  note('strings', 0, b, 15.4, .067, .4)
  const beats = tune.length === 4 ? [0, 5, 10, 13] : tune.length === 3 ? [0, 6, 11] : [0, 9]
  for (const [j, pitch] of tune.entries()) {
    const at = beats[j], len = (beats[j + 1] ?? 16) - at
    if (!high) hit('plate', at, j ? .31 : .42, hz(pitch) / hz(52), -.2)
    if (i >= 4) note('horn', at + .08, pitch - (high ? 0 : 12), len * .85, high ? .126 : .105, -.16)
  }
  if (free) {
    hit('air', 0, .21, .56, .38)
    hit('plate', 13, .17, hz(a) / hz(52), .57)
    return
  }
  for (const [j, pitch] of [root + 12, a, b, a].entries()) {
    const at = [0, 5, 10, 13][j]
    if (high) hit('plate', at, .31, hz(pitch) / hz(52), .3)
    note('pulse', at, pitch, 1.86, .21, -.31)
    hit('drum', at, j ? .21 : .42, j ? 1.45 : .94)
  }
  hit('hammer', 8, .26, .73, .31)
  if (i % 4 === 3) for (const at of [12, 14, 15]) hit('rail', at, .19, 1.3, -.46)
}

// Wreck. A semitone above D, a plunge to A and a falling third. The
// ship's two sides answer each other with different delays. On the third
// pass the engines go quiet for two bars, leaving the glass and the hull.
const wreckBars = [
  [38, 53, 57, [74,75,69,65]], [38, 53, 57, [62,65,64,61]],
  [34, 50, 53, [70,72,65,62]], [33, 52, 55, [64,61,69,67]],
  [31, 50, 58, [67,69,70,74]], [39, 51, 55, [75,74,70,67]],
  [34, 53, 62, [70,74,77,81]], [33, 55, 61, [79,76,73,69]],
  [38, 53, 57, [74,75,69,65]], [36, 52, 55, [72,70,67,64]],
  [34, 50, 53, [70,69,65,62]], [31, 50, 58, [62,67,69,70]],
  [38, 53, 57, [74,75,81,77]], [39, 55, 58, [79,75,74,70]],
  [31, 50, 58, [70,74,77,79]], [33, 52, 55, [81,76,73,69]],
]
function wreck({note,hit}, phase, bar) {
  const i = bar % wreckBars.length
  const [root,a,b,tune] = wreckBars[i]
  const quiet = i === 8 || i === 9, climb = i >= 4 && i < 8, rush = i >= 12
  const side = i%2 ? .62 : -.62
  note('strings', .04, a, 11.4, .059, -.44)
  note('strings', .12, b, 11.5, .052, .48)
  // A short steel transient and a pair of slowly beating low resonances.
  if (i%2 === 0 || rush) {
    const rate = hz(root+12)/hz(50)
    hit('rail', 0, .23, .61, side)
    hit('toll', .02, .33, rate, side, 6)
    hit('toll', .94, .136, rate*.991, -side, 5)
    hit('rail', 1.68, .093, .54, side, 2)
    hit('tide', .11, .21, 1.27, -side)
  }
  const beats = climb ? [0,3,6,8,12] : [0,2,5,8,12]
  for (const [j,pitch] of tune.entries()) {
    const at = beats[j], len = beats[j+1]-at
    if (!climb) hit('glass', at, j ? .28 : .36, hz(pitch)/hz(74), .21, len+.3)
    if (quiet) hit('glass', at+1.34, .133, hz(pitch-12)/hz(74), -.48, 4)
    else if (climb || rush) note('horn', at+.04, pitch-12, len*.81, .127, -.12)
    else note('flute', at+.1, pitch-12, len*.92, .105, -.19)
  }
  if (quiet) return
  const low = root > 36 ? root-12 : root
  note('bass', 0, low, 11.4, .216)
  // Two uneven engine strokes against the six-eight pulse.
  for (const at of [0,5,6,10]) {
    hit('drum', at, at%6 ? .195 : .395, at%6 ? 1.37 : .86)
    note('pulse', at, low+12, 1.4, .204, -.22)
  }
  if (climb || rush || i === 11) {
    for (const at of [2,4,7,9,11]) note('pulse', at, at%2 ? a : b, .82, .119, .34)
    hit('hammer', 6, .19, .66, side)
  }
}

// Quarry. The conveyor's short double strike interrupts a five-note bass
// pattern. An E-F-B turn passes from struck steel to the strings, then
// inverts and climbs as the bass pulls away from the E pedal.
const quarryBars = [
  [28, 47, 55, [64,65,59,64]], [28, 47, 52, [67,65,64,59]],
  [29, 48, 57, [65,67,60,65]], [28, 43, 52, [64,59,55,59]],
  [36, 43, 55, [67,64,71,72]], [38, 45, 53, [69,65,72,74]],
  [33, 48, 52, [72,69,76,74]], [35, 42, 51, [71,66,63,59]],
  [28, 47, 55, [76,77,71,76]], [29, 45, 53, [77,72,69,65]],
  [36, 43, 52, [67,64,60,55]], [35, 42, 51, [59,63,66,65]],
]
function quarry({note,hit}, phase, bar) {
  const i = bar % quarryBars.length
  const [root, a, b, line] = quarryBars[i]
  const middle = i >= 4 && i < 8
  note('bass', 0, root, 14.7, .205)
  note('strings', 0, b, 15.4, .061, -.51)
  const beats = middle ? [0,4,7,12,16] : [0,3,5,10,16]
  for (const [j, pitch] of line.entries()) {
    const at = beats[j], len = beats[j+1]-at
    if (!middle) hit('plate', at, j ? .28 : .39, hz(pitch)/hz(52), .26)
    note('strings', at+.07, pitch-(middle ? 0 : 12), len*.89, middle ? .098 : .071, .12)
    if (middle) note('horn', at, pitch-12, len*.84, .103, -.13)
  }
  for (const [j, pitch] of [root+12,a,root+12,b,a].entries()) {
    const at = [0,3,6,10,13][j]
    note('pulse', at, pitch, 1.61, j ? .155 : .22, j%2 ? .32 : -.28)
    if (middle) hit('plate', at, .24, hz(pitch)/hz(52), .32)
  }
  for (const at of [0,6,10]) hit('drum', at, at ? .26 : .47, at ? 1.24 : .94)
  for (const at of [4,12]) {
    hit('hammer', at, .24, .81, -.28)
    hit('rail', at+.68, .24, 1.26, .46)
  }
  if (i%4 === 3) hit('air', 12, .142, 1.37, .41)
}

// Two short taps and a sustained note from the bridge signal drift between
// a high woodwind and the piano. In the valley the echo takes over for
// four bars before the woodwind answers it a fifth above.
const ridgeBars = [
  [35, 50, 61, [66, 66, 71]], [33, 52, 61, [73, 69, 64]],
  [31, 50, 59, [67, 69, 71, 74]], [30, 49, 58, [73, 66]],
  [35, 50, 61, [66, 66, 71, 74]], [38, 54, 62, [78, 76, 74]],
  [40, 55, 59, [71, 67, 64]], [33, 52, 61, [69, 73]],
  [38, 54, 62, [74, 74, 78]], [33, 52, 61, [76, 73, 69]],
  [35, 54, 62, [71, 74, 78, 81]], [31, 50, 59, [79, 74]],
  [40, 55, 59, [76, 74, 71]], [38, 54, 62, [69, 74, 78]],
  [37, 52, 59, [76, 73, 71]], [30, 49, 58, [70, 73]],
  [31, 50, 59, [67, 67, 71]], [38, 54, 62, [69, 66, 62]],
  [40, 55, 59, [64, 67, 71]], [30, 49, 58, [70, 66]],
  [35, 50, 61, [73, 73, 78]], [33, 52, 61, [76, 73, 69]],
  [31, 50, 59, [74, 71, 69, 67]], [30, 49, 58, [66, 61]],
]
function ridge({ note, hit }, phase, bar) {
  const i = bar % ridgeBars.length
  const [root, a, b, tune] = ridgeBars[i]
  const echo = i >= 16 && i < 20
  if (i % 4 === 0) {
    hit('wind', 0, .16, 1.06, -.67)
    hit('wind', 2.1, .14, .91, .71)
  }
  if (!echo) {
    note('strings', 0, a, 11.8, .063, -.51)
    note('strings', .1, b, 11.6, .052, .54)
    note('bass', 0, root, 11.6, .129)
  }
  piano(hit, 0, root + 12, .32, 11)
  piano(hit, 4, a, .22, 6)
  piano(hit, 8, b, .20, 4)
  const beats = i % 4 === 0 ? [0, 2, 4, 9] : tune.length === 4 ? [0, 2, 5, 8] : [0, 6, 8]
  for (const [j, pitch] of tune.entries()) {
    const at = beats[j], len = (beats[j + 1] ?? 12) - at
    if (!echo) note('flute', at, pitch, len * .91, j === 1 ? .089 : .123, .27)
    if (i % 4 === 0 || echo) piano(hit, at + .11, pitch, .33, len + .6)
    else piano(hit, at + 1.6, pitch - 12, .21, len)
  }
  if (i >= 8 && !echo) {
    hit('drum', 0, .27, .91)
    hit('rail', 3, .14, .79, -.44)
    hit('rail', 4, .12, .71, .46)
    note('pulse', 8, a, 2.4, .13, -.21)
  }
}

const scores = {
  archive: {
    play: archive, units: 12, bars: archiveBars.length, cutscene: 2, intro: 3.2, explore: 3, combat: 2.25, boss: 1.95,
    wreck: { play: wreck, bars: wreckBars.length, tempo: [1.98, 1.78, 2.14, 1.66] },
    journey: { play: tunnel, bars: tunnelBars.length, tempo: [2.64, 2.56, 2.42, 2.42, 2.78, 2.58] },
    rescue: { play: train, bars: trainBars.length, tempo: [2.4, 2.34, 2.28, 2.2] },
  },
  forge: {
    play: forge, units: 16, bars: forgeBars.length, cutscene: 3, intro: 2.14, explore: 2.32, combat: 1.88, boss: 1.64,
    quarry: { play: quarry, bars: quarryBars.length, tempo: [1.84, 1.76, 1.68] },
    journey: { play: lift, bars: liftBars.length, tempo: [2.18, 2.11, 2.06, 2, 2.3, 2.16] },
    rescue: { play: escort, bars: escortBars.length, tempo: [1.88, 1.82, 1.76, 1.70, 1.65] },
  },
  pass: {
    play: pass, units: 12, bars: passBars.length, cutscene: 3, intro: 2.4, explore: 2.32, combat: 1.78, boss: 1.53,
    journey: { play: ridge, bars: ridgeBars.length, tempo: [2.36, 2.29, 2.18, 2.18, 2.49, 2.37] },
    rescue: { play: pass, bars: passRescue.length, tempo: [2.4, 2.26, 2.16, 1.93] },
  },
}

export function createInstanceMusic(ctx, destination) {
  const kit = instruments(ctx)
  const reverb = ctx.createConvolver(), wet = ctx.createGain(), highpass = ctx.createBiquadFilter()
  reverb.buffer = kit.room
  highpass.type = 'highpass'
  highpass.frequency.value = 190
  highpass.connect(reverb).connect(wet).connect(destination)
  let cue = null, timer = null, journeyBar = 0

  function schedule() {
    if (!cue || cue.paused) return
    const now = ctx.currentTime
    // A backgrounded tab may wake several bars late. Never replay its backlog.
    if (cue.next < now - 0.1) cue.next = now + 0.03
    while (cue.next < now + 0.85) {
      if (cue.bar >= cue.limit) { clearInterval(timer); timer = null; return }
      // Section scores change tempo every four bars.
      if (cue.score.tempo) cue.duration = cue.score.tempo[Math.floor((cue.bar % cue.score.bars) / 4)]
      cue.score.play(player(ctx, kit, cue), cue.phase, cue.bar++)
      if (cue.phase === 'journey') journeyBar = cue.bar % cue.score.bars
      cue.next += cue.duration
    }
  }
  return function set(id, phase) {
    if (id === cue?.id && phase === (cue?.paused ? 'pause' : cue?.phase)) return
    if (cue?.id !== id) journeyBar = 0
    if (id === 'archive' && (phase === 'journey' || phase === 'wreck')) kit.glass ??= resonator(ctx, true)
    if (id === 'forge' && (phase === 'journey' || phase === 'quarry')) kit.plate ??= resonator(ctx, false)
    if (id === 'pass' && !kit.piano60) Object.assign(kit, kit.passSamples())
    clearInterval(timer)
    timer = null
    const now = ctx.currentTime, base = scores[id]
    const continuing = cue?.id === id && (cue?.limit === Infinity || cue?.phase === 'intro')
    // Crossfade at the next subdivision, picking up the next harmony when
    // changing intensity. New runs and cinematic endings have their own pickup.
    const at = now + (continuing && phase !== 'pause' ? 0.04 + max(0, cue.next - now) % (cue.duration / base.units) : 0.03)
    if (cue && !cue.paused) {
      const fade = phase === 'pause' ? 0.04 : 0.10
      cue.bus.gain.setTargetAtTime(0, at, fade)
      for (const [source, end] of cue.sources) source.stop(min(end, at + fade * 7))
      if (!base || phase === 'pause') wet.gain.setTargetAtTime(0, at, 0.19)
    }
    if (!base) { cue = null; return }
    if (phase === 'pause') {
      if (cue) cue.paused = true
      return
    }
    const section = base[phase]?.tempo ? base[phase] : null
    const score = section ? { ...section, units: base.units } : base
    const duration = score.tempo ? score.tempo[0] : base[phase] || base.intro
    const limit = section || phase === 'explore' || phase === 'combat' || phase === 'boss' ? Infinity : base.cutscene
    const bus = ctx.createGain()
    const gain = id === 'archive' ? 1 : 0.92
    bus.gain.value = gain * 0.28
    bus.gain.setTargetAtTime(gain, at, 0.12)
    bus.connect(destination)
    bus.connect(highpass)
    wet.gain.setTargetAtTime(id === 'archive' ? 0.46 : id === 'pass' ? 0.34 : 0.21, now, 0.13)
    // Each return from a fight plays the next part of the longer journey.
    // The rescue always opens with its call, even after a long combat.
    const sameSequence = cue?.section === section
    const bar = phase === 'journey' ? journeyBar :
      continuing && sameSequence && limit === Infinity ? cue.bar % score.bars : 0
    cue = { id, score, section, phase, bar, duration, next: at, limit, bus, sources: new Map() }
    schedule()
    timer = setInterval(schedule, 240)
  }
}
