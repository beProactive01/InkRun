import { RELOAD_START, RELOAD_END, quickReloadReady } from './combat.js'

// Iconic Floating Mecha Telemetry HUD (evolved from v5's angled comic-mecha console)
// Combines the signature floating HP/Magazine/Energy/Radar cluster with clean modern layout,
// dynamic ADS reticle, contextual radio banner, and AAA tactical overlays.
const black = '#080b10', paper = '#fff9ec', ice = '#92deef', amber = '#ffbb59', pink = '#e22a67'
const plate = '#11212fe8', blue = '#42d7f6'

const STYLE_TIERS = [
  { min: 0,   grade: 'D',   label: 'CALIBRATING', col: '#92deef', bonus: 0 },
  { min: 20,  grade: 'C',   label: 'ENGAGED',     col: '#5ef2ff', bonus: 10 },
  { min: 45,  grade: 'B',   label: 'BRISK ACE',   col: '#9eff78', bonus: 20 },
  { min: 75,  grade: 'A',   label: 'AERIAL PRO',  col: '#ffcf33', bonus: 35 },
  { min: 115, grade: 'S',   label: 'SAVAGE',      col: '#ff8828', bonus: 50 },
  { min: 165, grade: 'SS',  label: 'SKYSTORM',    col: '#ff2e68', bonus: 65 },
  { min: 220, grade: 'SSS', label: 'TEMPEST GOD', col: '#ff52e8', bonus: 80 },
]

export function getStyleTier(score = 0) {
  let out = STYLE_TIERS[0]
  for (const st of STYLE_TIERS) if (score >= st.min) out = st
  return out
}

export function cockpit(c, w, h, data) {
  const {
    hp, maxHp = 1350, shield = 0, maxShield = 340, shieldRegening = false,
    en, maxEn = 100, mag, reserve, loading, reloadTime = 1.0,
    boost, roll = 0, slash, slashCombo = 0, speed, height, yaw, distance, bearing, remaining = 0,
    locked, shotKick = 0, aim = 0, muted = false,
    region, radioText, relaysCleared = 0, relaysTotal = 4,
    weaponName = 'ARC // PULSE', nearHub = false, radarBlips = [],
    missileCool = 0, combatMode = 'gun', activeSlot = 1, slot1Label = 'PULSE', slot2Label = 'PHASE BLADE', missionPhase = 1,
    bossHpPct = 1, bossAlive = true, bossPhase = 1,
    overdriveCharge = 0, overdriveTime = 0, overdriveMax = 10, styleScore = 0,
    activeChapter = null, operation = null, activeTrial = null, activeBounty = null, activeArena = null, activeWorldEvent = null,
    activeBossInfo = null, wingCool = 0, wingActive = true, orbitalCool = 0,
    frameTag = '', activeContractText = '', weatherLabel = '',
    offscreenArrows = [], sniperWarning = false, hackInfo = null,
    hitMark = null, damageArcs = [], killFeed = [],
    activeReloadFail = false, overchargedMag = false, gamepadOn = false,
    buildArchetype = '', activeBuffs = [],
    paintedLocks = [], execPrompt = null, bulletTime = 0, cineBars = false,
    rwrLocking = 0, incomingMissiles = [], flareCool = 0,
  } = data

  if (cineBars) return

  c.save()
  const scale = Math.min(w / 2720, h / 1530)
  c.scale(scale, scale)
  const W = w / scale, H = h / scale, X = W / 2

  const path = (a, close = true) => {
    c.beginPath(); c.moveTo(a[0], a[1])
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
    if (close) c.closePath()
  }
  const stroke = (color, width = 5) => { c.lineWidth = width; c.strokeStyle = color; c.stroke() }
  const shape = (a, fill, outline = black, b = 4) => { path(a); c.fillStyle = fill; c.fill(); if (b) stroke(outline, b) }
  const line = (a, col, width = 4) => { path(a, false); stroke(col, width) }
  const pill = (x, y, rw, rh, fill = plate, outline = black, bw = 3) => {
    c.beginPath(); c.roundRect(x, y, rw, rh, 7)
    c.fillStyle = fill; c.fill()
    if (bw) stroke(outline, bw)
  }
  function text(str, x, y, size, col = paper, align = 'left', border = 6, maxWidth = 2200, italic = false) {
    c.save()
    c.fillStyle = col; c.strokeStyle = black; c.lineWidth = border; c.lineJoin = 'round'
    c.font = (italic ? 'italic ' : '') + '1000 ' + size + 'px Arial, "PingFang SC", sans-serif'
    c.textAlign = align
    if (border) c.strokeText(str, x, y, maxWidth)
    c.fillText(str, x, y, maxWidth)
    c.restore()
  }
  const arc = (x, y, r, a, b, col, width = 5) => { c.beginPath(); c.arc(x, y, r, a, b); stroke(col, width) }
  const circle = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill() }
  const diamond = (x, y, r, color, outline = black, b = 4) => shape([x - r, y, x, y - r, x + r, y, x, y + r], color, outline, b)
  const gradient = (x, d, a, b) => { const g = c.createLinearGradient(x, 0, x + d, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g }
  function halftone(x, y, rw, rh) {
    c.save(); c.clip()
    c.fillStyle = '#0003'
    for (let i = 0; i < rw; i += 10) for (let j = 0; j < rh; j += 10) c.fillRect(x + i + (j % 20 ? 5 : 0), y + j, 3.6, 3.6)
    c.restore()
  }
  c.lineJoin = 'miter'

  // =========================================================================
  // 1. TOP-LEFT: Compact Angled Sector + Objective Plate (v5 signature style)
  // =========================================================================
  let objShort = ''
  let objCol = amber
  if (operation) {
    objShort = operation.task
    objCol = operation.color
  } else if (activeArena) {
    const rem = activeArena.squad.filter(f => f.o.visible).length
    const mode = activeArena.isGauntlet ? '连战' : '守卫战'
    objShort = activeArena.intermission > 0
      ? `${mode} W${activeArena.wave} 完成 · ${activeArena.intermission.toFixed(1)}s`
      : `${mode} W${activeArena.wave} · 剩余 ${rem}`
    objCol = pink
  } else if (activeTrial) {
    objShort = activeTrial.nextIdx ? `竞速 ${activeTrial.nextIdx}/${activeTrial.course.rings.length} · ${activeTrial.elapsed.toFixed(2)}s` : '穿过首环开始计时'
    objCol = '#52ffff'
  } else if (activeBounty) {
    const rem = activeBounty.squad.filter(f => f.o.visible).length
    objShort = `${activeBounty.def.name} · 剩余 ${rem}`
    objCol = amber
  } else if (activeWorldEvent && (activeWorldEvent.kind === 'supply' || activeWorldEvent.kind === 'surge')) {
    objShort = activeWorldEvent.kind === 'supply'
      ? `空投争夺 · ${Math.ceil(activeWorldEvent.ttl)}s`
      : `晶核双倍掉落 · ${Math.ceil(activeWorldEvent.ttl)}s`
    objCol = '#ffdf48'
  } else if (nearHub) {
    objShort = '安全区 · [G] 机库'
    objCol = blue
  } else if (missionPhase === 2) {
    objShort = `击毁大坝守卫 (P${bossPhase}/3)`
    objCol = pink
  } else if (missionPhase === 3) {
    objShort = activeChapter?.relay ? '前往' + activeChapter.zh : '自由探索'
    objCol = blue
  } else {
    objShort = `中继塔 ${relaysCleared}/${relaysTotal}`
    objCol = amber
  }

  const zoneName = region?.zh || '断谷自由域'
  shape([82, 46, 598, 46, 580, 108, 66, 108], plate, black, 4)
  shape([82, 46, 97, 46, 81, 108, 66, 108], overdriveTime > 0 ? '#52ffff' : objCol, black, 3)
  text(zoneName, 114, 90, 32, paper, 'left', 5, 220)
  text('·', 344, 88, 28, ice, 'center', 0)
  text(objShort, 362, 89, 24, objCol, 'left', 5, 225)

  if (activeTrial) {
    const { course, precise, goal, nextIdx } = activeTrial
    shape([75, 119, 509, 119, 497, 160, 63, 160], plate, black, 3)
    text(`金牌 ≤ ${course.parTime}s`, 90, 147, 21, amber, 'left', 4, 138)
    const target = nextIdx ? `精准 ${precise}/${course.rings.length}` : '瞄准金色内圈'
    text(target, 252, 147, 21, precise >= goal ? amber : paper, 'left', 4, 142)
    for (let i = 0; i < goal; i++) {
      c.fillStyle = i < precise ? amber : '#587281'
      c.fillRect(412 + 12 * i, 132, 8, 16)
    }
  }

  // Boss / Sub-Boss Bar (with Destiny-2 Resonance Shield Immunity & DPS Window telemetry!)
  const bossCard = activeBossInfo || (missionPhase === 2 && bossAlive && !activeTrial ? { name: '大坝守卫', pct: bossHpPct, phase: bossPhase, isFinal: true } : null)
  if (bossCard) {
    const isImm = (bossCard.resOrbs || 0) > 0
    const isDps = (bossCard.dpsWindowT || 0) > 0
    const bStroke = isImm ? '#ffdf48' : isDps || (bossCard.ally && bossCard.pct > .27) ? '#52ffff' : pink
    shape([74, 122, 608, 122, 594, 178, 62, 178], plate, bStroke, 3)
    const stateTag = isImm ? `击破 ${bossCard.resOrbs} 个${bossCard.shieldName || '护盾节点'}` : isDps ? `护盾关闭 ${bossCard.dpsWindowT.toFixed(1)}s` : `${bossCard.ally ? Math.floor(bossCard.pct * 100) : Math.ceil(bossCard.pct * 100)}%`
    text(`${bossCard.name}${bossCard.isFinal ? '  P' + bossCard.phase + '/3' : ''}`, 90, 148, 21, paper, 'left', 4, 320)
    text(stateTag, 582, 148, 19, isImm ? '#ffdf48' : isDps ? '#52ffff' : amber, 'right', 4, 240)
    c.fillStyle = '#080e16'; c.fillRect(86, 158, 496, 11)
    c.fillStyle = bossCard.ally ? bStroke : isImm ? '#ffcf38' : isDps ? '#52ffff' : gradient(86, 496, amber, pink)
    c.fillRect(86, 158, 496 * Math.max(0, Math.min(1, bossCard.pct)), 11)
  } else if (activeContractText && !activeTrial && !radioText) {
    shape([74, 120, 540, 120, 528, 154, 62, 154], '#0e1e2cd8', black, 3)
    shape([74, 120, 84, 120, 72, 154, 62, 154], '#52ffba', black, 1.5)
    text(activeContractText, 96, 145, 19, '#a8ffdf', 'left', 4, 425)
  }

  // Contextual Comic Radio Banner (ONLY visible when commander is speaking!)
  if (radioText) {
    const ry = bossCard ? 192 : 128
    shape([84, ry, 920, ry, 904, ry + 50, 70, ry + 50], paper, black, 4)
    text(radioText, 96, ry + 34, 24, black, 'left', 0, 795)
  }

  // =========================================================================
  // 2. TOP-CENTER: Sleek Minimal Compass Bar (v5 style, lighter & cleaner)
  // =========================================================================
  const dYaw = -yaw * 2 / Math.PI
  c.save(); c.translate(X, 0)
  const compLine = [-360, 82, 360, 82]
  line(compLine, black, 8); line(compLine, 'rgba(255,255,255,0.85)', 3)
  for (let i = Math.ceil((dYaw - 1.5) * 6); i <= (dYaw + 1.5) * 6; i++) {
    const tx = (i / 6 - dYaw) * 235
    if (tx < -350 || tx > 350) continue
    const ty = i % 6 === 0 ? 66 : 74
    line([tx, ty, tx, 82], black, 6); line([tx, ty + 1, tx, 83], paper, 2.5)
    if (i % 6 === 0) text(['N', 'E', 'S', 'W'][(i / 6 % 4 + 4) % 4], tx, 56, 26, paper, 'center', 5)
  }
  const mx = Math.max(-345, Math.min(345, bearing * 350 / Math.PI))
  diamond(mx, 98, 15, '#ffb837', paper, 3)
  diamond(mx, 98, 8, paper, '#d45238', 2.5)
  text(`${distance}m${remaining ? (remaining > 0 ? ' ▲+' + remaining : ' ▼' + remaining) : ''}`, mx, 134, 20, amber, 'center', 4)
  c.restore()

  // Style Grade Badge (top-right, only appears once combat style builds up)
  if (styleScore >= 20) {
    const st = getStyleTier(styleScore)
    shape([W - 220, 48, W - 66, 48, W - 80, 126, W - 234, 126], plate, st.col, 3)
    text(st.grade, W - 150, 102, 54, st.col, 'center', 6, 140, true)
    text(st.label, W - 152, 121, 14, paper, 'center', 3, 145)
  }

  // =========================================================================
  // 3. CENTER: Clean Dynamic Reticle (ADS / Hipfire / Blade + Sniper Alert)
  // =========================================================================
  c.save(); c.translate(X, H / 2)
  const isBlade = combatMode === 'blade'
  const spread = (isBlade ? 34 : 30 * (1 - 0.56 * aim)) + shotKick * 24
  const retCol = sniperWarning ? pink : isBlade ? '#52ffff' : locked ? amber : aim > 0.35 ? '#72f4ff' : 'rgba(255,255,255,0.92)'

  if (isBlade) {
    const r = 36 + (slash > 0 ? 10 : 0)
    arc(0, 0, r, -0.7, 0.7, black, 7); arc(0, 0, r, -0.7, 0.7, retCol, 3.5)
    arc(0, 0, r, Math.PI - 0.7, Math.PI + 0.7, black, 7); arc(0, 0, r, Math.PI - 0.7, Math.PI + 0.7, retCol, 3.5)
    circle(0, 0, 4.5, retCol)
  } else {
    const arm = 12 + aim * 6
    const segs = [
      [-spread - arm, 0, -spread, 0], [spread, 0, spread + arm, 0],
      [0, -spread - arm, 0, -spread], [0, spread, 0, spread + arm],
    ]
    for (const s of segs) { line(s, black, 6); line(s, retCol, 2.8) }
    circle(0, 0, aim > 0.3 ? 3.5 : 3.0, locked ? amber : '#ffffff')
    if (aim > 0.15) {
      c.save(); c.globalAlpha = aim * 0.88
      arc(0, 0, 50 - aim * 12, -0.55, 0.55, blue, 2.8)
      arc(0, 0, 50 - aim * 12, Math.PI - 0.55, Math.PI + 0.55, blue, 2.8)
      c.restore()
    }
  }
  if (sniperWarning) text('狙击手瞄准了你', 0, -68, 22, pink, 'center', 5)

  // Dynamic Hit-Marker X-Ticks (White = Hit, Gold = CRIT/Stagger, Double Crimson = KILL!)
  if (hitMark && hitMark.t > 0) {
    const a = Math.min(1, hitMark.t * 4.5)
    const isKill = hitMark.kind === 'kill'
    const isCrit = hitMark.kind === 'crit'
    const col = isKill ? '#ff2a5c' : isCrit ? '#ffcf33' : '#ffffff'
    const d0 = (isKill ? 14 : 11) + (1 - a) * 10
    const d1 = d0 + (isKill ? 20 : isCrit ? 15 : 12)
    c.save(); c.globalAlpha = a
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      line([sx * d0, sy * d0, sx * d1, sy * d1], black, isKill ? 7 : 5.5)
      line([sx * d0, sy * d0, sx * d1, sy * d1], col, isKill ? 4 : 2.8)
    }
    if (isKill) text('击毁', 0, 56, 17, '#ff4874', 'center', 4, 120, true)
    else if (isCrit) text('暴击', 0, 56, 16, '#ffcf33', 'center', 4, 120, true)
    c.restore()
  }

  // 360-Degree Directional Incoming Damage Threat Arcs
  if (damageArcs && damageArcs.length > 0) {
    for (const da of damageArcs) {
      c.save(); c.globalAlpha = Math.min(1, da.alpha)
      c.rotate(da.angle)
      arc(0, 0, 152, -0.34, 0.34, '#ff204c', 11)
      arc(0, 0, 152, -0.26, 0.26, '#ffd2dc', 4)
      shape([176, 0, 158, -11, 162, 0, 158, 11], '#ff204c', black, 2.5)
      c.restore()
    }
  }

  // Active Reload Sweet-Spot Bar (Hit [R] in glowing amber zone for instant Overcharged Mag!)
  if (loading > 0 && reloadTime > 0 && !isBlade) {
    const p = 1 - Math.max(0, Math.min(1, loading / reloadTime))
    const bw = 200, bh = 12, bx = -bw * 0.5, by = 68
    c.fillStyle = 'rgba(8,14,22,0.88)'; c.fillRect(bx - 3, by - 3, bw + 6, bh + 6)
    c.strokeStyle = black; c.lineWidth = 3; c.strokeRect(bx - 3, by - 3, bw + 6, bh + 6)
    // Share the highlighted interval with the input handler.
    c.fillStyle = activeReloadFail ? 'rgba(255,60,90,0.35)' : 'rgba(255,207,51,0.52)'
    c.fillRect(bx + bw * RELOAD_START, by, bw * (RELOAD_END - RELOAD_START), bh)
    c.fillStyle = '#42d7f6'
    c.fillRect(bx, by + 3, bw * p, bh - 6)
    // Moving white cursor tick
    c.fillStyle = '#ffffff'
    c.fillRect(bx + bw * p - 3, by - 5, 6, bh + 10)
    if (!activeReloadFail) {
      const inZone = quickReloadReady(p)
      text(inZone ? '[R] 快速换弹！' : '等光标进入黄区', 0, by + 33, 17, inZone ? '#ffcf33' : ice, 'center', 4)
    }
  } else if (overchargedMag && !isBlade) {
    text('本弹匣伤害 +25%', 0, 82, 16, '#ffcf33', 'center', 4, 220, true)
  }
  // Live Division/Destiny Active Build Buff Pills below reticle (only shown when procced!)
  if (activeBuffs && activeBuffs.length > 0) {
    const startX = -(activeBuffs.length - 1) * 76
    for (let bi = 0; bi < activeBuffs.length; bi++) {
      const bf = activeBuffs[bi]
      const bx = startX + bi * 152
      pill(bx - 68, 96, 136, 28, 'rgba(8,16,28,0.82)', bf.col || '#ffcf40', 2)
      text(bf.label, bx, 116, 15, bf.col || '#ffdf68', 'center', 3, 124)
    }
  }
  c.restore()

  // Live Tactical Kill-Feed (left-mid lane, zero overlap with radio/boss/tutorial!)
  if (killFeed && killFeed.length > 0) {
    for (let i = 0; i < Math.min(3, killFeed.length); i++) {
      const kf = killFeed[i]
      const ky = 264 + i * 42
      c.save()
      c.globalAlpha = Math.min(1, kf.ttl * 1.4)
      pill(72, ky, 456, 34, 'rgba(10, 20, 32, 0.84)', kf.col || '#42d7f6', 2)
      text(kf.text, 88, ky + 24, 18, kf.col || paper, 'left', 4, 428)
      c.restore()
    }
  }

  // Off-Screen Threat Direction Chevrons
  if (offscreenArrows && offscreenArrows.length > 0) {
    for (const ar of offscreenArrows) {
      const rx = X + Math.cos(ar.ang) * 260, ry = H / 2 + Math.sin(ar.ang) * 210
      c.save(); c.translate(rx, ry); c.rotate(ar.ang)
      shape([14, 0, -8, -9, -4, 0, -8, 9], ar.boss ? amber : pink, black, 2.5)
      c.restore()
    }
  }

  // =========================================================================
  // 4. ICONIC FLOATING TELEMETRY CONSOLE (v5's beloved HP/Mag/EN/Radar cluster!)
  //    Optimized cleanly with live radar blips, Overdrive rail & reload progress
  // =========================================================================
  c.save()
  // Positioned cleanly in lower-center (subtle scale 0.90 so center viewport stays open!)
  c.translate(X, H - 18)
  c.scale(0.90, 0.90)
  c.translate(-1360, -1355)

  // --- Regenerating Cyan Energy Shield Bar (stacked cleanly above HP Bar!) ---
  const shFill = maxShield > 0 ? Math.max(0, Math.min(1, shield / maxShield)) : 0
  shape([1312, 956, 1656, 938, 1646, 968, 1304, 985], plate, black, 3)
  if (shFill > 0.005) {
    shape([1314, 958, 1314 + 218 * shFill, 958 - 11.4 * shFill, 1306 + 218 * shFill, 983 - 11.4 * shFill, 1306, 983],
      gradient(1310, 220, '#2ce0ff', shieldRegening ? '#9effec' : '#58f8ff'), black, 2)
  }
  text('SHD', 1536, 968, 17, blue, 'left', 4, 46)
  text('' + Math.round(shield), 1612, 966, 20, shFill > 0.05 ? '#c6fcff' : '#ff6884', 'center', 5, 68)

  // --- Angled Pink-Backed HP Bar ---
  shape([1294, 1000, 1653, 975, 1632, 1034, 1282, 1051], pink, black, 0)
  shape([1301, 993, 1645, 975, 1626, 1023, 1285, 1038], plate, black, 4)
  const hpFill = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)))
  if (hpFill > 0.005) {
    shape([1302, 995, 1302 + 195 * hpFill, 995 - 10 * hpFill, 1287 + 195 * hpFill, 1036 - 10 * hpFill, 1287, 1036], gradient(1300, 215, '#ffb336', pink), black, 3)
    halftone(1300, 982, 200, 60)
  }
  shape([1499, 984, 1559, 981, 1538, 1028, 1481, 1030], '#972550', black, 3)
  shape([1559, 981, 1646, 976, 1628, 1023, 1538, 1028], '#6a2440', black, 3)
  text('HP', 1503, 1016, 22, paper, 'left', 5)
  text('' + Math.round(hp), 1592, 1014, 29, paper, 'center', 6, 78)

  // --- Angled Magazine / Blade Plate ---
  shape([1244, 1052, 1611, 1041, 1598, 1158, 1237, 1173], isBlade ? blue : pink, black, 0)
  shape([1246, 1054, 1605, 1042, 1590, 1150, 1243, 1166], plate, black, 4)
  halftone(1390, 1042, 212, 118)

  if (combatMode === 'gun') {
    const lowAmmo = mag <= 5 && loading <= 0
    text('' + mag, 1310, 1120, 74, lowAmmo ? pink : paper, 'left', 8, 96, true)
    text('/ ' + reserve, 1412, 1114, 36, amber, 'left', 6, 126, true)
    if (loading > 0) {
      const prog = Math.max(0, Math.min(1, 1 - loading / Math.max(0.1, reloadTime)))
      text('换弹中', 1318, 1149, 21, blue, 'left', 5, 145, true)
      c.fillStyle = '#081018'; c.fillRect(1454, 1134, 96, 10)
      c.fillStyle = blue; c.fillRect(1454, 1134, 96 * prog, 10)
    } else {
      text(weaponName, 1318, 1149, 22, amber, 'left', 5, 225, true)
    }
  } else {
    text(slash > 0 && !operation ? `连击 ${slashCombo + 1}/3` : '光刃', 1308, 1112, 42, '#52ffff', 'left', 7, 240, true)
    text('左键挥刃 · [1] 切回枪械', 1314, 1148, 21, ice, 'left', 5, 240)
  }

  // --- 11-Bar Vertical Energy Gauge (right edge of magazine plate) ---
  const enPct = Math.max(0, Math.min(1, en / Math.max(1, maxEn)))
  for (let i = 0; i < 11; i++) {
    const ey = 1133 - i * 7.36
    const lit = i < enPct * 11
    const col = lit ? (overdriveTime > 0 ? '#52ffff' : i < 2 ? amber : paper) : '#374651'
    shape([1561 - i * 0.51, ey, 1575 - i * 0.51, ey, 1575 - i * 0.51, ey + 6, 1561 - i * 0.51, ey + 6], col, black, 1)
  }

  // --- Circular Tactical Radar Dial (left of magazine plate, with live blips!) ---
  const rx = 1195, ry = 1110
  circle(rx, ry, 88, '#133546d6')
  for (let k = 0; k < 2; k++) {
    const a = k ? 1.72 : -1.48
    arc(rx, ry, 92, a, a + 2.88, black, 10); arc(rx, ry, 92, a, a + 2.88, k ? paper : amber, 6)
    arc(rx, ry, 83, a, a + 2.88, k ? paper : amber, 2)
  }
  for (let i = 0; i < 56; i++) {
    const a = i * Math.PI / 28
    line([rx + Math.cos(a) * 70, ry + Math.sin(a) * 70, rx + Math.cos(a) * (i % 7 ? 75 : 81), ry + Math.sin(a) * (i % 7 ? 75 : 81)], Math.cos(a) > 0 ? amber : paper, 2)
  }
  c.setLineDash([4, 5]); line([rx, ry, rx + 64 * Math.sin(bearing), ry - 64 * Math.cos(bearing)], amber, 2); c.setLineDash([])
  // Live Radar Blips inside the circular dial
  for (const bl of radarBlips) {
    const bx = rx + bl.x * 66, by = ry - bl.y * 66
    if (bl.kind === 'boss') diamond(bx, by, 6.5, pink, paper, 1.5)
    else if (bl.kind === 'relay') diamond(bx, by, 5.5, bl.cleared ? blue : amber, black, 1.5)
    else if (bl.kind === 'hub') circle(bx, by, 5, blue)
    else if (bl.kind === 'enemy' || bl.kind === 'sniper' || bl.kind === 'turret') circle(bx, by, bl.heavy ? 4.5 : 3.2, pink)
    else if (bl.kind === 'bounty' || bl.kind === 'trial') diamond(bx, by, 5, '#52ffff', black, 1.5)
  }
  arc(rx, ry, 12, 0, 6.29, amber, 3); circle(rx, ry, 4, amber)

  // --- Lower Rail + Slim Overdrive Charge Bar + 3 Iconic Diamond Status Nodes ---
  line([1270, 1174, 1298, 1199, 1558, 1186], paper, 3)
  const odPct = overdriveTime > 0 ? Math.max(0, Math.min(1, overdriveTime / Math.max(1, overdriveMax))) : Math.max(0, Math.min(1, overdriveCharge / 100))
  const odReady = overdriveCharge >= 100 || overdriveTime > 0
  // Sleek Overdrive bar tucked cleanly below the rail
  c.fillStyle = '#09131d'; c.fillRect(1306, 1236, 250, 9)
  c.fillStyle = overdriveTime > 0 ? '#ff46a0' : odReady ? '#ffcf33' : '#36f4ff'
  c.fillRect(1306, 1236, 250 * (operation ? operation.progress : odPct), 9)
  if (odReady) {
    text(overdriveTime > 0 ? `超载 ${overdriveTime.toFixed(1)}s` : '[V] 超载就绪', 1431, 1274, 21, '#ffcf33', 'center', 5, 260)
  }

  // 3 Diamond Status Nodes (Roll / Boost / Missile-or-Slash)
  const nodeStates = [roll > 0 || bulletTime > 0, boost, missileCool <= 0]
  const nodeCols = [bulletTime > 0 ? '#52ffff' : '#0b99b6', '#0b99b6', amber]
  for (let i = 0; i < 3; i++) {
    const nx = 1357 + i * 89, ny = 1196 - i * 3
    diamond(nx, ny, 31, black, black, 0)
    diamond(nx, ny, 27, nodeStates[i] ? nodeCols[i] : '#0b1017', paper, 3)
    if (i === 1) {
      arc(nx, ny, 10, 0, 6.29, paper, 2); line([nx - 11, ny, nx + 11, ny], paper, 2)
      c.beginPath(); c.ellipse(nx, ny, 5.5, 10, 0, 0, 6.29); stroke(paper, 2)
    } else if (i === 0) {
      for (let j = 0; j < 6; j++) circle(nx + 10 * Math.cos(j * 1.047), ny + 10 * Math.sin(j * 1.047), 2.4, paper)
      circle(nx, ny, 2.5, ice)
    } else {
      text(missileCool > 0 ? missileCool.toFixed(0) : 'E', nx, ny + 8, 22, missileCool <= 0 ? black : ice, 'center', 0)
    }
  }
  c.restore()

  // =========================================================================
  // 5. BOTTOM-LEFT: Speed & Altitude Telemetry (v5 clean readout)
  // =========================================================================
  text(speed + ' KM/H', 76, H - 62, 30, paper, 'left', 6, 170)
  text('//', 246, H - 62, 30, amber, 'left', 5)
  text('ALT ' + String(height).padStart(3, '0') + 'M', 282, H - 62, 30, paper, 'left', 6, 180)
  if (frameTag || weatherLabel || gamepadOn) {
    text(`//  ${frameTag}${frameTag && weatherLabel ? ' · ' : ''}${weatherLabel}${gamepadOn ? ' · 🎮 手柄' : ''}`, 476, H - 62, 22, ice, 'left', 5, 480)
  }

  // =========================================================================
  // 6. BOTTOM-RIGHT: Twin Slanted Weapon Mode Plates (v5 signature style)
  // =========================================================================
  c.save(); c.translate(W - 2720, H - 1530)
  const plates = [
    { x: 2116, w: 238, label: `1: ${slot1Label}`, on: activeSlot === 1, accent: amber },
    { x: 2370, w: 250, label: `2: ${slot2Label}`, on: activeSlot === 2, accent: blue },
  ]
  for (const pl of plates) {
    const x = pl.x, r = x + pl.w
    shape([x + 7, 1418, r + 8, 1418, r - 7, 1476, x - 9, 1476], pl.on ? pl.accent : '#2a4156', black, 0)
    shape([x, 1412, r, 1412, r - 14, 1470, x - 15, 1470], plate, black, 4)
    text(pl.label, x + 18, 1450, 26, pl.on ? pl.accent : 'rgba(255,255,255,0.65)', 'left', 5, pl.w - 36)
  }
  const wingTxt = wingActive ? (wingCool > 0 ? `[Z] 僚机 ${wingCool.toFixed(0)}s` : '[Z] 僚机就绪') : ''
  const flareTxt = flareCool > 0 ? `[Q] 热诱弹 ${flareCool.toFixed(1)}s` : '[Q] 热诱弹就绪'
  const orbTxt = orbitalCool > 0 ? `[X] 舰炮 ${orbitalCool.toFixed(0)}s` : '[X] 母舰炮击就绪'
  const statusTag = operation ? operation.status : muted ? '[静音]' : `${flareTxt} · ${orbTxt}${wingTxt ? ' · ' + wingTxt : ''}`
  if (statusTag && !activeTrial) text(statusTag, 2610, 1402, 18, flareCool <= 0 ? amber : ice, 'right', 5, 560, true)
  c.restore()

  // =========================================================================
  // 7. AAA TACTICAL OVERLAYS: RWR Missile Warning, Multi-Lock, [F] Execution
  // =========================================================================
  if (incomingMissiles && incomingMissiles.length > 0) {
    const blink = Math.sin(performance.now() * 0.024) > -0.25
    if (blink) {
      pill(X - 280, H * 0.5 - 156, 560, 44, 'rgba(130, 12, 32, 0.90)', '#ff385c', 3)
      text(`⚠ 导弹来袭 ×${incomingMissiles.length} · 按 [Q] 释放热诱弹！`, X, H * 0.5 - 126, 23, '#fff6d8', 'center', 5, 540, true)
    }
    for (const im of incomingMissiles) {
      const mx0 = im.x / scale, my0 = im.y / scale
      diamond(mx0, my0, 18, 'rgba(255, 42, 74, 0.30)', '#ff2e58', 3)
      text(`MSSL ${im.dist}m`, mx0, my0 - 24, 15, '#ff4668', 'center', 4)
    }
  } else if (rwrLocking > 0) {
    const blink = Math.sin(performance.now() * 0.014) > -0.2
    if (blink) {
      pill(X - 220, H * 0.5 - 152, 440, 38, 'rgba(84, 38, 10, 0.88)', amber, 2.5)
      text('⚠ 敌人正在锁定你！', X, H * 0.5 - 126, 20, amber, 'center', 4, 420, true)
    }
  }
  if (paintedLocks && paintedLocks.length > 0) {
    const nowSec = performance.now() * 0.001
    for (let i = 0; i < paintedLocks.length; i++) {
      const lk = paintedLocks[i]
      const lx = lk.x / scale, ly = lk.y / scale
      const r = 34 + Math.sin(nowSec * 14 + i) * 3
      c.save()
      c.translate(lx, ly)
      c.rotate(nowSec * 1.9 + i * 0.6)
      c.strokeStyle = '#ffcf33'; c.lineWidth = 3.2
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI * 0.5)
        c.beginPath(); c.moveTo(r - 11, -r); c.lineTo(r, -r); c.lineTo(r, -r + 11); c.stroke()
      }
      c.restore()
      text(`LOCK #${i + 1}`, lx, ly - r - 8, 17, '#ffcf33', 'center', 4)
    }
    text(`锁定目标 ×${paintedLocks.length}  [松开 E 齐射]`, X, H * 0.5 + 112, 22, '#ffcf33', 'center', 4)
  }

  if (hackInfo) {
    const hx = hackInfo.x / scale, hy = hackInfo.y / scale
    if (hackInfo.active) {
      arc(hx, hy, 44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hackInfo.prog, '#52ffff', 7)
      arc(hx, hy, 44, 0, Math.PI * 2, 'rgba(82,255,255,0.22)', 3)
      pill(hx - 120, hy - 82, 240, 34, 'rgba(8, 22, 34, 0.92)', '#52ffff', 2.5)
      text(`正在入侵 ${Math.round(hackInfo.prog * 100)}%`, hx, hy - 58, 20, '#52ffff', 'center', 4, 226)
    } else {
      const pulse = 1 + Math.sin(performance.now() * 0.012) * 0.08
      diamond(hx, hy, 34 * pulse, 'rgba(255, 207, 51, 0.20)', '#ffcf33', 3)
      pill(hx - 126, hy - 74, 252, 34, 'rgba(10, 20, 32, 0.92)', '#ffcf33', 2.5)
      text('[F] 入侵中继塔 · 双倍合金', hx, hy - 50, 19, '#ffcf33', 'center', 4, 240)
    }
  }

  if (execPrompt) {
    const ex = execPrompt.x / scale, ey = execPrompt.y / scale
    const pulse = 1 + Math.sin(performance.now() * 0.015) * 0.08
    diamond(ex, ey, 36 * pulse, 'rgba(66, 215, 246, 0.22)', '#52ffff', 3.5)
    diamond(ex, ey, 22 * pulse, 'rgba(255, 207, 51, 0.25)', '#ffcf33', 2.5)
    pill(ex - 96, ey - 72, 192, 34, 'rgba(8, 18, 28, 0.92)', '#52ffff', 2.5)
    text('[F] 终结', ex, ey - 48, 21, '#52ffff', 'center', 4, 184)
  }

  if (bulletTime > 0.05) {
    c.save()
    c.globalAlpha = Math.min(1, bulletTime * 1.6)
    pill(X - 165, 146, 330, 40, 'rgba(8, 26, 40, 0.86)', '#52ffff', 2.5)
    text('极限闪避', X, 174, 22, '#52ffff', 'center', 4, 310, true)
    c.restore()
  }

  c.restore()
}

// Pre-compiled Path2D cache for slashArt (zero per-frame Path2D allocations & zero shadowBlur!)
const SLASH_FILLS = [
  ['#1edcf8a8', new Path2D('M1213 654 Q1779 681 1815 1008 Q1661 1080 1294 925 Q1684 1027 1639 838 Q1576 715 1213 654Z')],
  ['#70faff',   new Path2D('M1246 655 Q1775 699 1800 1013 L1590 977 Q1774 958 1664 789 Q1567 698 1246 655')],
  ['#e4ffff',   new Path2D('M1342 679 Q1789 741 1786 998 L1684 977 Q1722 960 1706 926 Q1733 942 1734 969 Q1774 753 1342 679')],
  ['#fff',      new Path2D('M1390 695 Q1731 751 1745 936 Q1725 786 1390 695 M1752 808 Q1809 899 1791 991 Q1777 842 1752 808')],
  ['#84faff',   new Path2D('M1490 948 Q1618 949 1616 849 Q1652 935 1566 966 M1575 964 Q1661 936 1660 885 Q1661 916 1623 968')],
  ['#43e2ff',   new Path2D('M1266 902 L1849 1014 Q1679 1069 1266 926Z')],
  ['#7dfbff',   new Path2D('M1732 955 Q1764 995 1735 1013 L1788 1019 Q1755 984 1732 955 M1444 934 Q1549 929 1550 903 L1537 934Z')],
  ['#fcffff',   new Path2D('M1285 912 L1836 1014 Q1632 1041 1285 923 M1572 695 L1691 738 1632 719 M1699 741 L1734 776 1712 765')],
]
const SLASH_ARCS = [
  'M1700 727L1771 762 1783 809 1772 832 1800 868 1799 908',
  'M1770 762L1784 795 1767 820',
  'M1348 885L1379 855 1416 881 1445 870 1450 911 1485 901',
  'M1695 1095L1711 1046 1730 1032 1721 1009',
  'M1566 996L1516 1006 1496 981 1470 975',
  'M1844 843L1822 883 1832 901 1810 962',
].map(d => new Path2D(d))

export function slashArt(c, h, a, time, grip, tip) {
  c.save()
  c.translate(grip[0], grip[1])
  c.rotate(Math.atan2(tip[1] - grip[1], tip[0] - grip[0]) - 0.172)
  const s = Math.hypot(tip[0] - grip[0], tip[1] - grip[1]) / 515
  c.scale(s, Math.min(s, h / 1530) * (0.73 + 0.27 * a))
  c.translate(-1301, -919)
  c.globalAlpha = Math.min(1, 3 * a)
  for (const [fill, p] of SLASH_FILLS) { c.fillStyle = fill; c.fill(p) }
  c.lineJoin = 'miter'
  c.strokeStyle = '#13f6ff66'; c.lineWidth = 10
  for (const p of SLASH_ARCS) c.stroke(p)
  c.strokeStyle = '#d4fcff'; c.lineWidth = 4.2
  for (const p of SLASH_ARCS) c.stroke(p)
  for (let i = 0; i < 36; i++) {
    c.save()
    c.translate(1750 + Math.cos(77 * i) * 123, 860 + Math.sin(19 * i) * 134)
    c.rotate(Math.sin(i * 13) + time * 2)
    c.fillStyle = i % 2 ? '#75efff' : '#fff'
    c.fillRect(0, 0, 2 + i % 4, 3 + i % 13)
    c.restore()
  }
  c.restore()
}
