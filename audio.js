// Hardcore Mecha Audio Engine, Tactical Bridge Voice System & Looping BGM
// Features real ballistic/mechanical gunshot synthesis, multi-stage explosions,
// visceral enemy/player hit feedback, 3-stage melee combo audio, homing missile salvo SFX,
// real spoken Chinese commander voice lines (comms.mp3), and epic golden-hour BGM (bgm.mp3).
import commsURL from './comms.mp3?inline'
import bgmURL from './bgm.mp3?inline'
import COMMS_MAP from './comms.json'
import { createInstanceMusic } from './instance-music.js'

const { max, min, random, pow } = Math

// Sucker pops travel down the arm. The hull rings only on a real snag,
// so the pilot can hear the difference between a miss and an opening.
function squidSample(ctx, cue) {
  const sr = 24000
  const length = { windup:1, lash:.36, snag:.72, ink:.83, fall:1.14 }[cue]
  if (!Number.isFinite(length)) return
  const clip = ctx.createBuffer(1, Math.round(sr*length), sr)
  const data = clip.getChannelData(0)
  let seed = 1237
  function sound(at, duration, from, to, gain, grit = 0, attack = .004) {
    const start = Math.round(at*sr), count = min(data.length-start,Math.round(duration*sr))
    const rise = 1/(sr*attack), decay = 1/(1-attack/duration)
    const step = 2*Math.PI/sr*from, delta = 2*Math.PI/sr*(to-from)
    let phase = 0, water = 0
    for (let i=0; i<count; i++) {
      const x = i/count
      phase += step + delta*x
      if (grit) {
        seed = Math.imul(seed,1664525)+1013904223 | 0
        water += (.18-.13*x)*(seed/2147483648-water)
      }
      const env = min(i*rise, (1-x)*decay)
      data[start+i] += env*env * (gain*Math.sin(phase) + grit*water)
    }
  }
  if (cue === 'windup') {
    sound(0,1,82,181,.091,.12,.83)
    sound(.1,.9,171,362,.049,0,.71)
    for (const t of [0,.27,.48,.65,.78,.88,.95]) {
      sound(t,.088,308+180*t,609+410*t,.065+t*.023,.059)
    }
  } else if (cue === 'lash') {
    sound(0,.24,440,102,.069,.44,.048)
    sound(.055,.30,132,39,.171,.14)
  } else if (cue === 'snag') {
    sound(0,.31,87,61,.142,.28)
    for (const [at,level] of [[0,1],[.098,.47],[.23,.24]]) {
      sound(at,.49,278,275,.119*level)
      sound(at,.27,733,720,.072*level)
      sound(at,.18,1216,1211,.046*level)
    }
  } else if (cue === 'ink') {
    sound(0,.81,91,44,.064,.29,.157)
    for (let i=0; i<20; i++) {
      const pitch = 375+218*Math.sin(i*14.92)
      sound(.031*i+.02,.071,pitch,pitch*1.92,.056-.0017*i,.029)
    }
  } else {
    sound(0,1.09,177,44,.132,.18,.127)
    sound(.08,.86,251,68,.065,0,.134)
    sound(.28,.86,83,29,.105,.12,.21)
  }
  return clip
}

// Render each gesture once, on first use. A handful of overlapping stones
// or shell plates then costs just one source, even for the full tail rattle.
function scorpionSample(ctx, cue) {
  const sr = 24000
  const duration = { step:.18, windup:1.5, shoot:.34, raise:1.1, claw:.42, crack:.57, fall:1.08 }[cue]
  if (!Number.isFinite(duration)) return
  const clip = ctx.createBuffer(1, Math.ceil(duration * sr), sr)
  const data = clip.getChannelData(0)
  let seed = 459
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2147483648) - 1
  // A dry tick followed by a pair of inharmonic, rapidly damped shell modes.
  function tap(at, pitch, length, gain) {
    const start = Math.round(sr * at), n = min(Math.round(sr * length), data.length - start)
    const w = 2 * Math.PI * pitch / sr
    for (let i = 0; i < n; i++) {
      const x = i / n, wave = w * i
      const square = (1-x)*(1-x), body = square*square, edge = body*body
      const modes = Math.sin(wave) + .47 * Math.sin(wave * 2.61)
      data[start + i] += gain * min(1, i/24) * body * (modes + 2 * noise() * edge*edge)
    }
  }
  if (cue === 'windup' || cue === 'raise') {
    // Tail segments lock one at a time over a rising vent of hot air.
    // The two pincers scrape much lower, ratcheting apart in pairs.
    const tail = cue === 'windup'
    const ticks = tail ? [0,.35,.63,.86,1.05,1.2,1.31,1.39] : [0,.066,.42,.48,.84,.90]
    ticks.forEach((t,i) => tap(t, tail ? 380+85*i : 320-17*i, .16, .065+i*.007))
    let phase = 0, air = 0
    for (let i = 0; i < data.length; i++) {
      const x = i / data.length
      phase += 2*Math.PI/sr * (tail ? 189+357*x*x : 117+21*Math.sin(15*x))
      air += (.12+.31*x) * (noise()-air)
      const rasp = Math.sin(phase + (tail ? .46 : 1.9)*Math.sin(phase*.57))
      const pulse = 1 + .26*Math.sin((tail ? 21 : 56)*x*(1+x))
      data[i] += min(1,x*10,(1-x)*15) * (.22+.78*x) * pulse * (.068*rasp + .13*air)
    }
  } else if (cue === 'step') {
    tap(0,207,.145,.092)
    tap(.032,1088,.06,.038)
    tap(.071,693,.085,.045)
  } else if (cue === 'shoot' || cue === 'fall') {
    const shot = cue === 'shoot'
    let air = 0
    for (let i = 0; i < data.length; i++) {
      const x = i/data.length
      air += (shot ? .53 : .13) * (noise()-air)
      const drop = Math.sin(2*Math.PI*duration*x*(shot ? 243-108*x : 92-33*x))
      data[i] = (.23*air + .138*drop) * min(1,i/88) * (1-x)**3
    }
    if (shot) tap(.008,821,.14,.11)
    else {
      tap(.21,74,.75,.21)
      tap(.52,109,.35,.11)
      for (let i=0; i<12; i++) tap(.24+.064*i,610-31*i,.13,.084*(1-i/12))
    }
  } else if (cue === 'claw') {
    tap(0,246,.24,.19)
    tap(.037,119,.37,.23)
    tap(.054,732,.13,.122)
  } else if (cue === 'crack') {
    tap(0,429,.22,.188)
    tap(.053,235,.28,.139)
    for (const t of [.04,.12,.165,.262,.38,.45]) tap(t,1330+518*noise(),.12,.112*(1-t*1.8))
  }
  return clip
}

// One short mono buffer per cargo event. The latch and winch can fire
// together. The armour-piercing reward answers the softer pickup chime.
function tugSample(ctx, cue) {
  const sr = 24000
  const duration = { lock:.19, drop:.42, caught:.24, reverse:.56 }[cue]
  if (!Number.isFinite(duration)) return
  const clip = ctx.createBuffer(1, Math.round(sr * duration), sr)
  const pcm = clip.getChannelData(0)
  function ring(at, pitch, length, gain) {
    const start = Math.round(at*sr), count = Math.round(length*sr)
    const step = 2*Math.PI*pitch/sr
    for (let i=0; i<count; i++) {
      const decay = 1-i/count
      pcm[start+i] += gain * min(1,i/48) * decay*decay * Math.sin(step*i)
    }
  }
  if (cue === 'lock') {
    // Spring release followed by the latch rebounding against the shackle.
    ring(0, 713, .13, .077)
    ring(0, 2164, .074, .065)
    ring(0, 3887, .031, .043)
    ring(.045, 322, .145, .093)
    ring(.045, 1572, .063, .047)
  } else if (cue === 'drop') {
    ring(0, 143, .106, .082)
    let phase = 0
    for (let i=0; i<pcm.length; i++) {
      const x = i/pcm.length
      phase += 2*Math.PI/sr * (82+149*x*(2-x))
      const motor = Math.sin(phase) + .51*Math.sin(phase*3.06) + .26*Math.sin(phase*7)
      pcm[i] += .053 * motor * min(1, x*13, (1-x)*1.9) * (.85+.15*Math.cos(phase*.27))
    }
  } else if (cue === 'caught') {
    ring(0, 329.63, .24, .069)
    ring(.015, 659.26, .184, .062)
    ring(.015, 1318.5, .082, .018)
  } else {
    ring(.102, 392, .22, .074)
    ring(.181, 493.88, .202, .081)
    ring(.26, 659.26, .30, .098)
    ring(.26, 987.77, .24, .043)
  }
  return clip
}

export function createAudio() {
  let ctx = null
  let master = null, sfxBus = null, timeFilter = null, radioBus = null, bgmBus = null, reverbSend = null
  let noiseBuf = null, darkNoiseBuf = null, snapBuf = null, explBufs = [], gunBufs = [], heavyGunBufs = [], hitBufs = [], driveCurve = null, hardCurve = null
  let commsBuffer = null, commsLoading = false, activeVoice = null, activeStatic = null
  let bgmBuffer = null, bgmLoading = false, bgmSource = null
  let overworldBus = null, instanceMusic = null, scoreId = null, scorePhase = null
  let bridgeSound = null
  const scorpion = encounterSound('forge','quarry',scorpionSample)
  const squid = encounterSound('archive','wreck',squidSample)
  const tugClips = new Map(), tugVoices = new Map()
  let muted = false, bgmEnabled = true, wasBoosting = false, lastExplodeTime = -99
  let combatPulseNext = 0, combatStep = 0
  let volMaster = 0.94, volSfx = 1.0, volBgm = 1.0, volRadio = 1.0

  // Continuous layered mecha engine nodes
  let engSub1 = null, engSub2 = null, engSubFilter = null, engSubGain = null
  let jetNoise = null, jetFilter = null, jetGain = null
  let windNoise = null, windFilter = null, windGain = null
  let rainNoise = null, rainFilter = null, rainGain = null

  function makeCurve(amount) {
    const n = 512, c = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1
      c[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x))
    }
    return c
  }

  function makeImpulse(ac, dur = 1.05, decay = 2.6) {
    const len = Math.floor(ac.sampleRate * dur)
    const buf = ac.createBuffer(2, len, ac.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < len; i++) {
        const env = pow(1 - i / len, decay)
        const white = random() * 2 - 1
        lp = lp * 0.70 + white * 0.30
        // Early canyon wall slapback reflections at ~65ms & ~135ms
        const slap = (i === Math.floor(ac.sampleRate * (0.062 + ch * 0.008)) ? 0.55 : 0)
        d[i] = lp * env + slap
      }
    }
    return buf
  }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      if (bgmBuffer && !bgmSource && bgmEnabled && !muted) startBgm()
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()

    // Master bus compressor + limiter (glues gunshots, explosions, turbines & BGM)
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -13
    comp.knee.value = 10
    comp.ratio.value = 5.0
    comp.attack.value = 0.003
    comp.release.value = 0.12

    master = ctx.createGain()
    master.gain.value = muted ? 0 : volMaster
    comp.connect(master).connect(ctx.destination)

    sfxBus = ctx.createGain()
    sfxBus.gain.value = volSfx
    timeFilter = ctx.createBiquadFilter()
    timeFilter.type = 'lowpass'
    timeFilter.frequency.value = 20000
    timeFilter.Q.value = 0.7
    sfxBus.connect(timeFilter).connect(comp)

    // Stereo canyon reverb send
    const conv = ctx.createConvolver()
    conv.buffer = makeImpulse(ctx, 1.05, 2.55)
    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.30
    reverbSend.connect(conv).connect(sfxBus)

    // Looping BGM bus (auto-ducks smoothly when commander speaks)
    bgmBus = ctx.createGain()
    bgmBus.gain.value = bgmEnabled ? 0.32 * volBgm : 0
    bgmBus.connect(comp)
    overworldBus = ctx.createGain()
    overworldBus.gain.value = scoreId ? 0 : 1
    overworldBus.connect(bgmBus)
    if (scoreId) playInstanceScore()

    // Radio voice bus (crisp bridge comms cut-through)
    radioBus = ctx.createGain()
    radioBus.gain.value = 1.24 * volRadio
    radioBus.connect(comp)

    driveCurve = makeCurve(28)
    hardCurve = makeCurve(65)

    // Pre-generate 2.0s white, dark (brown/pink), and ballistic transient-snap buffers
    const sr = ctx.sampleRate, len = sr * 2
    noiseBuf = ctx.createBuffer(1, len, sr)
    darkNoiseBuf = ctx.createBuffer(1, len, sr)
    snapBuf = ctx.createBuffer(1, Math.floor(sr * 0.25), sr)
    const n1 = noiseBuf.getChannelData(0), n2 = darkNoiseBuf.getChannelData(0), n3 = snapBuf.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < len; i++) {
      const w = random() * 2 - 1
      n1[i] = w
      b0 = 0.997 * b0 + w * 0.029
      b1 = 0.985 * b1 + w * 0.032
      b2 = 0.950 * b2 + w * 0.048
      n2[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 1.45))
    }
    // Ballistic crack buffer: extreme front-loaded asymmetrical muzzle shockwave impulse
    for (let i = 0; i < n3.length; i++) {
      const t = i / sr
      const env = t < 0.004 ? 1.0 : Math.exp(-(t - 0.004) * 32)
      const spike = (random() * 2 - 1)
      n3[i] = Math.tanh(spike * 2.8) * env
    }
    // Pre-synthesize 3 stereo clean, deep, chest-punching physical explosion buffers (2.35s each)
    // Pure acoustic physics: warm low-mid shockwave front + 3-pole billowing dark fireball + clean sub-bass rumble + muffled canyon thunder (ZERO harsh white-noise static or crackle pops!)
    explBufs = []
    const eDur = 2.35, eLen = Math.floor(sr * eDur)
    for (let v = 0; v < 3; v++) {
      const eb = ctx.createBuffer(2, eLen, sr)
      for (let ch = 0; ch < 2; ch++) {
        const d = eb.getChannelData(ch)
        let f1 = 0, f2 = 0, f3 = 0
        let s1 = 0, s2 = 0, s3 = 0
        let turb = 0
        const ph1 = random() * 6.28, ph2 = random() * 6.28
        let subPhase = 0
        for (let i = 0; i < eLen; i++) {
          const t = i / sr
          const w = random() * 2 - 1

          // Smooth low-frequency organic flame billow (gives depth without harshness)
          turb = turb * 0.997 + (random() * 2 - 1) * 0.06
          const billow = 0.72 + 0.20 * Math.sin(t * (7.5 + v * 1.4) + ph1 + turb * 3.2) + 0.12 * Math.sin(t * (14.5 + ch * 2.1) + ph2)

          // Layer 1: Clean low-mid pressure thump / Friedlander shock front (0 - 65ms, warm & punchy, no shrill static)
          const subFreq = 26 + 58 * Math.exp(-t * 16.5)
          subPhase += (6.2831853 * subFreq) / sr
          const punchEnv = (t < 0.004 ? t / 0.004 : Math.exp(-(t - 0.004) * 9.5))
          const punch = Math.sin(subPhase) * punchEnv * 0.68

          // Layer 2: 3-pole low-pass filtered warm fireball whoosh (cutoff smoothly drops ~760Hz -> ~105Hz as fire rises into smoke)
          const lpA = 0.015 + 0.088 * Math.exp(-t * 3.4)
          f1 += lpA * (w - f1)
          f2 += lpA * (f1 - f2)
          f3 += lpA * (f2 - f3)
          const fireEnv = min(1, t / 0.018) * pow(max(0, 1 - t / 1.75), 1.85)
          const fire = f3 * 5.2 * billow * fireEnv * 0.88

          // Layer 3: Deep clean seismic sub-rumble (3-pole brown/sub filter, warm rolling floor)
          s1 = s1 * 0.985 + w * 0.045
          s2 = s2 * 0.978 + s1 * 0.055
          s3 = s3 * 0.968 + s2 * 0.068
          const subEnv = min(1, t / 0.032) * pow(max(0, 1 - t / 2.2), 1.55)
          const sub = Math.tanh(s3 * 22.0) * subEnv * (0.82 + 0.18 * billow) * 0.64

          d[i] = Math.tanh((punch + fire + sub) * 1.05) * 0.88
        }
        // Layer 4: Smooth muffled distant canyon thunder roll (~175ms & ~385ms, heavily low-passed)
        const d1 = Math.floor(sr * (0.172 + ch * 0.016))
        const d2 = Math.floor(sr * (0.380 + (1 - ch) * 0.022))
        let e1 = 0, e2 = 0
        for (let i = d1; i < eLen; i++) {
          const srcVal = d[i - d1] * 0.28 + (i >= d2 ? d[i - d2] * 0.16 : 0)
          e1 = e1 * 0.91 + srcVal * 0.09
          e2 = e2 * 0.90 + e1 * 0.10
          d[i] = Math.tanh(d[i] + e2 * 0.95) * 0.92
        }
      }
      explBufs.push(eb)
    }

    // Pre-synthesize 3 stereo realistic physical ballistic gunshot buffers (Friedlander N-wave + chamber punch + dry outdoor tail — ZERO synth oscillators!)
    gunBufs = []
    const gLen = Math.floor(sr * 0.24)
    for (let v = 0; v < 3; v++) {
      const gb = ctx.createBuffer(2, gLen, sr)
      for (let ch = 0; ch < 2; ch++) {
        const d = gb.getChannelData(ch)
        let bp1 = 0, bp2 = 0, low1 = 0, low2 = 0, tail1 = 0, tail2 = 0
        for (let i = 0; i < gLen; i++) {
          const t = i / sr
          const w = random() * 2 - 1
          // 1. Friedlander N-wave asymmetric acoustic shockwave (0 - 3.5ms)
          const nWave = t < 0.0032 ? (1.0 - t / 0.0014) * Math.exp(-t * 620) * 0.65 : 0
          // 2. Supersonic muzzle crack (broadband shaped 400-2600Hz, decays in ~16ms)
          const crackEnv = t < 0.0012 ? (t / 0.0012) : Math.exp(-(t - 0.0012) * (92 + v * 8))
          bp1 += 0.24 * (w - bp1)
          bp2 += 0.055 * (bp1 - bp2)
          const crack = (bp1 - bp2) * 3.1 * crackEnv
          // 3. Dry low-mid breech/chamber punch (pure filtered noise 80-280Hz, decays in ~36ms, ZERO cartoon pitch drop!)
          low1 += 0.042 * (w - low1)
          low2 += 0.038 * (low1 - low2)
          const bodyEnv = min(1, t / 0.002) * Math.exp(-t * 36)
          const body = low2 * 8.5 * bodyEnv
          // 4. Short dry outdoor canyon decay tail (warm low-passed air report, 18-220ms)
          tail1 += (0.018 + 0.065 * Math.exp(-t * 14)) * (w - tail1)
          tail2 += 0.055 * (tail1 - tail2)
          const tailEnv = min(1, t / 0.014) * pow(max(0, 1 - t / 0.23), 2.1)
          const tail = tail2 * 3.2 * tailEnv * (ch === 0 ? 1.0 : 0.92)
          d[i] = Math.tanh((nWave + crack * 0.78 + body * 0.92 + tail * 0.55) * 1.18) * 0.92
        }
      }
      gunBufs.push(gb)
    }

    // Pre-synthesize 3 stereo heavy autocannon / shotgun / railgun ballistic buffers (0.42s)
    heavyGunBufs = []
    const hgLen = Math.floor(sr * 0.42)
    for (let v = 0; v < 3; v++) {
      const hb = ctx.createBuffer(2, hgLen, sr)
      for (let ch = 0; ch < 2; ch++) {
        const d = hb.getChannelData(ch)
        let bp1 = 0, bp2 = 0, low1 = 0, low2 = 0, low3 = 0, tail1 = 0, tail2 = 0
        for (let i = 0; i < hgLen; i++) {
          const t = i / sr
          const w = random() * 2 - 1
          const nWave = t < 0.005 ? (1.0 - t / 0.0022) * Math.exp(-t * 380) * 0.72 : 0
          const crackEnv = t < 0.0018 ? (t / 0.0018) : Math.exp(-(t - 0.0018) * (48 + v * 5))
          bp1 += 0.18 * (w - bp1)
          bp2 += 0.042 * (bp1 - bp2)
          const crack = (bp1 - bp2) * 3.4 * crackEnv
          // Heavy cannon chest punch (3-pole low-passed noise, zero oscillator pitch bend)
          low1 += 0.032 * (w - low1)
          low2 += 0.028 * (low1 - low2)
          low3 += 0.028 * (low2 - low3)
          const bodyEnv = min(1, t / 0.003) * Math.exp(-t * 17.5)
          const body = low3 * 16.0 * bodyEnv
          // Canyon boom tail
          tail1 += (0.014 + 0.05 * Math.exp(-t * 9)) * (w - tail1)
          tail2 += 0.042 * (tail1 - tail2)
          const tailEnv = min(1, t / 0.02) * pow(max(0, 1 - t / 0.41), 1.8)
          const tail = tail2 * 4.4 * tailEnv
          d[i] = Math.tanh((nWave + crack * 0.82 + body * 0.96 + tail * 0.65) * 1.15) * 0.92
        }
      }
      heavyGunBufs.push(hb)
    }

    // Pre-synthesize 3 dry physical armor/hull impact buffers (0.15s, pure metallic thud + damped steel transient — ZERO cartoon boops!)
    hitBufs = []
    const htLen = Math.floor(sr * 0.15)
    for (let v = 0; v < 3; v++) {
      const htb = ctx.createBuffer(2, htLen, sr)
      for (let ch = 0; ch < 2; ch++) {
        const d = htb.getChannelData(ch)
        let l1 = 0, l2 = 0, m1 = 0, m2 = 0
        for (let i = 0; i < htLen; i++) {
          const t = i / sr
          const w = random() * 2 - 1
          // Solid damped steel thud (low-passed noise 70-260Hz, decays in ~32ms)
          l1 += 0.045 * (w - l1)
          l2 += 0.040 * (l1 - l2)
          const thudEnv = min(1, t / 0.0018) * Math.exp(-t * 42)
          const thud = l2 * 10.5 * thudEnv
          // Crisp armor-plate impact crunch (band-shaped 800-2400Hz, decays in ~18ms)
          m1 += 0.22 * (w - m1)
          m2 += 0.065 * (m1 - m2)
          const crunchEnv = min(1, t / 0.0008) * Math.exp(-t * (105 + v * 12))
          const crunch = (m1 - m2) * 3.0 * crunchEnv
          d[i] = Math.tanh((thud * 0.92 + crunch * 0.72) * 1.15) * 0.92
        }
      }
      hitBufs.push(htb)
    }

    // Continuous Layer A: Dual-detuned heavy mecha reactor/turbine growl
    engSubFilter = ctx.createBiquadFilter()
    engSubFilter.type = 'lowpass'
    engSubFilter.frequency.value = 130
    engSubFilter.Q.value = 1.7
    engSubGain = ctx.createGain()
    engSubGain.gain.value = 0

    engSub1 = ctx.createOscillator()
    engSub2 = ctx.createOscillator()
    engSub1.type = 'sawtooth'
    engSub2.type = 'sawtooth'
    engSub1.frequency.value = 46
    engSub2.frequency.value = 46.9
    engSub1.connect(engSubFilter)
    engSub2.connect(engSubFilter)
    engSubFilter.connect(engSubGain).connect(sfxBus)
    engSub1.start()
    engSub2.start()

    // Continuous Layer B: Fighter-jet afterburner roar
    jetNoise = ctx.createBufferSource()
    jetNoise.buffer = darkNoiseBuf
    jetNoise.loop = true
    jetFilter = ctx.createBiquadFilter()
    jetFilter.type = 'bandpass'
    jetFilter.frequency.value = 280
    jetFilter.Q.value = 1.1
    jetGain = ctx.createGain()
    jetGain.gain.value = 0
    jetNoise.connect(jetFilter).connect(jetGain).connect(sfxBus)
    jetNoise.start()

    // Continuous Layer C: High-speed cockpit wind shear
    windNoise = ctx.createBufferSource()
    windNoise.buffer = noiseBuf
    windNoise.loop = true
    windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 1450
    windFilter.Q.value = 0.7
    windGain = ctx.createGain()
    windGain.gain.value = 0
    windNoise.connect(windFilter).connect(windGain).connect(sfxBus)
    windNoise.start()

    // Continuous Layer D: Atmospheric Storm Rain & Waterfall Ambience
    rainNoise = ctx.createBufferSource()
    rainNoise.buffer = noiseBuf
    rainNoise.loop = true
    rainFilter = ctx.createBiquadFilter()
    rainFilter.type = 'bandpass'
    rainFilter.frequency.value = 1850
    rainFilter.Q.value = 0.55
    rainGain = ctx.createGain()
    rainGain.gain.value = 0
    rainNoise.connect(rainFilter).connect(rainGain).connect(sfxBus)
    rainNoise.start()

    // Decode embedded commander voice sprite & looping BGM asynchronously
    loadComms()
    loadBgm()
  }

  async function loadComms() {
    if (commsBuffer || commsLoading || !ctx) return
    commsLoading = true
    try {
      const resp = await fetch(commsURL)
      const ab = await resp.arrayBuffer()
      commsBuffer = await ctx.decodeAudioData(ab)
    } catch {
      commsLoading = false
    }
  }

  async function loadBgm() {
    if (bgmBuffer || bgmLoading || !ctx) return
    bgmLoading = true
    try {
      const resp = await fetch(bgmURL)
      const ab = await resp.arrayBuffer()
      bgmBuffer = await ctx.decodeAudioData(ab)
      if (bgmEnabled && !muted) startBgm()
    } catch {
      bgmLoading = false
    }
  }

  function startBgm() {
    if (!ctx || !bgmBuffer || bgmSource) return
    const src = ctx.createBufferSource()
    src.buffer = bgmBuffer
    src.loop = true
    src.connect(overworldBus)
    src.start(0)
    bgmSource = src
  }

  // All scores pass through the same music fader and radio ducking as the
  // overworld track. Keep that loop running silently so returning is seamless.
  function playInstanceScore() {
    if (!instanceMusic && scoreId) instanceMusic = createInstanceMusic(ctx, bgmBus)
    overworldBus.gain.setTargetAtTime(scoreId ? 0 : 1, ctx.currentTime, scoreId ? 0.16 : 0.35)
    instanceMusic?.(scoreId, scorePhase)
  }

  function setInstanceScore(id, phase = 'explore') {
    const next = id === 'archive' || id === 'forge' || id === 'pass' ? id : null
    if (scoreId === next && (!next || phase === scorePhase)) return
    // The last ring starts the next scene in the same frame. Let its signal
    // finish across that cut, but cancel queued notes on pause, loss or exit.
    if (next !== 'pass' || phase === 'pause' || phase === 'defeat') stopBridgeSound()
    if (next !== 'forge' || phase !== 'quarry') scorpion.stop(next === 'forge' && phase === 'journey')
    if (next !== 'archive' || phase !== 'wreck') squid.stop(next === 'archive' && phase === 'journey')
    if (next !== scoreId || phase === 'pause' || phase === 'defeat') stopTugs()
    if (next && !scoreId) stopVoice()
    scoreId = next
    scorePhase = next ? phase : null
    if (ctx) playInstanceScore()
  }

  function ready() {
    return ctx && !muted
  }

  function silenceTug({src, gain}) {
    gain.setTargetAtTime(0, ctx.currentTime, .005)
    src.stop(ctx.currentTime+.034)
  }

  function stopTugs() {
    tugVoices.forEach(silenceTug)
    tugVoices.clear()
  }

  function tug(cue) {
    if (!ready() || !scoreId || scorePhase === 'pause' || scorePhase === 'defeat') return
    // A quick second lock should still be audible. Collapse same-frame hits.
    const previous = tugVoices.get(cue)
    if (previous && ctx.currentTime - previous.start < .06) return
    if (previous) silenceTug(previous)
    if (!tugClips.has(cue)) {
      const clip = tugSample(ctx, cue)
      if (!clip) return
      tugClips.set(cue, clip)
    }
    const src = ctx.createBufferSource(), level = ctx.createGain()
    src.buffer = tugClips.get(cue)
    tugVoices.set(cue, {src, gain:level.gain, start:ctx.currentTime})
    src.onended = () => { if (tugVoices.get(cue)?.src === src) tugVoices.delete(cue) }
    src.connect(level).connect(sfxBus)
    src.start()
  }

  // Combat and the hangar preview use the same samples. Keep each
  // encounter's pending gestures and rate limits independent.
  function encounterSound(id, phase, sample) {
    const clips = new Map(), voices = new Set(), nextCue = new Map()
    function stop(finishFall = false) {
      for (const sound of voices) {
        if (finishFall && sound.cue === 'fall') continue
        const now = ctx.currentTime
        sound.gain.setTargetAtTime(0, now, .005)
        sound.src.stop(now+.034)
        voices.delete(sound)
      }
      nextCue.clear()
    }
    function play(cue, preview = false) {
      if (cue === 'stop') return stop()
      if (!ready() || (preview ? scoreId : scoreId !== id || scorePhase !== phase)) return
      const now = ctx.currentTime
      if (now < nextCue.get(cue)) return
      if (!clips.has(cue)) {
        const clip = sample(ctx, cue)
        if (!clip) return
        clips.set(cue, clip)
      }
      if (cue === 'fall' || cue === 'crack' || cue === 'lash' || cue === 'snag') stop()
      nextCue.set(cue, now + (cue === 'step' ? .12 : cue === 'shoot' ? .07 : .28))
      const src = ctx.createBufferSource(), level = ctx.createGain()
      src.buffer = clips.get(cue)
      if (cue === 'step' || cue === 'shoot') src.playbackRate.value = .94 + random()*.12
      const sound = {src, gain:level.gain, cue}
      voices.add(sound)
      src.onended = () => voices.delete(sound)
      src.connect(level).connect(sfxBus)
      src.start()
    }
    return {play,stop}
  }

  function stopBridgeSound() {
    if (!bridgeSound) return
    const { voice, level } = bridgeSound, now = ctx.currentTime
    level.cancelAndHoldAtTime(now)
    level.setTargetAtTime(0, now, .006)
    voice.stop(now + .045)
    bridgeSound = null
  }

  // Short rising confirmations under the span. Once power is restored the
  // bridge repeats the score's F# F# B call on the independent effects bus.
  function bridgeSignal(index) {
    if (!ready() || scoreId !== 'pass' || scorePhase === 'pause' || scorePhase === 'defeat') return
    stopBridgeSound()
    const voice = ctx.createOscillator(), amp = ctx.createGain(), level = amp.gain
    voice.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(4), Float32Array.of(0, 1, .18, .042)))
    const pitch = [59, 62, 64, 66, 69, 71][index]
    const whistle = index==='whistle'
    const phrase = whistle ? [[0,.26,83],[.42,.37,86]] : pitch ? [[0, .21, pitch]] : [[0, .15, 66], [.24, .15, 66], [.59, .52, 71]]
    const now = ctx.currentTime
    let end
    for (const [offset, duration, key] of phrase) {
      const at = now + offset
      end = at + duration
      const hz=440 * 2 ** ((key - 69) / 12)
      voice.frequency.setValueAtTime(whistle ? hz*.92 : hz, at)
      if(whistle){
        voice.frequency.exponentialRampToValueAtTime(hz,at+.047)
        voice.frequency.exponentialRampToValueAtTime(hz*.989,end)
      }
      level.setValueAtTime(0, at)
      level.linearRampToValueAtTime(whistle ? .082 : pitch ? .108 : .142, at + (whistle?.048:.012))
      level.linearRampToValueAtTime(.065, at + duration * .52)
      level.exponentialRampToValueAtTime(.0001, end)
    }
    bridgeSound = { voice, level }
    voice.onended = () => { if (bridgeSound?.voice === voice) bridgeSound = null }
    voice.connect(amp).connect(sfxBus)
    voice.start(now)
    voice.stop(end + .01)
  }

  // Helper: play a physical pre-synthesized acoustic buffer with clean filtering
  function playPool(pool, rate, gain, filterType = 'lowpass', freq = 2200, q = 1.0, rev = 0, delay = 0) {
    if (!ready() || !pool.length) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = pool[Math.floor(random() * pool.length)]
    src.playbackRate.value = rate
    const flt = ctx.createBiquadFilter()
    flt.type = filterType
    flt.frequency.value = freq
    flt.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, now)
    src.connect(flt).connect(g).connect(sfxBus)
    if (rev > 0) {
      const rg = ctx.createGain(); rg.gain.value = rev
      g.connect(rg).connect(reverbSend)
    }
    src.start(now)
  }

  // Helper: clean military cockpit RWR / HUD pulse (pure damped sine, short & dry — never cartoon sweep)
  function hudPing(freq, dur = 0.045, vol = 0.055, rev = 0.08, delay = 0) {
    if (!ready()) return
    const now = ctx.currentTime + delay
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq, now)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    o.connect(g).connect(sfxBus)
    if (rev > 0) {
      const rg = ctx.createGain(); rg.gain.value = rev
      g.connect(rg).connect(reverbSend)
    }
    o.start(now)
    o.stop(now + dur + 0.015)
  }

  // Helper: sub-acoustic pure pressure drop (< 85Hz sine ONLY — pure physical chest weight, zero tonal buzz)
  function subDrop(f0, f1, dur, vol, _type = 'sine', _dist = false, rev = 0, delay = 0) {
    if (!ready()) return
    const now = ctx.currentTime + delay
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(min(110, f0), now)
    o.frequency.exponentialRampToValueAtTime(max(18, min(90, f1)), now + dur)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    g.connect(sfxBus)
    o.connect(g)
    if (rev > 0) {
      const rg = ctx.createGain()
      rg.gain.value = rev
      g.connect(rg).connect(reverbSend)
    }
    o.start(now)
    o.stop(now + dur + 0.02)
  }

  // Helper: shaped filtered noise burst with optional hard saturation
  function noiseHit(dur, f0, f1, vol, filterType = 'bandpass', q = 1.2, dark = false, rev = 0, delay = 0, hard = false) {
    if (!ready()) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = dark ? darkNoiseBuf : noiseBuf
    const offset = random() * 1.1
    const flt = ctx.createBiquadFilter()
    flt.type = filterType
    flt.frequency.setValueAtTime(f0, now)
    flt.frequency.exponentialRampToValueAtTime(max(40, f1), now + dur)
    flt.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(vol, now + 0.0025)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    if (hard) {
      const ws = ctx.createWaveShaper()
      ws.curve = hardCurve
      src.connect(flt).connect(ws).connect(g)
    } else {
      src.connect(flt).connect(g)
    }
    g.connect(sfxBus)
    if (rev > 0) {
      const rg = ctx.createGain()
      rg.gain.value = rev
      g.connect(rg).connect(reverbSend)
    }
    src.start(now, offset, dur + 0.03)
  }

  // Helper: ballistic muzzle crack transient from snapBuf
  function ballisticSnap(dur, freq, vol, q = 0.9, rev = 0.2, delay = 0) {
    if (!ready()) return
    const now = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = snapBuf
    const flt = ctx.createBiquadFilter()
    flt.type = 'bandpass'
    flt.frequency.setValueAtTime(freq, now)
    flt.frequency.exponentialRampToValueAtTime(max(220, freq * 0.25), now + dur)
    flt.Q.value = q
    const ws = ctx.createWaveShaper()
    ws.curve = hardCurve
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    src.connect(flt).connect(ws).connect(g).connect(sfxBus)
    if (rev > 0) {
      const rg = ctx.createGain()
      rg.gain.value = rev
      g.connect(rg).connect(reverbSend)
    }
    src.start(now, 0, min(0.24, dur + 0.02))
  }

  // PTT military radio squelch click
  function squelchClick(open = true) {
    if (!ready()) return
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    const flt = ctx.createBiquadFilter()
    flt.type = 'bandpass'
    flt.frequency.value = open ? 2600 : 1900
    flt.Q.value = 2.8
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.065, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + (open ? 0.042 : 0.032))
    src.connect(flt).connect(g).connect(radioBus)
    src.start(now, random(), 0.05)

    const o = ctx.createOscillator(), og = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(open ? 1240 : 880, now)
    og.gain.setValueAtTime(0.02, now)
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)
    o.connect(og).connect(radioBus)
    o.start(now)
    o.stop(now + 0.032)
  }

  function playVoice(clipId) {
    if (scoreId) return 0
    if (!ctx) init()
    if (!ctx || muted) return 0
    const entry = COMMS_MAP[clipId]
    if (!entry) {
      squelchClick(true)
      return 0
    }
    const [startSec, durSec] = entry
    stopVoice()

    if (!commsBuffer) {
      loadComms().then(() => { if (commsBuffer && !muted) playVoice(clipId) })
      return durSec + 0.9
    }

    const now = ctx.currentTime
    squelchClick(true)

    // Smoothly duck SFX and BGM while commander speaks
    sfxBus.gain.cancelScheduledValues(now)
    sfxBus.gain.setTargetAtTime(0.64 * volSfx, now, 0.06)
    if (bgmBus && bgmEnabled) {
      bgmBus.gain.cancelScheduledValues(now)
      bgmBus.gain.setTargetAtTime(0.12 * volBgm, now, 0.08)
    }

    const st = ctx.createBufferSource()
    st.buffer = noiseBuf
    st.loop = true
    const stFlt = ctx.createBiquadFilter()
    stFlt.type = 'bandpass'
    stFlt.frequency.value = 2100
    stFlt.Q.value = 1.6
    const stGain = ctx.createGain()
    stGain.gain.setValueAtTime(0.006, now)
    st.connect(stFlt).connect(stGain).connect(radioBus)
    st.start(now, random())
    activeStatic = { src: st, gain: stGain }

    const src = ctx.createBufferSource()
    src.buffer = commsBuffer
    src.connect(radioBus)
    src.start(now + 0.045, startSec, durSec)
    activeVoice = src

    src.onended = () => {
      if (activeVoice === src) {
        activeVoice = null
        if (activeStatic) {
          try { activeStatic.src.stop() } catch {}
          activeStatic = null
        }
        if (ctx) {
          const tEnd = ctx.currentTime
          sfxBus.gain.cancelScheduledValues(tEnd)
          sfxBus.gain.setTargetAtTime(volSfx, tEnd, 0.18)
          if (bgmBus && bgmEnabled) {
            bgmBus.gain.cancelScheduledValues(tEnd)
            bgmBus.gain.setTargetAtTime(0.32 * volBgm, tEnd, 0.25)
          }
          squelchClick(false)
        }
      }
    }
    return durSec + 0.9
  }

  function stopVoice() {
    if (activeVoice) {
      const old = activeVoice
      activeVoice = null
      old.onended = null
      try { old.stop() } catch {}
    }
    if (activeStatic) {
      try { activeStatic.src.stop() } catch {}
      activeStatic = null
    }
    if (ctx && sfxBus) {
      sfxBus.gain.cancelScheduledValues(ctx.currentTime)
      sfxBus.gain.setTargetAtTime(volSfx, ctx.currentTime, 0.08)
      if (bgmBus && bgmEnabled) {
        bgmBus.gain.cancelScheduledValues(ctx.currentTime)
        bgmBus.gain.setTargetAtTime(0.32 * volBgm, ctx.currentTime, 0.12)
      }
    }
  }

  function updateEngine(speed, boost, activeNow, rainAmt = 0, nearWaterFall = 0, highIntensity = false) {
    if (!ctx) return
    const now = ctx.currentTime
    if (rainGain) {
      const ambLevel = muted ? 0 : Math.min(0.085, rainAmt * 0.055 + nearWaterFall * 0.045)
      rainGain.gain.setTargetAtTime(ambLevel, now, 0.22)
      rainFilter.frequency.setTargetAtTime(rainAmt > 0.3 ? 2100 : 1200, now, 0.25)
    }
    if (bgmBus && bgmEnabled && !activeVoice) {
      bgmBus.gain.setTargetAtTime(muted ? 0 : (highIntensity && !scoreId ? 0.42 : 0.32) * volBgm, now, 0.35)
    }
    // Dynamic Adaptive Combat Taiko / Sub-Percussion Pulse (clean muffled war-drum, ZERO raw sawtooth!)
    if (!scoreId && highIntensity && activeNow && bgmEnabled && !muted && !activeVoice && volBgm > 0.05) {
      if (now >= combatPulseNext) {
        combatPulseNext = max(now + 0.11, combatPulseNext + 0.234) // ~128 BPM eighth-note drive
        const st = combatStep++ % 8
        const bgGain = 0.045 * volBgm
        if (st === 0 || st === 4) {
          subDrop(74, 34, 0.16, bgGain * 1.4, 'sine', false, 0.06)
          playPool(hitBufs, 0.55, bgGain * 1.1, 'lowpass', 260, 0.9, 0.05)
        } else if (st === 6) {
          playPool(hitBufs, 0.72, bgGain * 0.75, 'lowpass', 340, 0.9, 0.04)
        }
      }
    } else {
      combatPulseNext = now + 0.15
    }
    if (!activeNow || muted) {
      engSubGain.gain.setTargetAtTime(0, now, 0.09)
      jetGain.gain.setTargetAtTime(0, now, 0.09)
      windGain.gain.setTargetAtTime(0, now, 0.09)
      wasBoosting = false
      return
    }
    if (boost && !wasBoosting) {
      // Fighter afterburner ignition thump + dark jet air rush
      playPool(hitBufs, 0.58, 0.34, 'lowpass', 380, 0.8, 0.10)
      subDrop(64, 28, 0.24, 0.22, 'sine', false, 0.10)
      noiseHit(0.28, 760, 190, 0.17, 'lowpass', 1.0, true, 0.12)
    }
    wasBoosting = boost

    const normSpd = min(1, speed / 78)
    const baseFreq = 42 + normSpd * 34 + (boost ? 14 : 0)
    engSub1.frequency.setTargetAtTime(baseFreq, now, 0.08)
    engSub2.frequency.setTargetAtTime(baseFreq * 1.018, now, 0.08)
    engSubFilter.frequency.setTargetAtTime(115 + normSpd * 180 + (boost ? 150 : 0), now, 0.08)
    engSubGain.gain.setTargetAtTime(0.05 + normSpd * 0.042 + (boost ? 0.032 : 0), now, 0.08)

    jetFilter.frequency.setTargetAtTime(240 + normSpd * 520 + (boost ? 480 : 0), now, 0.09)
    jetGain.gain.setTargetAtTime(0.028 + normSpd * 0.06 + (boost ? 0.07 : 0), now, 0.09)

    const windAmt = max(0, (normSpd - 0.25) / 0.75)
    windFilter.frequency.setTargetAtTime(950 + windAmt * 1400, now, 0.12)
    windGain.gain.setTargetAtTime(windAmt * windAmt * (boost ? 0.052 : 0.03), now, 0.12)
  }

  return {
    init,
    setInstanceScore,
    bridgeSignal,
    scorpion:scorpion.play,
    squid:squid.play,
    tug,
    creature(id,large,action){
      if(!ready())return
      const fall=action==='fall',call=action==='call'
      const fire=id==='forge',snow=id==='pass'
      const f=(fire?138:snow?1170:480)*(large?.58:1)
      const dur=(fall?.68:call?.79:.32)*(large?1:.71)
      const now=ctx.currentTime
      const volume=large?.076:.042
      noiseHit(dur,fire?550:1750,fire?123:440,volume*1.5,'bandpass',1.24,fire,.22)
      if(large)subDrop(93,32,dur,.081)
      for(const harmonic of [1,fire?1.51:snow?2.03:1.34]){
        const o=ctx.createOscillator(), g=ctx.createGain()
        o.type=fire?'triangle':'sine'
        const root=f*harmonic
        o.frequency.setValueAtTime(root,now)
        o.frequency.exponentialRampToValueAtTime(root*(fall?.76:call?1.68:1.18),now+dur*.44)
        o.frequency.exponentialRampToValueAtTime(root*(fall?.34:call?1.18:.62),now+dur)
        g.gain.setValueAtTime(.0001,now)
        g.gain.linearRampToValueAtTime(volume/harmonic,now+.054)
        g.gain.exponentialRampToValueAtTime(.0001,now+dur)
        o.connect(g).connect(sfxBus)
        o.start(now);o.stop(now+dur+.01)
      }
    },
    isMuted: () => muted,
    toggleMute() {
      muted = !muted
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volMaster, ctx.currentTime, 0.03)
      if (muted) { stopVoice(); scorpion.stop(); squid.stop(); stopTugs() }
      else if (bgmBuffer && !bgmSource && bgmEnabled) startBgm()
      return muted
    },
    toggleBgm() {
      bgmEnabled = !bgmEnabled
      if (bgmBus && ctx) bgmBus.gain.setTargetAtTime(bgmEnabled ? (activeVoice ? 0.12 : 0.32) * volBgm : 0, ctx.currentTime, 0.08)
      if (bgmEnabled && bgmBuffer && !bgmSource && !muted) startBgm()
      return bgmEnabled
    },
    setVolumes(v = {}) {
      if (typeof v.master === 'number') volMaster = max(0, min(1, v.master))
      if (typeof v.sfx === 'number') volSfx = max(0, min(1.5, v.sfx))
      if (typeof v.bgm === 'number') volBgm = max(0, min(1.5, v.bgm))
      if (typeof v.radio === 'number') volRadio = max(0, min(1.5, v.radio))
      if (!ctx) return
      const now = ctx.currentTime
      if (master && !muted) master.gain.setTargetAtTime(volMaster, now, 0.04)
      if (sfxBus) sfxBus.gain.setTargetAtTime((activeVoice ? 0.64 : 1) * volSfx, now, 0.04)
      if (bgmBus && bgmEnabled) bgmBus.gain.setTargetAtTime((activeVoice ? 0.12 : 0.32) * volBgm, now, 0.06)
      if (radioBus) radioBus.gain.setTargetAtTime(1.24 * volRadio, now, 0.04)
    },
    updateEngine,
    playVoice,
    squelch: squelchClick,
    // The same hatch signal is heard on the distress tape and at the bridge.
    // Ring the metal panel at three different frequencies through the radio.
    hatchSignal() {
      if (!ready() || scoreId) return
      const start = ctx.currentTime + .28
      for (const [offset, length] of [[0, .14], [.24, .14], [.63, .61]]) {
        const at = start + offset
        for (const [hz, gain] of [[164, .15], [389, .085], [957, .042]]) {
          const tap = ctx.createOscillator(), env = ctx.createGain()
          tap.frequency.setValueAtTime(hz * 1.06, at)
          tap.frequency.exponentialRampToValueAtTime(hz, at + .026)
          env.gain.setValueAtTime(0, at)
          env.gain.linearRampToValueAtTime(gain, at + .002)
          env.gain.exponentialRampToValueAtTime(.0001, at + length)
          tap.connect(env).connect(radioBus)
          tap.start(at)
          tap.stop(at + length + .005)
        }
      }
    },

    // =========================================================================
    // REALISTIC PHYSICAL BALLISTIC GUNSHOTS (Friedlander N-wave buffers, ZERO cartoon synth sweeps!)
    // =========================================================================
    shoot(weaponId) {
      if (!ready() || !gunBufs.length) return
      const now = ctx.currentTime
      const j = 0.94 + random() * 0.12
      const playBuf = (pool, rate, gain, lpHz, revAmt = 0.16, delay = 0) => {
        const src = ctx.createBufferSource()
        src.buffer = pool[Math.floor(random() * pool.length)]
        src.playbackRate.value = rate
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = lpHz
        const g = ctx.createGain()
        g.gain.setValueAtTime(gain, now + delay)
        src.connect(lp).connect(g).connect(sfxBus)
        if (revAmt > 0) {
          const rg = ctx.createGain(); rg.gain.value = revAmt
          g.connect(rg).connect(reverbSend)
        }
        src.start(now + delay)
      }

      if (weaponId === 'singularity') {
        // Gravitational Singularity Cannon: deep air-implosion heavy cannon thump + dark sub-pressure wave (no laser pew!)
        playBuf(heavyGunBufs, 0.58 * j, 0.72, 620, 0.34)
        noiseHit(0.24, 1500 * j, 180, 0.18, 'lowpass', 1.2, true, 0.26, 0.012)
        subDrop(58 * j, 24, 0.34, 0.32, 'sine', false, 0.28)
      } else if (weaponId === 'railgun') {
        // Hyper-Velocity Railgun: razor supersonic air-crack + booming heavy cannon report + deep canyon thunder
        playBuf(heavyGunBufs, 0.78 * j, 0.78, 3200, 0.42)
        ballisticSnap(0.055, 3600 * j, 0.26, 1.0, 0.30)
        noiseHit(0.04, 4800 * j, 1900, 0.14, 'bandpass', 2.2, false, 0.18, 0.002)
      } else if (weaponId === 'scatter') {
        // Heavy Twin-Drum Flak Autocannon: chest-thumping twin shotgun blast + dry metallic bolt/shell eject clack
        playBuf(heavyGunBufs, 0.90 * j, 0.74, 2100, 0.28)
        // Dry mechanical pump/shell clack 52ms after blast
        noiseHit(0.022, 3200 * j, 1850, 0.11, 'bandpass', 4.2, false, 0.03, 0.052)
      } else if (weaponId === 'solaris') {
        // Solaris Heavy Beam Cannon: thunderous low-mid thermal discharge + pressurized air rush (ZERO 860Hz laser pew!)
        playBuf(heavyGunBufs, 0.70 * j, 0.74, 1650, 0.36)
        noiseHit(0.22, 2200 * j, 340, 0.20, 'bandpass', 1.3, false, 0.30, 0.008)
        subDrop(64 * j, 30, 0.24, 0.28, 'sine', false, 0.25)
      } else if (weaponId === 'vulcan') {
        // Heavy Rotary Vulcan Minigun: tight rapid mechanical autocannon bark + dry bolt clatter
        playBuf(gunBufs, 1.18 * j, 0.48, 2250, 0.12)
        noiseHit(0.012, 3100 * j, 1750, 0.09, 'bandpass', 4.0)
      } else {
        // High-Caliber Tactical Assault Rifle: authentic dry ballistic muzzle report + crisp mechanical bolt action
        playBuf(gunBufs, 1.03 * j, 0.56, 2600, 0.18)
        noiseHit(0.015, 2900 * j, 1650, 0.10, 'bandpass', 3.8, false, 0.02, 0.005)
      }
    },

    // =========================================================================
    // 3-STAGE MELEE COMBO SLASHES (Physical air-cleave + heated blade whoosh — ZERO synth swoop!)
    // =========================================================================
    bladeSlash(stage = 0) {
      if (!ready()) return
      const j = 0.94 + random() * 0.12
      if (stage === 2) {
        // 360° Heavy Cyclone Cleave: deep pressurized air shear + sub air displacement
        subDrop(68 * j, 28, 0.34, 0.28, 'sine', false, 0.24)
        noiseHit(0.40, 2400 * j, 240, 0.28, 'bandpass', 1.4, true, 0.30)
        noiseHit(0.22, 3800 * j, 950, 0.14, 'bandpass', 2.0, false, 0.18, 0.03)
      } else if (stage === 1) {
        // Reverse Cross-Slash: wide crisp air-tear
        subDrop(72 * j, 34, 0.22, 0.20, 'sine', false, 0.14)
        noiseHit(0.28, 2600 * j, 360, 0.24, 'bandpass', 1.5, true, 0.20)
        noiseHit(0.11, 4100 * j, 1400, 0.11, 'bandpass', 2.2, false, 0.12, 0.02)
      } else {
        // Stage 1 Diagonal Cleave: tight sharp blade whip
        subDrop(76 * j, 38, 0.18, 0.16, 'sine', false, 0.12)
        noiseHit(0.24, 2200 * j, 340, 0.22, 'bandpass', 1.6, true, 0.16)
      }
    },

    // Blade Parry (hardened steel-on-steel impact CLANG)
    parry() {
      if (!ready()) return
      playPool(hitBufs, 1.35, 0.56, 'bandpass', 2100, 2.2, 0.28)
      playPool(hitBufs, 0.85, 0.44, 'lowpass', 900, 1.0, 0.20)
      noiseHit(0.16, 4400, 1600, 0.18, 'bandpass', 4.5, false, 0.30)
      subDrop(74, 34, 0.18, 0.24, 'sine', false, 0.18)
    },

    // =========================================================================
    // VISCERAL PHYSICAL ARMOR HIT FEEDBACK (Dry ballistic thuds — ZERO cartoon bops!)
    // =========================================================================
    hitEnemy(kind = 'armor') {
      if (!ready() || !hitBufs.length) return
      const now = ctx.currentTime
      const j = 0.93 + random() * 0.14
      const src = ctx.createBufferSource()
      src.buffer = hitBufs[Math.floor(random() * hitBufs.length)]
      const f = ctx.createBiquadFilter()
      const g = ctx.createGain()
      if (kind === 'creature') {
        src.playbackRate.value = .62*j
        f.type='lowpass'; f.frequency.value=826*j; f.Q.value=1.1
        g.gain.setValueAtTime(.29,now)
        src.connect(f).connect(g).connect(sfxBus)
        src.start(now)
      } else if (kind === 'shield') {
        // Dry electrostatic barrier deflection thud
        src.playbackRate.value = 1.32 * j
        f.type = 'bandpass'; f.frequency.value = 1350 * j; f.Q.value = 1.4
        g.gain.setValueAtTime(0.38, now)
        src.connect(f).connect(g).connect(sfxBus)
        src.start(now)
        noiseHit(0.055, 2400 * j, 780, 0.11, 'bandpass', 2.4, false, 0.08)
      } else if (kind === 'melee') {
        // Heavy steel-on-steel armor cleave + damped metallic shear
        src.playbackRate.value = 0.78 * j
        f.type = 'lowpass'; f.frequency.value = 1850
        g.gain.setValueAtTime(0.58, now)
        src.connect(f).connect(g).connect(sfxBus)
        src.start(now)
        noiseHit(0.085, 2600 * j, 740, 0.15, 'bandpass', 1.8, false, 0.14, 0.01)
      } else {
        // Dry metallic armor penetration thud + subtle tactical hitmarker click
        src.playbackRate.value = 1.08 * j
        f.type = 'lowpass'; f.frequency.value = 2100
        g.gain.setValueAtTime(0.42, now)
        src.connect(f).connect(g).connect(sfxBus)
        src.start(now)
        noiseHit(0.012, 3400 * j, 2200, 0.09, 'bandpass', 3.4)
      }
    },

    // Shield break (pressurized barrier discharge + crisp shatter)
    shieldBreak() {
      if (!ready()) return
      playPool(hitBufs, 0.75, 0.56, 'lowpass', 1400, 1.0, 0.30)
      noiseHit(0.28, 3800, 620, 0.22, 'bandpass', 1.8, false, 0.35)
      subDrop(76, 26, 0.32, 0.30, 'sine', false, 0.30)
    },

    // =========================================================================
    // CLEAN, DEEP STEREO PHYSICAL EXPLOSION (Warm chest punch + rolling fireball, zero static hiss!)
    // =========================================================================
    explode(scale = 1, kind = 'normal', pan = 0) {
      if (!ready() || !explBufs.length) return
      const now = ctx.currentTime
      const elapsed = now - lastExplodeTime
      const isSecondary = elapsed < 0.18
      const isMissile = kind === 'missile'
      const big = scale > 1.3 && !isSecondary
      const s = min(1.65, max(0.75, scale))
      const buf = explBufs[Math.floor(random() * explBufs.length)]
      const clampedPan = max(-0.85, min(0.85, pan || 0))
      const dest = (typeof ctx.createStereoPanner === 'function' && Math.abs(clampedPan) > 0.04)
        ? (() => { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(clampedPan, now); p.connect(sfxBus); return p })()
        : sfxBus

      if (isSecondary) {
        // Rapid salvo secondary impact: warm low-passed muffled thump layered cleanly without static clutter
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.playbackRate.value = 1.05 + random() * 0.18
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 780
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.24 * s, now)
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65)
        src.connect(lp).connect(g).connect(dest)
        src.start(now + random() * 0.015, 0, 0.7)
        return
      }
      lastExplodeTime = now

      // Primary stereo deep rolling fireball detonation
      const src = ctx.createBufferSource()
      src.buffer = buf
      const baseRate = big ? 0.78 : isMissile ? 1.02 : 0.92
      src.playbackRate.value = baseRate * (0.94 + random() * 0.12)

      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = big ? 1350 : 1750

      const g = ctx.createGain()
      g.gain.setValueAtTime(min(0.92, (big ? 0.86 : isMissile ? 0.68 : 0.76) * s), now)
      src.connect(lp).connect(g).connect(dest)

      const rg = ctx.createGain()
      rg.gain.value = big ? 0.48 : 0.34
      g.connect(rg).connect(reverbSend)
      src.start(now)

      // For massive kills (Boss / Relay), add an offset deep low-passed seismic tail
      if (big) {
        const src2 = ctx.createBufferSource()
        src2.buffer = explBufs[(Math.floor(random() * explBufs.length) + 1) % explBufs.length]
        src2.playbackRate.value = 0.66 + random() * 0.06
        const lp2 = ctx.createBiquadFilter()
        lp2.type = 'lowpass'
        lp2.frequency.value = 420
        const g2 = ctx.createGain()
        g2.gain.setValueAtTime(0.46, now + 0.07)
        src2.connect(lp2).connect(g2).connect(dest)
        src2.start(now + 0.07)
      }
    },

    // Steel/Thermal Blade Unsheathe ('2' Blade Mode — crisp metal draw + thermal hiss, ZERO synth sweep)
    bladeDraw() {
      if (!ready()) return
      playPool(hitBufs, 1.45, 0.30, 'bandpass', 2400, 2.5, 0.16)
      noiseHit(0.24, 1600, 4200, 0.16, 'bandpass', 2.2, false, 0.22)
      noiseHit(0.06, 3600, 2200, 0.12, 'bandpass', 3.8, false, 0.10, 0.04)
    },

    // Two-handed tactical rifle un-sling & mechanical bolt rack ('1' Gun Mode)
    gunDraw() {
      if (!ready()) return
      playPool(hitBufs, 1.38, 0.32, 'bandpass', 1800, 1.8, 0.06)
      noiseHit(0.032, 3400, 1750, 0.14, 'bandpass', 3.6)
      noiseHit(0.042, 4200, 2100, 0.15, 'bandpass', 3.8, false, 0.04, 0.085)
    },

    // =========================================================================
    // SHOULDER HOMING MISSILE SALVO LAUNCH (Pneumatic pod latch + real rocket ignitions)
    // =========================================================================
    missileLaunch(count = 6) {
      if (!ready()) return
      // Pneumatic shoulder pod door release clunk
      playPool(hitBufs, 0.85, 0.42, 'lowpass', 1100, 1.0, 0.10)
      noiseHit(0.045, 2000, 620, 0.16, 'bandpass', 1.8, false, 0.08)
      // Staggered solid-fuel rocket whooshes (ZERO triangle boops!)
      const n = min(6, count)
      for (let i = 0; i < n; i++) {
        const d = i * 0.055
        const j = 0.92 + random() * 0.16
        playPool(gunBufs, 1.35 * j, 0.22, 'lowpass', 950, 0.9, 0.12, d)
        noiseHit(0.30, 520 * j, 2400 * j, 0.17, 'bandpass', 1.4, true, 0.22, d)
      }
    },

    // Boss shielded ricochet (dry damped metallic deflect)
    blockedHit() {
      if (!ready() || !hitBufs.length) return
      const now = ctx.currentTime
      const src = ctx.createBufferSource()
      src.buffer = hitBufs[Math.floor(random() * hitBufs.length)]
      src.playbackRate.value = 1.24 + random() * 0.14
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 2.0
      const g = ctx.createGain(); g.gain.setValueAtTime(0.36, now)
      src.connect(bp).connect(g).connect(sfxBus)
      src.start(now)
    },

    // =========================================================================
    // REALISTIC PLAYER COCKPIT HULL IMPACT (Heavy muffled titanium thud + chassis rattle — ZERO cartoon beeps!)
    // =========================================================================
    playerHit() {
      if (!ready() || !hitBufs.length) return
      const now = ctx.currentTime
      const j = 0.94 + random() * 0.12
      // Muffled heavy interior titanium bulkhead thud
      const src = ctx.createBufferSource()
      src.buffer = hitBufs[Math.floor(random() * hitBufs.length)]
      src.playbackRate.value = 0.64 * j
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.value = 560
      const g = ctx.createGain(); g.gain.setValueAtTime(0.68, now)
      src.connect(lp).connect(g).connect(sfxBus)
      src.start(now)
      // Sub-acoustic hull shock jolt (pure sine < 68Hz, zero buzz)
      subDrop(66 * j, 28, 0.16, 0.30, 'sine', false, 0.08)
      // Brief damped steel bulkhead rattle
      noiseHit(0.065, 1350 * j, 460, 0.14, 'bandpass', 2.2, false, 0.04, 0.012)
    },

    // Pneumatic RCS thruster dodge burst (clean jet puff + low air thump)
    dodge() {
      if (!ready()) return
      playPool(hitBufs, 0.65, 0.34, 'lowpass', 480, 0.9, 0.08)
      noiseHit(0.24, 1550, 340, 0.18, 'bandpass', 1.2, true, 0.12)
    },

    // Rock collision or water skim (physical hull thud / water splash)
    impact(wet, force) {
      if (!ready()) return
      if (wet) {
        noiseHit(0.16 + force * 0.14, 2200, 480, 0.10 + force * 0.15, 'bandpass', 0.9, false, 0.12)
      } else {
        playPool(hitBufs, 0.62, min(0.68, 0.28 + force * 0.38), 'lowpass', 620, 0.9, 0.08)
        noiseHit(0.10 + force * 0.1, 950, 190, 0.08 + force * 0.14, 'lowpass', 1.1, true)
      }
    },

    // Mechanical magazine eject (start of reload)
    reloadStart() {
      if (!ready()) return
      noiseHit(0.025, 3400, 1800, 0.12, 'bandpass', 3.6)
      playPool(hitBufs, 1.45, 0.24, 'bandpass', 1400, 1.8, 0.03, 0.035)
    },

    // Mechanical magazine slap-in & steel bolt rack (end of reload — ZERO cartoon pitch sweep)
    reload() {
      if (!ready()) return
      playPool(hitBufs, 1.15, 0.34, 'lowpass', 1400, 1.0, 0.04)
      noiseHit(0.028, 3200, 1650, 0.13, 'bandpass', 3.6, false, 0.03, 0.08)
      noiseHit(0.036, 4000, 2100, 0.14, 'bandpass', 4.0, false, 0.04, 0.125)
    },

    // Recon pulse radar sweep (deep sonar pulse + air band)
    scan() {
      if (!ready()) return
      subDrop(86, 48, 0.38, 0.20, 'sine', false, 0.30)
      noiseHit(0.36, 380, 1850, 0.09, 'bandpass', 2.4, false, 0.24)
    },

    // Relay tower destroyed + deep structural collapse
    relayClear() {
      if (!ready()) return
      this.explode(1.55)
      noiseHit(0.75, 520, 85, 0.24, 'lowpass', 1.4, true, 0.45, 0.08)
    },

    // Physical mineral / quartz rock shatter (ZERO triangle chimes)
    crystalHit(broke = false) {
      if (!ready()) return
      if (broke) {
        playPool(hitBufs, 1.12, 0.48, 'lowpass', 1800, 1.0, 0.22)
        noiseHit(0.24, 4800, 1300, 0.18, 'bandpass', 2.2, false, 0.28)
      } else {
        playPool(hitBufs, 1.38, 0.32, 'bandpass', 2200, 1.8, 0.10)
        noiseHit(0.06, 4200, 1900, 0.11, 'bandpass', 2.6, false, 0.10)
      }
    },

    // Black-box / supply cache mechanical latch & muted cockpit confirm
    pickup() {
      if (!ready()) return
      playPool(hitBufs, 1.35, 0.28, 'bandpass', 1900, 2.0, 0.06)
      hudPing(680, 0.055, 0.05, 0.10, 0.04)
      hudPing(920, 0.08, 0.045, 0.12, 0.10)
    },

    // Thermal updraft ring rush (pure roaring wind stream)
    updraft() {
      if (!ready()) return
      noiseHit(0.46, 260, 1650, 0.22, 'bandpass', 1.2, true, 0.22)
      subDrop(68, 42, 0.26, 0.16, 'sine', false, 0.16)
    },

    // Mechanical weapon switch / hangar / fast travel (crisp dry switchgear)
    weaponSwitch() {
      if (!ready()) return
      playPool(hitBufs, 1.42, 0.26, 'bandpass', 1750, 2.2, 0.04)
      noiseHit(0.024, 3400, 1800, 0.11, 'bandpass', 3.4)
    },
    upgrade() {
      if (!ready()) return
      playPool(hitBufs, 1.05, 0.32, 'lowpass', 1300, 1.0, 0.10)
      noiseHit(0.045, 2400, 1100, 0.10, 'bandpass', 2.2, false, 0.08, 0.04)
      hudPing(760, 0.08, 0.05, 0.14, 0.06)
    },
    fastTravel() {
      if (!ready()) return
      noiseHit(0.48, 300, 2400, 0.22, 'bandpass', 1.4, true, 0.32)
      subDrop(78, 32, 0.36, 0.24, 'sine', false, 0.25)
    },
    overload() {
      if (!ready()) return
      this.explode(1.3)
      noiseHit(0.70, 380, 62, 0.28, 'lowpass', 1.4, true, 0.35, 0.04)
    },
    // Overdrive Aether Burst Activation Surge (KeyV — turbine surge + sonic shock)
    overdrive() {
      if (!ready()) return
      playPool(heavyGunBufs, 0.62, 0.62, 'lowpass', 950, 1.0, 0.32)
      subDrop(76, 26, 0.48, 0.36, 'sine', false, 0.36)
      noiseHit(0.55, 420, 3200, 0.24, 'bandpass', 1.3, true, 0.38)
    },
    // Fighter-Jet RWR Sniper Lock Warning (crisp military radar pip, never cartoon bird chirp)
    sniperWarn() {
      if (!ready()) return
      hudPing(1380, 0.042, 0.06, 0.08, 0)
      hudPing(1380, 0.042, 0.055, 0.08, 0.09)
    },
    // Boss Orbital Laser Sweep Roar (deep low-passed thermal jet roar, ZERO sawtooth buzz)
    bossLaser() {
      if (!ready()) return
      subDrop(66, 30, 1.25, 0.34, 'sine', false, 0.45)
      noiseHit(1.35, 1150, 340, 0.28, 'lowpass', 1.3, true, 0.48)
    },
    // Ring Trial Checkpoint Confirmation (clean restrained military HUD ping)
    trialRing(idx = 0, precise = false) {
      if (!ready()) return
      const freq = 520 * pow(1.06, min(12, idx))
      hudPing(freq, 0.09, 0.075, 0.16)
      if (precise) hudPing(freq * 1.5, 0.105, 0.052, 0.14, 0.055)
      noiseHit(0.06, 2200, 900, 0.08, 'bandpass', 1.6, false, 0.10)
    },
    // Bounty / Trial Completion (warm restrained military mission-clear chord, ZERO 8-bit triangle arpeggio)
    fanfare() {
      if (!ready()) return
      playPool(hitBufs, 0.72, 0.30, 'lowpass', 720, 1.0, 0.22)
      hudPing(440, 0.24, 0.065, 0.28, 0.02)
      hudPing(659, 0.30, 0.065, 0.32, 0.12)
      hudPing(880, 0.44, 0.060, 0.36, 0.24)
    },
    // Storm Night Distant Rolling Thunder (uses clean low-passed physical explosion rumble!)
    thunder() {
      if (!ready()) return
      playPool(explBufs, 0.56 + random() * 0.08, 0.52, 'lowpass', 360, 0.8, 0.55)
    },
    // AI Wingman Coordinated Strike Ack + Twin Rocket Salvo
    wingmanStrike() {
      if (!ready()) return
      hudPing(780, 0.05, 0.055, 0.10, 0)
      hudPing(1040, 0.065, 0.05, 0.12, 0.07)
      for (let i = 0; i < 4; i++) {
        noiseHit(0.24, 680, 2200, 0.13, 'bandpass', 1.4, true, 0.20, 0.12 + i * 0.06)
      }
    },
    // Sub-Boss / Titan Deep Naval Foghorn / Sub-Acoustic Warning
    subBossAlert() {
      if (!ready()) return
      subDrop(64, 46, 0.75, 0.34, 'sine', false, 0.52)
      noiseHit(0.65, 360, 110, 0.24, 'lowpass', 1.5, true, 0.46, 0.03)
    },
    // Mastery Achievement / Medal Unlock (restrained clean cockpit chime)
    medalUnlock() {
      if (!ready()) return
      hudPing(659, 0.14, 0.06, 0.22, 0)
      hudPing(987, 0.28, 0.06, 0.28, 0.11)
    },
    // Crisp Tactical Hangar UI Click (pure mechanical micro-switch, ZERO triangle beep)
    uiClick(high = false) {
      if (!ready()) return
      noiseHit(0.016, high ? 3400 : 2200, 1200, 0.07, 'bandpass', 3.4)
    },
    // Real-time Bullet-Time / Kill-Cam Underwater Low-Pass Filter Sweep
    setTimeWarp(amount = 0) {
      if (!ctx || !timeFilter) return
      const now = ctx.currentTime
      const a = max(0, min(1, amount))
      const targetFreq = 20000 * pow(0.038, a) // 20kHz -> ~760Hz
      timeFilter.frequency.setTargetAtTime(targetFreq, now, a > 0.1 ? 0.04 : 0.14)
    },
    // Carrier Electromagnetic Catapult Launch Sequence (hydraulic clamps + turbine spool + afterburner boom)
    catapultLaunch() {
      if (!ready()) return
      // 1) Hydraulic rail clamps disengage
      playPool(hitBufs, 0.82, 0.48, 'lowpass', 1200, 1.0, 0.16)
      noiseHit(0.08, 2200, 680, 0.18, 'bandpass', 2.2, false, 0.12)
      // 2) Steam/rail turbine spool up
      noiseHit(0.62, 520, 2800, 0.18, 'bandpass', 1.6, true, 0.28, 0.12)
      // 3) Catapult release & full afterburner boom!
      playPool(heavyGunBufs, 0.65, 0.68, 'lowpass', 1100, 1.0, 0.36, 0.72)
      subDrop(74, 24, 0.65, 0.40, 'sine', false, 0.45, 0.72)
      noiseHit(0.95, 1450, 220, 0.30, 'lowpass', 1.0, true, 0.40, 0.74)
    },
    // Perfect Dodge Bullet-Time Activation (deep sub-bass time drop + pressurized air intake, ZERO cartoon glide)
    perfectDodge() {
      if (!ready()) return
      subDrop(82, 24, 0.48, 0.42, 'sine', false, 0.38)
      noiseHit(0.30, 2400, 320, 0.22, 'bandpass', 1.6, true, 0.32)
      playPool(hitBufs, 0.72, 0.36, 'lowpass', 820, 1.0, 0.24)
    },
    // Interactive [F] Execution Twin-Cleave Finisher
    executeCleave() {
      if (!ready()) return
      noiseHit(0.16, 3600, 950, 0.22, 'bandpass', 1.8, false, 0.24, 0.0)
      playPool(hitBufs, 0.82, 0.56, 'lowpass', 1650, 1.0, 0.26, 0.08)
      playPool(hitBufs, 0.70, 0.58, 'lowpass', 1500, 1.0, 0.30, 0.19)
      noiseHit(0.32, 2400, 420, 0.24, 'bandpass', 1.4, true, 0.34, 0.19)
      this.explode(1.12, 'normal')
    },
    // Hold-[E] Multi-Lock Missile Targeting RWR Tick (crisp military radar lock pip)
    lockBeep(idx = 0) {
      if (!ready()) return
      const f = 920 * pow(1.07, min(8, idx))
      hudPing(f, 0.036, 0.055, 0.08)
      noiseHit(0.015, 3600, 2200, 0.045, 'bandpass', 3.8)
    },
    // Mach Sonic Boom Vapor Cone Crack (authentic double-shock pressure boom)
    sonicBoom() {
      if (!ready()) return
      playPool(heavyGunBufs, 0.64, 0.62, 'lowpass', 1200, 0.9, 0.32)
      subDrop(68, 24, 0.34, 0.30, 'sine', false, 0.30)
    },
    // Crisp Optical ADS Zoom Servo Click (RMB — pure mechanical lens click)
    adsClick(enter = true) {
      if (!ready()) return
      noiseHit(0.020, enter ? 3200 : 2100, enter ? 1600 : 950, 0.065, 'bandpass', 3.6)
    },
    // Player Energy Shield Absorb (clean damped low-mid absorption thump — ZERO cartoon triangle boing!)
    shieldHit() {
      if (!ready() || !hitBufs.length) return
      const now = ctx.currentTime
      const j = 0.94 + random() * 0.12
      const src = ctx.createBufferSource()
      src.buffer = hitBufs[Math.floor(random() * hitBufs.length)]
      src.playbackRate.value = 0.92 * j
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.value = 920
      const g = ctx.createGain(); g.gain.setValueAtTime(0.46, now)
      src.connect(lp).connect(g).connect(sfxBus)
      src.start(now)
      noiseHit(0.055, 1650 * j, 580, 0.12, 'bandpass', 2.0, false, 0.10)
    },
    shieldBreakPlayer() {
      if (!ready()) return
      playPool(hitBufs, 0.62, 0.56, 'lowpass', 950, 1.0, 0.28)
      noiseHit(0.28, 3400, 380, 0.24, 'bandpass', 1.4, true, 0.32)
      subDrop(68, 26, 0.32, 0.30, 'sine', false, 0.28)
    },
    shieldRecharge() {
      if (!ready()) return
      noiseHit(0.22, 650, 2200, 0.10, 'bandpass', 1.8, false, 0.16)
      hudPing(720, 0.08, 0.045, 0.14, 0.06)
    },
    // Crescent Blade Air-Shear Wave Launch (ZERO sawtooth laser sweep)
    slashWave() {
      if (!ready()) return
      noiseHit(0.28, 3200, 580, 0.24, 'bandpass', 1.5, true, 0.30)
      subDrop(74, 30, 0.22, 0.22, 'sine', false, 0.24)
    },
    // Dynamic Contract Complete & Orbital Supply Drop
    contractComplete() {
      if (!ready()) return
      hudPing(587, 0.12, 0.055, 0.18, 0)
      hudPing(880, 0.22, 0.055, 0.24, 0.10)
    },
    supplyDrop() {
      if (!ready()) return
      noiseHit(0.40, 1500, 260, 0.20, 'lowpass', 1.2, true, 0.28)
      subDrop(72, 30, 0.26, 0.22, 'sine', false, 0.22)
    },
    // Skyark Orbital Cannon Lock + Stratosphere Beam Detonation
    orbitalLock() {
      if (!ready()) return
      noiseHit(0.85, 480, 2600, 0.20, 'bandpass', 1.5, true, 0.34)
      subDrop(62, 34, 0.75, 0.22, 'sine', false, 0.34)
      hudPing(1180, 0.07, 0.06, 0.18, 0.72)
    },
    orbitalImpact() {
      if (!ready()) return
      this.explode(1.75, 'normal')
      subDrop(58, 20, 1.35, 0.44, 'sine', false, 0.55)
    },
    // Relay Hack Data-Link Pulse (clean dry telemetry tick)
    hackTick(prog = 0) {
      if (!ready()) return
      hudPing(640 + prog * 480, 0.032, 0.05, 0.08)
    },
    staggerBreak() {
      if (!ready()) return
      playPool(heavyGunBufs, 0.86, 0.58, 'lowpass', 1800, 1.0, 0.30)
      playPool(hitBufs, 1.25, 0.42, 'bandpass', 2200, 2.0, 0.24, 0.02)
      subDrop(72, 26, 0.28, 0.30, 'sine', false, 0.28)
    },
    // Tactile Kill-Confirm Tick (crisp Battlefield/Armored-Core metallic confirm, ZERO cartoon slide!)
    killConfirm(streak = 1) {
      if (!ready()) return
      const pitch = pow(1.04, min(6, max(0, streak - 1)))
      playPool(hitBufs, 1.48 * pitch, 0.34, 'bandpass', 2400 * pitch, 2.4, 0.14)
      hudPing(980 * pitch, 0.055, 0.05, 0.16, 0.025)
    },
    // Active Reload Perfect Sweet-Spot vs Jam (pure mechanical bolt action)
    activeReload(success = true) {
      if (!ready()) return
      if (success) {
        playPool(hitBufs, 1.32, 0.36, 'bandpass', 2100, 2.0, 0.10)
        noiseHit(0.03, 3800, 2000, 0.12, 'bandpass', 3.4, false, 0.06, 0.04)
        hudPing(880, 0.065, 0.05, 0.14, 0.05)
      } else {
        playPool(hitBufs, 0.72, 0.36, 'lowpass', 720, 1.4, 0.06)
        noiseHit(0.05, 1400, 480, 0.14, 'bandpass', 2.0)
      }
    },
    // Singularity Gravity Vortex Implosion Boom
    vortexImplode() {
      if (!ready()) return
      noiseHit(0.22, 1600, 280, 0.22, 'lowpass', 1.2, true, 0.32)
      playPool(explBufs, 0.74, 0.68, 'lowpass', 950, 0.9, 0.42, 0.16)
      subDrop(64, 20, 0.80, 0.42, 'sine', false, 0.48, 0.16)
    },
    // Anti-Missile Thermal Flare Countermeasure Dispenser (Battlefield-style staggered pops + thermal sizzle)
    chaffPop() {
      if (!ready()) return
      for (let i = 0; i < 4; i++) {
        const d = i * 0.045
        playPool(gunBufs, 1.32 + i * 0.08, 0.34, 'lowpass', 1550, 0.9, 0.14, d)
        noiseHit(0.18, 5200, 1400, 0.14, 'bandpass', 2.0, false, 0.22, d)
      }
      subDrop(145, 52, 0.18, 0.20, 'triangle', true, 0.16)
    },
    // Fighter-Jet RWR Missile Lock / Incoming Warning Tone (Battlefield / Ace Combat style)
    rwrBeep(urgent = false) {
      if (!ready()) return
      if (urgent) {
        subDrop(1880, 2240, 0.052, 0.12, 'square', false, 0.04)
        subDrop(2240, 1880, 0.052, 0.10, 'triangle', false, 0.04, 0.055)
      } else {
        subDrop(1320, 1340, 0.075, 0.095, 'triangle', false, 0.05)
      }
    },
  }
}
