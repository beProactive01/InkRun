// Complete Mature 3+ Hour Game Progression Ecosystem:
// 4 Chassis Frames | 5 Weapons | 8 Core Modules (up to 3 Slots) | 6 Upgrade Trees (incl. AI Wingman)
// 5-Chapter Story + Apex Super-Boss Raid | 8 Sector Bounties | 3 Rotating Tactical Contracts
// 4 Speed Trials | Endless Wave Arena | 15 Mastery Medals | 7-Class Bestiary | Career Dossier
const KEY = 'inkrun_sandbox_v4'

export const REGION_TIERS = {
  hub:         { tier: 1, tag: 'SAFE', hpMul: 1.00, dmgMul: 1.00, lootMul: 1.00, color: '#42d7f6' },
  windfarm:    { tier: 1, tag: '1级 海上风电场', hpMul: 1.00, dmgMul: 1.00, lootMul: 1.00, color: '#5ce8cf' },
  canyon:      { tier: 1, tag: '1级 断谷水坝', hpMul: 1.00, dmgMul: 1.00, lootMul: 1.05, color: '#42d7f6' },
  shipyard:    { tier: 2, tag: '2级 旧船坞', hpMul: 1.30, dmgMul: 1.15, lootMul: 1.45, color: '#5ce8a0' },
  quarry:      { tier: 2, tag: '2级 水晶矿坑', hpMul: 1.32, dmgMul: 1.15, lootMul: 1.50, color: '#5ce8a0' },
  reef:        { tier: 2, tag: '2级 红礁湾', hpMul: 1.28, dmgMul: 1.14, lootMul: 1.45, color: '#5ce8a0' },
  highland:    { tier: 2, tag: '2级 双瀑谷', hpMul: 1.35, dmgMul: 1.18, lootMul: 1.55, color: '#5ce8a0' },
  skyline:     { tier: 3, tag: '3级 风车山', hpMul: 1.68, dmgMul: 1.32, lootMul: 1.95, color: '#ffbb59' },
  citadel:     { tier: 3, tag: '3级 北部大坝', hpMul: 1.78, dmgMul: 1.36, lootMul: 2.10, color: '#ffbb59' },
  archipelago: { tier: 4, tag: '4级 东海沉船区', hpMul: 2.15, dmgMul: 1.48, lootMul: 2.65, color: '#ff4b72' },
  badlands:    { tier: 4, tag: '4级 西部断崖', hpMul: 2.25, dmgMul: 1.52, lootMul: 2.80, color: '#ff4b72' },
  trench:      { tier: 4, tag: '4级 北部大裂谷', hpMul: 2.38, dmgMul: 1.58, lootMul: 3.00, color: '#d072ff' },
}

export function getRegionTier(regionId) {
  return REGION_TIERS[regionId] || REGION_TIERS.canyon
}

// 8 Hidden Exploration Relic Vaults (each grants a PERMANENT passive buff + core burst!)
export const RELIC_VAULTS = [
  { id: 'relic_canyon',      region: 'canyon',      zh: '断谷闸门',   stat: 'hp',       bonus: 0.08, label: '耐久上限永久 +8%',     x: -44,  y: 26,  z: -286, rewardAlloy: 160, rewardCores: 2, xp: 140 },
  { id: 'relic_shipyard',    region: 'shipyard',    zh: '沉船反应堆',   stat: 'shield',   bonus: 0.10, label: '护盾上限永久 +10%',    x: 342,  y: 24,  z: -110, rewardAlloy: 200, rewardCores: 2, xp: 170 },
  { id: 'relic_quarry',      region: 'quarry',      zh: '矿坑原石',   stat: 'dmg',      bonus: 0.07, label: '枪炮伤害永久 +7%',   x: -350, y: 22,  z: -214, rewardAlloy: 210, rewardCores: 2, xp: 180 },
  { id: 'relic_reef',        region: 'reef',        zh: '赤潮号推进器',   stat: 'speed',    bonus: 0.06, label: '最高飞行速度永久 +6%',     x: 342,  y: 18,  z: 166,  rewardAlloy: 200, rewardCores: 2, xp: 170 },
  { id: 'relic_highland',    region: 'highland',    zh: '双瀑谷棱镜',   stat: 'blade',    bonus: 0.12, label: '光刃和剑气伤害永久 +12%', x: -254, y: 46,  z: 148,  rewardAlloy: 220, rewardCores: 2, xp: 190 },
  { id: 'relic_archipelago', region: 'archipelago', zh: '无畏号主机',   stat: 'loot',     bonus: 0.15, label: '合金收入永久 +15%',   x: 734,  y: 34,  z: -248, rewardAlloy: 340, rewardCores: 4, xp: 280 },
  { id: 'relic_badlands',    region: 'badlands',    zh: '断崖熔炉',   stat: 'overdrive',bonus: 0.16, label: '超载充能速度永久 +16%',     x: -790, y: 126, z: -560, rewardAlloy: 360, rewardCores: 4, xp: 300 },
  { id: 'relic_trench',      region: 'trench',      zh: '备用电池',   stat: 'energy',   bonus: 0.12, label: '能量上限和恢复速度永久 +12%',   x: 355,  y: 44,  z: -1165,rewardAlloy: 420, rewardCores: 5, xp: 350 },
]

export const DIFFICULTIES = {
  standard: {
    id: 'standard', zh: '标准', en: 'STANDARD',
    desc: '适合初次出击，熟悉飞行和战斗。',
    enemyDmg: 1.35, enemyHp: 1.0, enemyRate: 0.82, rewardMul: 1.0, color: '#42d7f6',
  },
  ace: {
    id: 'ace', zh: '困难', en: 'ACE PILOT',
    desc: '敌人更耐打，射击更快。合金奖励增加 35%。',
    enemyDmg: 1.78, enemyHp: 1.28, enemyRate: 0.68, rewardMul: 1.35, color: '#ffbb59',
  },
  inferno: {
    id: 'inferno', zh: '极难', en: 'INFERNO',
    desc: '敌人火力最强，弹幕更密。合金奖励增加 80%。',
    enemyDmg: 2.32, enemyHp: 1.62, enemyRate: 0.56, rewardMul: 1.80, color: '#e22a67',
  },
}

export const ELEMENTS = {
  solar: { id: 'solar', zh: '火焰', en: 'SOLAR', color: '#ff8a2e', icon: '🔥', desc: '爆炸能同时击中附近的敌人' },
  arc:   { id: 'arc',   zh: '电弧', en: 'ARC',   color: '#46ecff', icon: '⚡', desc: '可击破护盾，连锁闪电能打到 32 米内的敌人' },
  void:  { id: 'void',  zh: '削弱', en: 'VOID',  color: '#c26cff', icon: '✦', desc: '被削弱的敌人多受 25% 伤害' },
}

export const BRAND_SETS = {
  striker: {
    id: 'striker', zh: '突袭', en: 'STRIKER // RED', core: 'red', color: '#ff4868',
    p2: '【2件】射击命中后，每层枪炮伤害 +2.5%、射速 +1%，最多 25 层',
    p3: '【3件】满 15 层后更容易打穿护盾，射击暴击时有 25% 概率引爆',
  },
  bulwark: {
    id: 'bulwark', zh: '防护', en: 'BULWARK // BLUE', core: 'blue', color: '#42b8ff',
    p2: '【2件】护盾上限 +30%。击杀或破盾都能回盾，最多回到上限的 125%',
    p3: '【3件】有护盾时额外减伤 18%。光刃命中可削弱敌人',
  },
  arc_proto: {
    id: 'arc_proto', zh: '电弧', en: 'ARC PROTOCOL // YELLOW', core: 'yellow', color: '#ffcf40',
    p2: '【2件】技能等级 +2，冷却缩短 26%。导弹命中时释放连锁闪电',
    p3: '【3件】破盾或击杀可缩短导弹冷却、加快超载充能。超载时持续放电',
  },
  ronin: {
    id: 'ronin', zh: '反击', en: 'RONIN // VOID', core: 'red', color: '#c46bff',
    p2: '【2件】闪避或挥刀后的 4 秒内，暴击率 +45%、速度 +18%',
    p3: '【3件】用光刃削弱敌人，再次命中可引爆目标，波及附近敌人',
  },
}

export const EXOTIC_CORES = [
  {
    id: 'solaris_crown', zh: '爆破弹匣', en: 'SOLARIS CROWN', element: 'solar', core: 'red', color: '#ff9632',
    tag: '范围爆炸',
    desc: '射击每命中 6 次，就在目标周围引发半径 24 米的爆炸，并补充半个弹匣。',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'pale_ghost', zh: '精准回弹', en: 'PALE GHOST', element: 'arc', core: 'red', color: '#ff5296',
    tag: '暴击补弹',
    desc: '射击暴击时补回 1 发子弹，下一枪伤害提高 40%，最多叠加 2 次。',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'mjolnir_coil', zh: '闪电导弹', en: 'MJOLNIR COIL', element: 'arc', core: 'yellow', color: '#46f0ff',
    tag: '连锁破盾',
    desc: '导弹爆炸时放出闪电，最多击中 32 米内的 3 个敌人，直接打破护盾。',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'aegis_heart', zh: '应急护盾', en: 'AEGIS HEART', element: 'void', core: 'blue', color: '#4cb4ff',
    tag: '破盾自救',
    desc: '护盾耗尽时自动恢复 48% 护盾，并清除 30 米内的敌方子弹。每 14 秒可触发一次。',
    cost: { alloy: 220, cores: 3 },
  },
  {
    id: 'nameless_blade', zh: '连斩回盾', en: 'NAMELESS BLADE', element: 'void', core: 'red', color: '#d072ff',
    tag: '光刃强化',
    desc: '光刃击杀或破盾时，能量 +45，光刃伤害 +30%，最多叠加 3 次。击杀还会恢复 28% 护盾。',
    cost: { alloy: 280, cores: 4 },
  },
  {
    id: 'void_weaver', zh: '弱点标记', en: 'VOID WEAVER', element: 'void', core: 'yellow', color: '#9c5cff',
    tag: '削弱敌人',
    desc: '暴击或破盾时有 35% 的概率削弱目标，让它在 6 秒内多受 25% 伤害。',
    cost: { alloy: 300, cores: 4 },
  },
]

export const BUILD_TEMPLATES = [
  {
    id: 'tpl_striker', zh: '连射爆破', tag: '持续射击 · 对付首领', color: '#ff5268',
    chassis: 'interceptor', primary: 'vulcan', secondary: 'railgun',
    modules: ['deadeye', 'breaker_core', 'salvo'], exotic: 'solaris_crown',
    desc: '用转轮机枪连续命中，逐步提高伤害。爆破弹匣能引爆目标，还能自动补弹。',
  },
  {
    id: 'tpl_arc', zh: '连锁闪电', tag: '导弹破盾 · 对付机群', color: '#ffcf40',
    chassis: 'bastion', primary: 'solaris', secondary: 'pulse',
    modules: ['capacitor', 'wing_sync', 'overclock'], exotic: 'mjolnir_coil',
    desc: '用闪电导弹打破多架敌机的护盾。电弧套装能缩短冷却，让下一轮导弹更快就绪。',
  },
  {
    id: 'tpl_ronin', zh: '近身连斩', tag: '贴身挥刀 · 恢复护盾', color: '#c46bff',
    chassis: 'phantom', primary: 'scatter', secondary: 'blade',
    modules: ['vortex_core', 'counter_blade', 'survey'], exotic: 'nameless_blade',
    desc: '闪避后贴近敌人，用光刃破盾再追击。每次用光刃击杀都能恢复护盾。',
  },
]

export const STORY_CHARACTERS = {
  linlan: { id: 'linlan', name: '林岚', callsign: '苍穹号舰长', color: '#42e8ff', badge: '岚' },
  noah:   { id: 'noah',   name: '诺亚', callsign: '机载助手', color: '#ffcf48', badge: '诺' },
  lujin:  { id: 'lujin',  name: '陆烬', callsign: '失踪的王牌飞行员', color: '#ff4874', badge: '烬' },
  falcon: { id: 'falcon', name: '影隼', callsign: '僚机飞行员', color: '#64f5a8', badge: '隼' },
}

export const CHASSIS_FRAMES = {
  valkyrie: {
    id: 'valkyrie', zh: '破空原型 · 均衡型', en: 'VALKYRIE // BALANCED',
    tag: '攻守均衡', cores: { red: 1, blue: 1, yellow: 1 },
    desc: '速度、耐久和护盾都很均衡，适合初次出击。',
    trait: '2 个芯片槽 · 红、蓝、黄核心各 1 个',
    cost: null,
    hpMul: 1.0, shieldMul: 1.0, spdMul: 1.0, enMul: 1.0, bladeMul: 1.0, dmgMul: 1.0,
    extraMissiles: 0, resistAdd: 0, lungeAdd: 0, dodgeSlowDur: 1.30, dodgeDmgBonus: 1.25,
    waveEverySlash: false, moduleSlots: 2,
  },
  interceptor: {
    id: 'interceptor', zh: '猎隼 · 高速型', en: 'INTERCEPTOR // ACE',
    tag: '闪避反击', cores: { red: 2, blue: 0, yellow: 1 },
    desc: '最高速度提高 18%，能量上限提高 25%。耐久和护盾较低，适合边飞边打。',
    trait: '3 个芯片槽 · 极限闪避后进入 1.15 秒慢动作，伤害 +18%',
    cost: { alloy: 240, cores: 3 },
    hpMul: 0.88, shieldMul: 0.92, spdMul: 1.18, enMul: 1.25, bladeMul: 1.0, dmgMul: 1.12,
    extraMissiles: 0, resistAdd: 0, lungeAdd: 4, dodgeSlowDur: 1.85, dodgeDmgBonus: 1.38,
    waveEverySlash: false, moduleSlots: 3,
  },
  bastion: {
    id: 'bastion', zh: '铁壁 · 重装型', en: 'BASTION // FORTRESS',
    tag: '强化护盾', cores: { red: 0, blue: 2, yellow: 1 },
    desc: '耐久提高 40%，护盾提高 65%，但飞得稍慢。适合正面迎战。',
    trait: '3 个芯片槽 · 额外减伤 12% · 齐射增加 1 枚导弹',
    cost: { alloy: 280, cores: 4 },
    hpMul: 1.40, shieldMul: 1.65, spdMul: 0.92, enMul: 1.05, bladeMul: 1.0, dmgMul: 1.06,
    extraMissiles: 2, resistAdd: 0.12, lungeAdd: 0, dodgeSlowDur: 1.25, dodgeDmgBonus: 1.20,
    waveEverySlash: false, moduleSlots: 3,
  },
  phantom: {
    id: 'phantom', zh: '影刃 · 近战型', en: 'PHANTOM // RONIN',
    tag: '连续剑气', cores: { red: 2, blue: 0, yellow: 1 },
    desc: '光刃伤害提高 45%，突进距离增加 22 米。每次挥刀都能发出剑气。',
    trait: '3 个芯片槽 · 每刀都有剑气 · 弹反范围更大',
    cost: { alloy: 320, cores: 5 },
    hpMul: 0.94, shieldMul: 1.08, spdMul: 1.10, enMul: 1.15, bladeMul: 1.45, dmgMul: 1.0,
    extraMissiles: 0, resistAdd: 0.04, lungeAdd: 22, dodgeSlowDur: 1.55, dodgeDmgBonus: 1.30,
    waveEverySlash: true, moduleSlots: 3,
  },
  seraph: {
    id: 'seraph', zh: '飞燕 · 轻型', en: 'SERAPH // INTERCEPTOR',
    tag: '擦弹回能', cores: { red: 1, blue: 0, yellow: 2 },
    desc: '最高速度提高 24%，能量上限提高 32%。让子弹擦身飞过，能恢复双倍能量。',
    trait: '3 个芯片槽 · 擦弹回能翻倍 · 齐射增加 1 枚导弹',
    cost: { alloy: 440, cores: 6 },
    hpMul: 0.88, shieldMul: 1.12, spdMul: 1.24, enMul: 1.32, bladeMul: 1.05, dmgMul: 1.08,
    extraMissiles: 1, resistAdd: 0.04, lungeAdd: 12, dodgeSlowDur: 1.35, dodgeDmgBonus: 1.22,
    waveEverySlash: false, grazeMul: 2.0, moduleSlots: 3,
  },
}

export const WEAPONS = {
  pulse: {
    id: 'pulse', name: 'ARC // PULSE', zh: '脉冲步枪', element: 'arc',
    desc: '【电弧】射速快，弹道稳，适合点射护盾节点。',
    unlockCost: null, magSize: 36, reserveMax: 324, fireRate: 0.096,
    speed: 220, damage: 1.22, pellets: 1, spread: 0, color: 0x50fcff,
    scale: [0.135, 0.135, 2.0], reload: 0.92, splash: 0,
    hitR: 0.44, homing: 0, proxR: 0, pierce: false,
  },
  scatter: {
    id: 'scatter', name: 'FLAK // SCATTER', zh: '霰弹枪', element: 'solar',
    desc: '【火焰】每次打出 7 枚弹丸。靠近再开火，更容易全部命中。',
    unlockCost: { alloy: 140, cores: 2 }, magSize: 12, reserveMax: 120, fireRate: 0.34,
    speed: 185, damage: 0.96, pellets: 7, spread: 0.052, color: 0xffc63a,
    scale: [0.16, 0.16, 1.35], reload: 1.05, splash: 0,
    hitR: 0.56, homing: 0, proxR: 0, pierce: false,
  },
  railgun: {
    id: 'railgun', name: 'LANCE // RAILGUN', zh: '磁轨炮', element: 'arc',
    desc: '【电弧】炮弹飞得快，能贯穿敌人，适合远距离打弱点。',
    unlockCost: { alloy: 240, cores: 4 }, magSize: 5, reserveMax: 40, fireRate: 0.74,
    speed: 440, damage: 6.2, pellets: 1, spread: 0, color: 0xff4694,
    scale: [0.22, 0.22, 4.6], reload: 1.32, splash: 4.5,
    hitR: 0.62, homing: 0, proxR: 0, pierce: true,
  },
  vulcan: {
    id: 'vulcan', name: 'VULCAN // ROTARY', zh: '转轮机枪', element: 'solar',
    desc: '【火焰】射速快，弹匣大。配合突袭套装，连续命中能提高伤害。',
    unlockCost: { alloy: 320, cores: 5 }, magSize: 84, reserveMax: 600, fireRate: 0.052,
    speed: 235, damage: 0.92, pellets: 1, spread: 0.018, color: 0xffc630,
    scale: [0.12, 0.12, 1.7], reload: 1.35, splash: 0,
    hitR: 0.46, homing: 0, proxR: 0, pierce: false,
  },
  solaris: {
    id: 'solaris', name: 'SOLARIS // BEAM', zh: '光束炮', element: 'solar',
    desc: '【火焰】炮弹会稍微追踪目标，爆炸能打到周围 6.8 米内的敌人。',
    unlockCost: { alloy: 520, cores: 8 }, magSize: 6, reserveMax: 48, fireRate: 0.72,
    speed: 275, damage: 4.2, pellets: 1, spread: 0, color: 0x62fff4,
    scale: [0.28, 0.28, 3.2], reload: 1.42, splash: 6.8,
    hitR: 0.78, homing: 0.35, proxR: 0.8, pierce: false,
  },
  singularity: {
    id: 'singularity', name: 'SINGULARITY // GRAV', zh: '重力炮', element: 'void',
    desc: '【削弱】把 16 米内的轻型敌机吸到一起，削弱它们后引发爆炸。',
    unlockCost: { alloy: 680, cores: 10 }, magSize: 4, reserveMax: 32, fireRate: 1.15,
    speed: 215, damage: 3.8, pellets: 1, spread: 0, color: 0xb85cff,
    scale: [0.32, 0.32, 3.4], reload: 1.55, splash: 11.0, vortex: true,
    hitR: 0.85, homing: 0.55, proxR: 1.0, pierce: false,
  },
  burst_rifle: {
    id: 'burst_rifle', name: 'TEMPEST // 3-BURST', zh: '三连发步枪', element: 'arc',
    desc: '【电弧】每次连射 3 发，弹道集中，适合瞄准远处的弱点。',
    unlockCost: { alloy: 280, cores: 4 }, magSize: 30, reserveMax: 270, fireRate: 0.28,
    speed: 285, damage: 0.92, pellets: 3, spread: 0.008, color: 0x3ef4ff,
    scale: [0.125, 0.125, 2.3], reload: 0.98, splash: 0,
    hitR: 0.44, homing: 0, proxR: 0, pierce: false,
  },
  gauss_cannon: {
    id: 'gauss_cannon', name: 'AEGIS // GAUSS', zh: '穿甲炮', element: 'void',
    desc: '【削弱】炮弹速度达每秒 520 米，能贯穿敌人。没有追踪或爆炸效果，瞄准弱点再开火。',
    unlockCost: { alloy: 460, cores: 7 }, magSize: 5, reserveMax: 40, fireRate: 0.88,
    speed: 520, damage: 7.4, pellets: 1, spread: 0, color: 0xd874ff,
    scale: [0.20, 0.20, 5.2], reload: 1.42, splash: 0,
    hitR: 0.54, homing: 0, proxR: 0, pierce: true,
  },
}

export const CORE_MODULES = [
  {
    id: 'deadeye', zh: '精准瞄准', en: 'DEADEYE OPTICS', brand: 'striker', core: 'red',
    desc: '【突袭·红】锁定范围更宽，对精英和首领的伤害 +30%，暴击率 +12%。',
    cost: { alloy: 200, cores: 2 },
  },
  {
    id: 'breaker_core', zh: '快速失衡', en: 'ACS BREAKER CORE', brand: 'striker', core: 'red',
    desc: '【突袭·红】失衡值积累加快 45%。对失衡敌人的伤害从 1.3 倍升至 1.55 倍。',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'salvo', zh: '导弹齐射', en: 'SALVO MATRIX', brand: 'striker', core: 'red',
    desc: '【突袭·红】基础齐射增至 5 发，基础冷却缩短至 7 秒。暴击伤害 +18%。',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'vampire', zh: '击杀修复', en: 'VAMPIRE SIPHON', brand: 'bulwark', core: 'blue',
    desc: '【防护·蓝】护盾上限 +12%。每次击杀恢复 160 耐久和 30 能量。',
    cost: { alloy: 160, cores: 2 },
  },
  {
    id: 'parry', zh: '强化弹反', en: 'AEGIS REFLECTOR', brand: 'bulwark', core: 'blue',
    desc: '【防护·蓝】扩大光刃弹反范围，反弹的子弹会追踪敌人，造成 3.6 倍伤害。',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'loot_magnet', zh: '自动回收', en: 'SALVAGE MAGNET', brand: 'bulwark', core: 'blue',
    desc: '【防护·蓝】回收范围扩大到 95 米，合金收入 +30%。每次击杀恢复 75 护盾。',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'capacitor', zh: '蓄力冲击', en: 'AERO CAPACITOR', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】加速飞行时蓄力。蓄力后挥刀，冲击波能击破 26 米内敌人的护盾。',
    cost: { alloy: 200, cores: 2 },
  },
  {
    id: 'wing_sync', zh: '僚机强化', en: 'FALCON DATALINK', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】影隼的伤害提高 80%，[Z] 齐射的基础冷却缩短至 7.5 秒。',
    cost: { alloy: 220, cores: 3 },
  },
  {
    id: 'overclock', zh: '超载强化', en: 'AETHER OVERCLOCK', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】超载充能加快 50%，持续时间延长至 14 秒。技能伤害 +20%。',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'vortex_core', zh: '引力漩涡', en: 'SINGULARITY CORE', brand: 'ronin', core: 'red',
    desc: '【反击·紫】挥出第三刀或挡下近战突袭时，漩涡会吸引附近的轻型敌机。',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'counter_blade', zh: '闪避反击', en: 'RONIN COUNTER', brand: 'ronin', core: 'red',
    desc: '【反击·紫】极限闪避或挡下近战突袭时恢复 180 护盾，僚机冷却缩短 4 秒。',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'survey', zh: '资源扫描', en: 'SURVEY AMPLIFIER', brand: 'ronin', core: 'yellow',
    desc: '【反击·紫】合金收入 +40%，扫描半径 +45%。扫描标记期间暴击率 +15%。',
    cost: { alloy: 150, cores: 1 },
  },
]

export const LIVERIES = [
  { id: 0, name: '经典红', en: 'CRIMSON PROTOTYPE', swatch: '#d01c32', cost: null },
  { id: 1, name: '极光蓝', en: 'AURORA COBALT', swatch: '#248ff0', cost: { alloy: 120 } },
  { id: 2, name: '沙漠黄', en: 'WASP AMBER', swatch: '#f5b82e', cost: { alloy: 160 } },
  { id: 3, name: '夜空黑', en: 'OBSIDIAN STEALTH', swatch: '#343b50', cost: { alloy: 200, cores: 2 } },
  { id: 4, name: '樱花粉', en: 'SAKURA VALKYRIE', swatch: '#f275a8', cost: { alloy: 260, cores: 3 } },
  { id: 5, name: '天空白', en: 'TITANIUM ACE', swatch: '#ebe6da', cost: { alloy: 340, cores: 4 } },
  { id: 6, name: '闪电紫', en: 'PHANTOM VIOLET', swatch: '#7a3eff', cost: { alloy: 380, cores: 5 } },
  { id: 7, name: '烈日金', en: 'SOLARIS EMPEROR', swatch: '#e8a818', cost: { alloy: 460, cores: 6 } },
]

export const UPGRADE_DEFS = [
  {
    key: 'thruster', zh: '推进器', en: 'THRUSTER CORE', max: 5,
    costs: [{ alloy: 60, cores: 0 }, { alloy: 140, cores: 1 }, { alloy: 250, cores: 3 }, { alloy: 390, cores: 5 }, { alloy: 580, cores: 7 }],
    tiers: [
      '最高速度 68 米/秒 · 能量 105',
      '最高速度 78 米/秒 · 能量 145',
      '最高速度 90 米/秒 · 能量 195',
      '最高速度 104 米/秒 · 能量 255',
      '最高速度 118 米/秒 · 能量 325',
      '最高速度 134 米/秒 · 能量 410',
    ],
  },
  {
    key: 'armor', zh: '装甲', en: 'ARMOR FRAME', max: 5,
    costs: [{ alloy: 60, cores: 0 }, { alloy: 135, cores: 1 }, { alloy: 240, cores: 2 }, { alloy: 380, cores: 4 }, { alloy: 560, cores: 7 }],
    tiers: [
      '基础耐久 1120 · 护盾 260',
      '基础耐久 1450 · 护盾 360 · 减伤 10%',
      '基础耐久 1850 · 护盾 480 · 减伤 20%',
      '基础耐久 2350 · 护盾 620 · 减伤 30%',
      '基础耐久 2950 · 护盾 790 · 减伤 40% · 自动修复',
      '基础耐久 3600 · 护盾 980 · 减伤 48% · 加快修复',
    ],
  },
  {
    key: 'weapon', zh: '枪炮', en: 'FIRE CONTROL', max: 5,
    costs: [{ alloy: 75, cores: 1 }, { alloy: 160, cores: 2 }, { alloy: 270, cores: 3 }, { alloy: 420, cores: 5 }, { alloy: 620, cores: 8 }],
    tiers: [
      '枪炮伤害 100% · 标准弹量',
      '枪炮伤害 125% · 弹量 +25%',
      '枪炮伤害 155% · 弹量 +50%',
      '枪炮伤害 190% · 弹量 +75%',
      '枪炮伤害 235% · 弹量 +100%',
      '枪炮伤害 290% · 弹量 +135%',
    ],
  },
  {
    key: 'melee', zh: '光刃', en: 'PHASE BLADE', max: 5,
    costs: [{ alloy: 70, cores: 1 }, { alloy: 155, cores: 2 }, { alloy: 265, cores: 3 }, { alloy: 400, cores: 5 }, { alloy: 590, cores: 7 }],
    tiers: [
      '伤害 8 · 突进 52 米 · 近战击杀恢复 18 能量',
      '伤害 12 · 突进 62 米 · 近战击杀恢复 45 耐久',
      '伤害 17 · 突进 74 米 · 近战击杀恢复 85 耐久',
      '伤害 23 · 突进 86 米 · 击杀恢复 160 耐久',
      '伤害 32 · 突进 98 米 · 击杀恢复 230 耐久',
      '伤害 44 · 突进 112 米 · 击杀恢复 320 耐久',
    ],
  },
  {
    key: 'scanner', zh: '扫描仪', en: 'TACTICAL SCANNER', max: 5,
    costs: [{ alloy: 55, cores: 0 }, { alloy: 125, cores: 1 }, { alloy: 220, cores: 2 }, { alloy: 340, cores: 4 }, { alloy: 500, cores: 6 }],
    tiers: [
      '半径 280 米 · 标记 10 秒',
      '半径 420 米 · 标记 14 秒 · 伤害 +4%',
      '半径 580 米 · 标记 18 秒 · 伤害 +8%',
      '半径 780 米 · 标记 25 秒 · 伤害 +13%',
      '半径 1050 米 · 标记 32 秒 · 伤害 +18%',
      '半径 1400 米 · 标记 40 秒 · 伤害 +24%',
    ],
  },
  {
    key: 'wingman', zh: '僚机「影隼」', en: 'AI WINGMAN UNIT', max: 5,
    costs: [{ alloy: 95, cores: 1 }, { alloy: 190, cores: 2 }, { alloy: 310, cores: 3 }, { alloy: 450, cores: 5 }, { alloy: 640, cores: 8 }],
    tiers: [
      '[Z] 齐射 4 枚导弹 · 恢复 240 耐久',
      '[Z] 齐射 6 枚导弹 · 恢复 380 耐久',
      '[Z] 齐射 8 枚导弹 · 恢复 540 耐久',
      '[Z] 齐射 10 枚导弹 · 恢复 740 耐久',
      '[Z] 齐射 12 枚导弹 · 恢复 980 耐久',
      '[Z] 齐射 16 枚导弹 · 恢复 1300 耐久',
    ],
  },
]

export const CHAPTERS = [
  {
    id: 1, act: 1, code: '第 1 章 · 求救信号', zh: '断谷水坝', en: 'OPERATION SILENT FREQUENCY',
    region: 'canyon', relay: 'relay_canyon', subBoss: 'sub_canyon',
    desc: '苍穹号迫降在断谷外海。封锁区里有人用你的代号求救。摧毁山脊上的中继塔，击落断谷重甲机，查清是谁在呼救。',
    mechanic: '塔的耐久剩一半时，打掉两个金色护盾节点，或飞到 28 米内按 [F]，留在塔边等它引爆。重甲机开盾后也要先打两个节点。',
    recommendBuild: '脉冲步枪',
    commsRelay: [
      { who: 'noah',   knock: true, text: '「零号，这是你三年前的求救录音。听，有人在敲舱门。两短一长。」' },
      { who: 'lujin',  text: '「零号？你还活着……别往前飞。再靠近，防空网就会朝你开火。」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「陆烬？他还活着！三年前他叛逃那天，你也失踪了。去旧船坞找找当年的黑匣子。」' },
    ],
  },
  {
    id: 2, act: 1, code: '第 2 章 · 沉船的秘密', zh: '旧船坞', en: 'OPERATION SUNKEN BLACKBOX',
    region: 'shipyard', relay: 'relay_shipyard', subBoss: 'sub_shipyard',
    desc: '陆烬被通缉了三年，却冒险出声警告你。摧毁旧船坞的中继塔，读取沉船记录，击沉船坞巡洋舰。',
    mechanic: '先击落用蓝光保护巡洋舰的支援机。巡洋舰开盾后，打掉两个护盾节点，接下来 5.6 秒伤害提高 85%。',
    recommendBuild: '霰弹枪 + 突袭套装',
    commsRelay: [
      { who: 'noah',   text: '「找到财团的命令了。他们要炸掉断谷的种子库。陆烬违抗命令，开了防空网。」' },
      { who: 'lujin',  text: '「那是谷里最后一批种子。只要防空网还在，财团的轰炸机就进不来。」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「可送药的船也进不来。医院只剩一天的药了。零号，去西边的水晶矿坑断电！」' },
    ],
  },
  {
    id: 3, act: 1, code: '第 3 章 · 谁在开火', zh: '水晶矿坑', en: 'OPERATION CALDERA CORE',
    region: 'quarry', relay: 'relay_quarry', subBoss: 'sub_quarry',
    desc: '矿坑用晶核给北部大坝供电。摧毁坑底的中继塔，击沉矿坑攻城舰，给运药船开条路。',
    mechanic: '借山壁躲开炮火。等攻城舰打完一轮，飞出去击碎两个护盾节点，再瞄准舰体开火。',
    recommendBuild: '磁轨炮 + 精准回弹',
    commsRelay: [
      { who: 'noah',   text: '「运药船在挨打！开火命令来自北边坠毁的空间站。那里的电脑接管了大坝守卫！」' },
      { who: 'lujin',  text: '「我明明给那艘船放了行……等等，防空网把我的飞机也列成了敌机！」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「运药船躲进了山洞，暂时安全。风车山的塔在跟空间站联络，去听听它在说什么。」' },
    ],
  },
  {
    id: 4, act: 1, code: '第 4 章 · 山顶的回信', zh: '风车山', en: 'OPERATION WINDSPIRE UPLINK',
    region: 'skyline', relay: 'relay_skyline', subBoss: 'sub_skyline',
    desc: '大坝守卫连陆烬也不放过。借上升气流飞到山顶吊桥，摧毁中继塔，击沉山顶重炮舰。',
    mechanic: '重炮舰开盾时会出现三个护盾节点。边绕飞边逐个击破，别停在原地瞄准。',
    recommendBuild: '猎隼 + 电弧套装',
    commsRelay: [
      { who: 'lujin',  text: '「这三年，我送去修大坝的钢材，全被空间站拿去造无人机了。零号，我来给你开路。」' },
    ],
    commsClear: [
      { who: 'noah',   text: '「大坝守卫只听空间站的命令。摧毁内湾四座中继塔，就能解除它的护盾。」' },
    ],
  },
  {
    id: 5, act: 1, code: '第 5 章 · 打开航道', zh: '北部大坝', en: 'RAID: CITADEL RECKONING',
    region: 'citadel', relay: null, subBoss: null,
    desc: '运药船还藏在山洞里。陆烬答应帮你关掉防空网。摧毁内湾四座中继塔，飞往北部大坝，击败大坝守卫。',
    mechanic: '守卫剩 65% 和 30% 耐久时会开盾。每次打碎三个护盾节点后，都有 6.2 秒能造成双倍伤害。',
    recommendBuild: '磁轨炮 + 转轮机枪',
    commsRelay: [],
    commsClear: [
      { who: 'lujin',  text: '「运药船过去了！等等……东海有十几艘船同时求救。零号，我跟你一起去。」' },
    ],
  },
  {
    id: 6, act: 2, code: '第 6 章 · 空船求救', zh: '东海沉船区', en: 'ACT II: ARCHIPELAGO DREADNOUGHT',
    region: 'archipelago', relay: 'relay_archipelago', subBoss: 'sub_archipelago',
    desc: '求救信号越来越近，海上却只有生锈的残骸。摧毁中继塔，查出信号来源，再击沉东海巡洋舰。',
    mechanic: '绕到巡洋舰侧面躲开舰头的光束。打碎三个护盾节点后，集中火力打它的反应堆。',
    recommendBuild: '电弧套装 + 闪电导弹',
    commsRelay: [
      { who: 'noah',   knock: true, text: '「十几艘船，录音里却都有那三声敲门声。空间站在重放你的求救录音！」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「中计了！无人机趁我们离开，直奔种子库去了。快去西部断崖，切断它们的电源！」' },
    ],
  },
  {
    id: 7, act: 2, code: '第 7 章 · 保住种子库', zh: '西部断崖', en: 'ACT II: OBSIDIAN FURNACE',
    region: 'badlands', relay: 'relay_badlands', subBoss: 'sub_badlands',
    desc: '无人机群已经飞过断谷。沿雷达站向上飞，摧毁中继塔，切断备用电源，再击沉断崖攻城舰。',
    mechanic: '攻城舰扫射时向侧面加速。打掉三个护盾节点，按 [V] 开启超载，趁它失去保护时猛攻。',
    recommendBuild: '突袭套装 + 爆破弹匣',
    commsRelay: [
      { who: 'lujin',  text: '「断电了！无人机掉在种子库门前……零号，三年前敲你舱门的人，是我。」' },
    ],
    commsClear: [
      { who: 'noah',   text: '「北部大裂谷传来一份救生舱记录。乘客是一对双胞胎。弹射时，舱里却只有你一个人。」' },
    ],
  },
  {
    id: 8, act: 2, code: '第 8 章 · 两短一长', zh: '北部大裂谷', en: 'ACT II FINALE: RING SOVEREIGN',
    region: 'trench', relay: 'relay_trench', subBoss: 'sub_trench',
    desc: '三年前，救生舱从这里弹出。飞进空间站残骸，摧毁中继塔和裂谷母舰，让防空网彻底停机。',
    mechanic: '母舰会不断放出无人机。打碎三个护盾节点后，按 [Z] 呼叫影隼齐射，瞄准母舰的反应堆开火。',
    recommendBuild: '重力炮 + 电弧套装',
    commsRelay: [
      { who: 'lujin',  text: '「弟弟，我把你送走，留下来启动防空网。还记得两短一长吗？小时候喊你回家，我就这么敲。」' },
    ],
    commsClear: [
      { who: 'linlan', knock: true, text: '「防空网关了。零号，刚才有人敲了敲舰桥的门。两短一长。你哥问，能去甲板接你吗？」' },
    ],
  },
]

export const PILOT_RANKS = [
  { rank: 1,  xp: 0,     zh: '见习飞行员', en: 'ROOKIE PILOT',      bonus: 0.00, hpBonus: 0.00 },
  { rank: 2,  xp: 220,   zh: '初级飞行员', en: 'CANYON RANGER',     bonus: 0.05, hpBonus: 0.03 },
  { rank: 3,  xp: 560,   zh: '正式飞行员', en: 'FJORD VANGUARD',    bonus: 0.10, hpBonus: 0.06 },
  { rank: 4,  xp: 1050,  zh: '资深飞行员', en: 'SKYARK ACE',        bonus: 0.15, hpBonus: 0.09 },
  { rank: 5,  xp: 1750,  zh: '飞行教官', en: 'TEMPEST VALKYRIE',  bonus: 0.20, hpBonus: 0.12 },
  { rank: 6,  xp: 2650,  zh: '小队长', en: 'FRONTIER CAPTAIN', bonus: 0.25, hpBonus: 0.15 },
  { rank: 7,  xp: 3800,  zh: '中队长', en: 'CRIMSON COMET',     bonus: 0.30, hpBonus: 0.18 },
  { rank: 8,  xp: 5200,  zh: '大队长', en: 'RINGSLAYER ACE',    bonus: 0.35, hpBonus: 0.21 },
  { rank: 9,  xp: 7000,  zh: '王牌飞行员', en: 'LEGENDARY ACE',     bonus: 0.40, hpBonus: 0.24 },
  { rank: 10, xp: 9400,  zh: '传奇飞行员', en: 'SKYARK SOVEREIGN',  bonus: 0.46, hpBonus: 0.28 },
]

// 8 Sector Ace Bounty Contracts (1 dedicated Ace Bounty per sector!)
export const BOUNTY_DEFS = [
  {
    id: 'b_canyon', name: '悬赏 · 断谷巡逻队', region: 'canyon',
    desc: '断谷水面上有一架护盾机和两架无人机，击落它们，清出航道。',
    x: 0, y: 22, z: -210, rewardAlloy: 170, rewardCores: 2, xp: 150,
    squad: [
      { kind: 'heavy', hpBase: 13, scale: 1.45, off: [0, 8, 0] },
      { kind: 'hunter', hpBase: 6, scale: 1.1, off: [-12, 2, 18] },
      { kind: 'hunter', hpBase: 6, scale: 1.1, off: [12, 2, -18] },
    ],
  },
  {
    id: 'b_shipyard', name: '悬赏 · 船坞护盾机', region: 'shipyard',
    desc: '旧船坞上空有三架敌机。用光刃打破领队的护盾，再对付两侧的无人机。',
    x: 290, y: 34, z: -145, rewardAlloy: 210, rewardCores: 3, xp: 180,
    squad: [
      { kind: 'heavy', hpBase: 16, scale: 1.65, off: [0, 6, 0] },
      { kind: 'hunter', hpBase: 7, scale: 1.12, off: [-22, 0, 14] },
      { kind: 'hunter', hpBase: 7, scale: 1.12, off: [22, 0, -14] },
    ],
  },
  {
    id: 'b_quarry', name: '悬赏 · 抢回晶核', region: 'quarry',
    desc: '一艘巡洋舰正从水晶矿坑运走晶核。击落护送它的狙击机，再击沉巡洋舰。',
    x: -295, y: 52, z: -165, rewardAlloy: 300, rewardCores: 4, xp: 260,
    squad: [
      { kind: 'cruiser', hpBase: 74, scale: 3.25, off: [0, 8, 0] },
      { kind: 'sniper', hpBase: 11, scale: 1.3, off: [-32, 12, -18] },
    ],
  },
  {
    id: 'b_highland', name: '悬赏 · 双瀑谷狙击手', region: 'highland',
    desc: '双瀑谷有两架狙击机和一架重甲机。绕开重甲机，先靠近狙击机再开火。',
    x: -252, y: 62, z: 135, rewardAlloy: 260, rewardCores: 3, xp: 230,
    squad: [
      { kind: 'sniper', hpBase: 11, scale: 1.35, off: [-22, 6, -12] },
      { kind: 'sniper', hpBase: 11, scale: 1.35, off: [22, 8, 12] },
      { kind: 'vanguard', hpBase: 34, scale: 2.4, off: [0, 4, 0] },
    ],
  },
  {
    id: 'b_reef', name: '悬赏 · 红礁湾海盗', region: 'reef',
    desc: '海盗躲在红礁湾的石拱和沉船之间。击毁炮艇、狙击机和两架无人机。',
    x: 278, y: 32, z: 168, rewardAlloy: 240, rewardCores: 3, xp: 210,
    squad: [
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [0, 10, 0] },
      { kind: 'sniper', hpBase: 11, scale: 1.3, off: [28, 12, -18] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [-22, 4, 16] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [18, 4, 22] },
    ],
  },
  {
    id: 'b_skyline', name: '悬赏 · 山顶伏兵', region: 'skyline',
    desc: '风车山吊桥上空有一架重甲机、一艘炮艇和一架狙击机。先躲开狙击，再逐个消灭。',
    x: 0, y: 136, z: -372, rewardAlloy: 320, rewardCores: 4, xp: 280,
    squad: [
      { kind: 'vanguard', hpBase: 38, scale: 2.45, off: [0, 10, 0] },
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [-38, 12, 0] },
      { kind: 'sniper', hpBase: 12, scale: 1.35, off: [38, 10, 0] },
    ],
  },
  {
    id: 'b_hub', name: '悬赏 · 保卫苍穹号', region: 'hub',
    desc: '一艘攻城舰正向苍穹号靠近。击毁它和随行的炮艇、无人机。',
    x: 18, y: 64, z: 96, rewardAlloy: 300, rewardCores: 4, xp: 250,
    squad: [
      { kind: 'titan', hpBase: 72, scale: 3.1, off: [0, 8, 0] },
      { kind: 'gunship', hpBase: 26, scale: 2.15, off: [-32, 0, 14] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [30, 0, 14] },
    ],
  },
  {
    id: 'b_citadel', name: '悬赏 · 大坝守军', region: 'citadel',
    desc: '北部大坝前有一艘攻城舰，还有重甲机和狙击机护航。先清除护卫，再攻击舰体。',
    x: 0, y: 74, z: -565, rewardAlloy: 420, rewardCores: 5, xp: 360,
    squad: [
      { kind: 'titan', hpBase: 82, scale: 3.25, off: [0, 10, 0] },
      { kind: 'vanguard', hpBase: 34, scale: 2.4, off: [-38, 4, 20] },
      { kind: 'sniper', hpBase: 12, scale: 1.35, off: [38, 12, 20] },
    ],
  },
  {
    id: 'b_ronin_duel', name: '悬赏 · 断谷近战队', region: 'canyon',
    desc: '两架近战机和一架拦截机冲进断谷。等近战机扑过来时挥刀反击。',
    x: 0, y: 24, z: -245, rewardAlloy: 320, rewardCores: 4, xp: 290,
    squad: [
      { kind: 'berserker', hpBase: 14, scale: 1.35, off: [0, 4, 0] },
      { kind: 'berserker', hpBase: 12, scale: 1.25, off: [-22, 6, 12] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [22, 10, -12] },
    ],
  },
  {
    id: 'b_bomber_wing', name: '悬赏 · 船坞布雷舰', region: 'shipyard',
    desc: '两艘布雷舰在旧船坞投放感应雷。等护航的拦截机靠近，开枪引爆感应雷。',
    x: 288, y: 42, z: -156, rewardAlloy: 350, rewardCores: 5, xp: 320,
    squad: [
      { kind: 'bomber', hpBase: 18, scale: 1.4, off: [-18, 8, 0] },
      { kind: 'bomber', hpBase: 18, scale: 1.4, off: [18, 10, -12] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [0, 2, 20] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [0, 14, -22] },
    ],
  },
  {
    id: 'b_archipelago', name: '悬赏 · 东海重炮舰', region: 'archipelago',
    desc: '东海沉船区有一艘重炮舰、一架支援机和一艘炮艇。先击落支援机，切断保护。',
    x: 720, y: 58, z: -260, rewardAlloy: 520, rewardCores: 6, xp: 450,
    squad: [
      { kind: 'artillery_barge', hpBase: 46, scale: 2.35, off: [0, 12, 0] },
      { kind: 'aegis_weaver', hpBase: 18, scale: 1.45, off: [-26, 6, 16] },
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [28, 4, -14] },
    ],
  },
  {
    id: 'b_badlands', name: '悬赏 · 断崖攻城舰', region: 'badlands',
    desc: '西部断崖有支援机保护攻城舰和重炮舰。击落支援机，再集中火力对付两艘战舰。',
    x: -690, y: 122, z: -480, rewardAlloy: 580, rewardCores: 7, xp: 520,
    squad: [
      { kind: 'titan', hpBase: 76, scale: 3.2, off: [0, 10, 0] },
      { kind: 'aegis_weaver', hpBase: 20, scale: 1.5, off: [-28, 14, 18] },
      { kind: 'artillery_barge', hpBase: 44, scale: 2.3, off: [32, 8, -20] },
    ],
  },
  {
    id: 'b_trench', name: '悬赏 · 裂谷机群', region: 'trench',
    desc: '北部大裂谷的母舰不断放出无人机。留意支援机、近战机和拦截机，尽快击沉母舰。',
    x: 345, y: 88, z: -1155, rewardAlloy: 660, rewardCores: 8, xp: 600,
    squad: [
      { kind: 'carrier', hpBase: 82, scale: 3.3, off: [0, 12, 0] },
      { kind: 'aegis_weaver', hpBase: 22, scale: 1.5, off: [-24, 8, 22] },
      { kind: 'berserker', hpBase: 16, scale: 1.35, off: [26, 4, -16] },
      { kind: 'interceptor', hpBase: 11, scale: 1.25, off: [0, 18, 28] },
    ],
  },
  {
    id: 'b_dreadnought_hunt', name: '悬赏 · 东海重型战舰', region: 'archipelago',
    desc: '东海重型战舰有两架王牌战机和一架支援机护航。瞄准舰背上发光的反应堆。',
    x: 685, y: 74, z: -265, rewardAlloy: 780, rewardCores: 9, xp: 680,
    squad: [
      { kind: 'dreadnought', hpBase: 260, scale: 3.85, off: [0, 14, 0] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [-34, 8, 26] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [34, 8, 26] },
      { kind: 'aegis_weaver', hpBase: 36, scale: 1.5, off: [0, 24, -22] },
    ],
  },
  {
    id: 'b_valkyrie_duel', name: '悬赏 · 山顶王牌战机', region: 'skyline',
    desc: '三架王牌战机和一架重甲机封锁了风车山吊桥。引开领头的敌机，逐个击落。',
    x: 20, y: 150, z: -365, rewardAlloy: 620, rewardCores: 7, xp: 540,
    squad: [
      { kind: 'valkyrie_ace', hpBase: 52, scale: 1.58, off: [0, 10, 0] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [-28, 6, 22] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [28, 6, -18] },
      { kind: 'vanguard', hpBase: 72, scale: 2.35, off: [0, -8, -28] },
    ],
  },
  {
    id: 'b_frontier_armada', name: '悬赏 · 断崖联合舰队', region: 'badlands',
    desc: '西部断崖上空有重型战舰和巡洋舰。先击落支援机和王牌战机，再攻击两艘战舰。',
    x: -660, y: 132, z: -470, rewardAlloy: 860, rewardCores: 10, xp: 760,
    squad: [
      { kind: 'dreadnought', hpBase: 275, scale: 3.90, off: [0, 14, 0] },
      { kind: 'cruiser', hpBase: 156, scale: 3.25, off: [-46, 6, 24] },
      { kind: 'valkyrie_ace', hpBase: 52, scale: 1.58, off: [36, 12, 20] },
      { kind: 'aegis_weaver', hpBase: 38, scale: 1.5, off: [18, 26, -24] },
    ],
  },
]

// 22 Mastery Achievements / Medals (long-term milestones with bonus Alloy + Cores!)
export const ACHIEVEMENT_DEFS = [
  { id: 'ach_first_blood', zh: '首战告捷', en: 'FIRST BLOOD', desc: '累计消灭 15 个敌人', reward: { alloy: 120, cores: 1 }, check: s => s.totalKills >= 15 },
  { id: 'ach_century',     zh: '百战老手', en: 'CENTURION ACE', desc: '累计消灭 100 个敌人', reward: { alloy: 400, cores: 5 }, check: s => s.totalKills >= 100 },
  { id: 'ach_parry',       zh: '挥刀反击', en: 'BLADE PARRY MASTER', desc: '累计弹反敌弹或近战突袭 10 次', reward: { alloy: 240, cores: 3 }, check: s => (s.totalParries || 0) >= 10 },
  { id: 'ach_dodge',       zh: '千钧一发', en: 'CHRONO PHANTOM', desc: '按 [Q] 触发 8 次极限闪避', reward: { alloy: 260, cores: 3 }, check: s => (s.career?.perfectDodges || 0) >= 8 },
  { id: 'ach_explorer',    zh: '飞遍全图', en: 'GRAND CARTOGRAPHER', desc: '发现全部 12 个地区，包括海上风电场', reward: { alloy: 460, cores: 5 }, check: s => Object.keys(REGION_TIERS).every(id => s.discovered?.includes(id)) },
  { id: 'ach_relics4',     zh: '遗迹寻宝', en: 'RELIC SEEKER', desc: '找到 4 处隐藏遗迹', reward: { alloy: 320, cores: 4 }, check: s => (s.relicsFound || []).length >= 4 },
  { id: 'ach_relics8',     zh: '遗迹收藏家', en: 'ANCIENT ARCHIVIST', desc: '找到全部 8 处隐藏遗迹', reward: { alloy: 720, cores: 9 }, check: s => (s.relicsFound || []).length >= 8 },
  { id: 'ach_subboss',     zh: '七战七胜', en: 'TITAN SLAYER', desc: '击败全部 7 个区域首领', reward: { alloy: 680, cores: 8 }, check: s => (s.subBossesCleared || []).length >= 7 },
  { id: 'ach_carrier',     zh: '切断增援', en: 'SWARM BREAKER', desc: '击沉 2 艘无人机母舰', reward: { alloy: 340, cores: 4 }, check: s => (s.career?.carriersDown || 0) >= 2 },
  { id: 'ach_weaver',      zh: '孤立敌舰', en: 'LINK BREAKER', desc: '击落 4 架支援机', reward: { alloy: 300, cores: 4 }, check: s => (s.career?.weaversDown || 0) >= 4 },
  { id: 'ach_campaign',    zh: '大坝通航', en: 'SKYARK LIBERATOR', desc: '击败大坝守卫', reward: { alloy: 420, cores: 5 }, check: s => (s.bossKills || 0) >= 1 },
  { id: 'ach_frontier',    zh: '全线断电', en: 'FRONTIER CONQUEROR', desc: '摧毁全部 7 座中继塔', reward: { alloy: 640, cores: 8 }, check: s => (s.relaysCleared || []).length >= 7 },
  { id: 'ach_apex',        zh: '击沉旗舰', en: 'APEX CONQUEROR', desc: '击败重型指挥舰', reward: { alloy: 680, cores: 8 }, check: s => (s.career?.apexKills || 0) >= 1 },
  { id: 'ach_gauntlet',    zh: '三连胜', en: 'GAUNTLET CHAMPION', desc: '完成首领连战的全部 3 轮挑战', reward: { alloy: 750, cores: 9 }, check: s => (s.career?.gauntletClears || 0) >= 1 },
  { id: 'ach_core_shatter',zh: '百发百中', en: 'CORE SHATTERER', desc: '击毁战舰上的 3 个反应堆', reward: { alloy: 420, cores: 5 }, check: s => (s.career?.coresShattered || 0) >= 3 },
  { id: 'ach_graze_master',zh: '擦身而过', en: 'BULLET DANCER', desc: '累计擦弹回能 25 次', reward: { alloy: 360, cores: 4 }, check: s => (s.career?.grazes || 0) >= 25 },
  { id: 'ach_dreadnought', zh: '以小胜大', en: 'DREADNOUGHT SLAYER', desc: '击沉 1 艘重型战舰', reward: { alloy: 640, cores: 8 }, check: s => (s.career?.dreadnoughtsDown || 0) >= 1 },
  { id: 'ach_trials',      zh: '竞速好手', en: 'APEX SPEEDSTER', desc: '在 5 条不同的赛道上完赛', reward: { alloy: 440, cores: 5 }, check: s => Object.keys(s.trialBests || {}).length >= 5 },
  { id: 'ach_arena5',      zh: '坚守五波', en: 'ARENA SURVIVOR', desc: '在无尽守卫战中守住第 5 波', reward: { alloy: 300, cores: 4 }, check: s => (s.arenaBestWave || 0) >= 5 },
  { id: 'ach_arena10',     zh: '坚守十波', en: 'ENDLESS SOVEREIGN', desc: '在无尽守卫战中守住第 10 波', reward: { alloy: 560, cores: 7 }, check: s => (s.arenaBestWave || 0) >= 10 },
  { id: 'ach_arsenal',     zh: '武器收藏家', en: 'MASTER ARMORY', desc: '解锁任意 5 把主武器', reward: { alloy: 380, cores: 4 }, check: s => (s.unlockedWeapons || []).length >= 5 },
  { id: 'ach_singularity', zh: '重力实验', en: 'SINGULARITY LORD', desc: '解锁重力炮', reward: { alloy: 420, cores: 5 }, check: s => (s.unlockedWeapons || []).includes('singularity') },
  { id: 'ach_blade30',     zh: '光刃高手', en: 'SKYBLADE MASTER', desc: '用光刃或终结技消灭 30 个敌人', reward: { alloy: 360, cores: 4 }, check: s => (s.career?.bladeKills || 0) >= 30 },
  { id: 'ach_codex',       zh: '追查往事', en: 'ARCHIVIST', desc: '回收 14 个黑匣子', reward: { alloy: 360, cores: 4 }, check: s => (s.cachesOpened || []).length >= 14 },
  { id: 'ach_storm',       zh: '雨夜飞行', en: 'STORM RIDER', desc: '在雷暴天气下消灭 10 个敌人', reward: { alloy: 260, cores: 3 }, check: s => (s.stormKills || 0) >= 10 },
]

// Rotating Tactical Contract Templates (3 always active -> auto-roll fresh orders on completion!)
export const CONTRACT_POOL = [
  { id: 'ct_kill8',   type: 'kill',          goal: 8, zh: '消灭任意 8 个敌人',         alloy: 130, cores: 1, xp: 110 },
  { id: 'ct_elite2',  type: 'elite_kill',    goal: 2, zh: '消灭 2 个精英或大型敌人',    alloy: 170, cores: 2, xp: 140 },
  { id: 'ct_blade4',  type: 'blade_kill',    goal: 4, zh: '用光刃或终结技消灭 4 个敌人',  alloy: 160, cores: 2, xp: 135 },
  { id: 'ct_dodge2',  type: 'dodge_parry',   goal: 2, zh: '完成 2 次极限闪避或弹反', alloy: 180, cores: 2, xp: 150 },
  { id: 'ct_missile4',type: 'missile_kill',  goal: 4, zh: '用导弹消灭 4 个敌人',  alloy: 150, cores: 1, xp: 125 },
  { id: 'ct_shield3', type: 'shield_break',  goal: 3, zh: '击破敌人的护盾 3 次',     alloy: 165, cores: 2, xp: 130 },
  { id: 'ct_storm4',  type: 'storm_kill',    goal: 4, zh: '在雷暴中消灭 4 个敌人',    alloy: 190, cores: 2, xp: 155 },
  { id: 'ct_od4',     type: 'overdrive_kill',goal: 4, zh: '在超载期间消灭 4 个敌人',  alloy: 175, cores: 2, xp: 145 },
  { id: 'ct_style',   type: 'style_s',       goal: 1, zh: '战斗评价达到 S 级或以上', alloy: 160, cores: 2, xp: 140 },
  { id: 'ct_loot2',   type: 'loot_node',     goal: 2, zh: '采集晶核或回收黑匣子 2 次',      alloy: 140, cores: 1, xp: 120 },
]

// Hidden Endgame Super-Boss Raid Definition
export const APEX_RAID_DEF = {
  id: 'apex_warden',
  name: '重型指挥舰',
  en: 'ENDGAME APEX SUPER-BOSS RAID',
  desc: '北部大坝的水库上空出现一艘重型指挥舰，旁边有无人机母舰护航。击沉指挥舰可获得 8 枚晶核和合金。',
  x: 0, y: 78, z: -742,
  rewardAlloy: 680, rewardCores: 8, xp: 560,
}

// 3-Round Boss-Rush Endgame Mode: TITAN GAUNTLET
export const GAUNTLET_DEF = {
  id: 'titan_gauntlet',
  name: '首领连战',
  en: '3-STAGE BOSS-RUSH ENDGAME',
  desc: '连打 3 轮，先迎战先锋舰，再对付重型炮舰，最后挑战守卫舰和护航母舰。通关奖励为 900 合金和 12 晶核。',
  rewardAlloy: 900, rewardCores: 12, xp: 800,
}

// 15-Class Enemy Tactical Bestiary & Weak-Point Intel
export const ENEMY_BESTIARY = [
  { id: 'hunter',          zh: '无人机', en: 'HUNTER DRONE', tier: '轻型敌机', tactic: '喜欢从侧面绕过来连射。转身用步枪点射，靠近后也能用光刃解决。' },
  { id: 'interceptor',     zh: '拦截机', en: 'CRIMSON ACE', tier: '高速敌机', tactic: '会绕着你飞，朝你前进的方向开火。突然改变方向，等它转弯时用磁轨炮打。' },
  { id: 'bomber',          zh: '布雷舰', en: 'THUNDER MINELAYER', tier: '空中布雷', tactic: '会在空中投放感应雷。等敌机靠近感应雷，再开枪把雷引爆。' },
  { id: 'berserker',       zh: '近战机', en: 'RONIN STRIKER', tier: '近身突袭', tactic: '出现红线后会冲过来。快撞上时挥刀或按 [Q] 闪避，让它失衡 3.6 秒。' },
  { id: 'aegis_weaver',    zh: '支援机', en: 'AEGIS WEAVER', tier: '保护友军', tactic: '用蓝色光线保护附近的战舰。先击落它，能打破相连战舰的护盾，让战舰失衡。' },
  { id: 'heavy',           zh: '护盾机', en: 'AEGIS HEAVY', tier: '护盾防御', tactic: '蓝色护盾能挡下大部分机枪伤害。用脉冲步枪、霰弹枪或光刃都能一击破盾。' },
  { id: 'sniper',          zh: '狙击机', en: 'PEREGRINE SNIPER', tier: '远程狙击', tactic: '用红色激光瞄准，靠近时会后退。等它快开火时按 [Q] 闪避，然后冲上去还击。' },
  { id: 'gunship',         zh: '炮艇', en: 'VIPER GUNSHIP', tier: '重型火力', tactic: '会轮流用机炮和导弹攻击。向侧面绕飞，连续命中让它失衡，再近身追击。' },
  { id: 'vanguard',        zh: '重甲机', en: 'CRIMSON VANGUARD', tier: '重装敌机', tactic: '肩部发射导弹，手臂装有重炮。贴近后用光刃连续攻击，别给它拉开距离的机会。' },
  { id: 'artillery_barge', zh: '重炮舰', en: 'SIEGE ARTILLERY', tier: '远程炮击', tactic: '炮弹会成片落下。保持移动，等它打完一轮，瞄准舰背上发光的反应堆。' },
  { id: 'turret',          zh: '防空炮', en: 'AA FLAK TURRET', tier: '地面炮台', tactic: '固定在大坝和哨站附近，射速很快。用磁轨炮远距离射击，或按 [X] 呼叫母舰炮击。' },
  { id: 'cruiser',         zh: '巡洋舰', en: 'AEGIS SKY-CRUISER', tier: '大型战舰', tactic: '舰头会发射光束，两侧还有导弹。绕到上方打反应堆，更容易让它失衡。' },
  { id: 'titan',           zh: '攻城舰', en: 'SIEGE TITAN', tier: '重型火力', tactic: '护盾很厚，还会用光束扫射。按 [Z] 呼叫影隼齐射，破盾后按 [V] 开启超载。' },
  { id: 'carrier',         zh: '无人机母舰', en: 'SWARM CARRIER', tier: '空中增援', tactic: '会不断从机库放出无人机。别追着小飞机跑，先击沉母舰，切断增援。' },
  { id: 'boss',            zh: '大坝守卫和重型指挥舰', en: 'ORBITAL & APEX WARDEN', tier: '大型首领', tactic: '耐久剩 65% 和 30% 时会开盾。避开旋转的弹幕，打碎三个金色护盾节点，接下来 6.2 秒伤害翻倍。' },
]

export function ensureContracts(state) {
  if (!Array.isArray(state.contracts)) state.contracts = []
  const have = new Set(state.contracts.map(c => c.id))
  const avail = CONTRACT_POOL.filter(t => !have.has(t.id))
  while (state.contracts.length < 3 && avail.length > 0) {
    const idx = Math.floor(Math.random() * avail.length)
    const pick = avail.splice(idx, 1)[0]
    state.contracts.push({ id: pick.id, prog: 0 })
  }
  return state.contracts
}

export function advanceContract(state, type, amount = 1) {
  ensureContracts(state)
  const completed = []
  for (let i = state.contracts.length - 1; i >= 0; i--) {
    const c = state.contracts[i]
    const def = CONTRACT_POOL.find(t => t.id === c.id)
    if (!def || def.type !== type) continue
    c.prog = Math.min(def.goal, (c.prog || 0) + amount)
    if (c.prog >= def.goal) {
      completed.push(def)
      state.contracts.splice(i, 1)
    }
  }
  if (completed.length) ensureContracts(state)
  return completed
}

export const LORE_LOGS = [
  { needPods: 1,  title: '档案 01 · 第一次封锁', text: '五十年前，一场地磁暴让大坝守卫把所有飞机都当成了敌机。那是防空网第一次封锁断谷的天空。' },
  { needPods: 4,  title: '档案 02 · 矿工的留言', text: '水晶矿坑刚挖出第一批晶核，整座矿山就开始震动。我们封了矿坑上空，怕能量泄漏，伤到飞行员。' },
  { needPods: 8,  title: '档案 03 · 吊桥撤离记录', text: '我关了风车山的发电机，剪断了通往吊桥的电缆。炮声停了几秒。等我跑到桥头，它又响了。' },
  { needPods: 12, title: '档案 04 · 赤潮号的遗言', text: '赤潮号去关闭信号塔，搁浅在红礁湾的石拱旁。船长把配对密码留给了我们。有了它，影隼就能跟破空一起飞。' },
  { needPods: 16, title: '档案 05 · 断成两截的战舰', text: '无畏号在东海遭到炮击，沉入海底。船身断成了两截，主机还在发信号。每隔十秒，接收器就亮一次。' },
  { needPods: 19, title: '档案 06 · 差了三秒', text: '西部断崖的三座雷达站一起发出停机命令。再过三秒，太空电梯就能停下了。空间站的无人机群却在这时切断了信号。' },
  { needPods: 22, title: '档案 07 · 失踪名单', text: '22 个黑匣子都找齐了。我们把失踪者的名字贴在苍穹号的餐厅里。第二天早上，有人用铅笔划掉了自己的名字。' },
]

export function getPilotRank(xp = 0) {
  let cur = PILOT_RANKS[0], next = PILOT_RANKS[1] || null
  for (let i = 0; i < PILOT_RANKS.length; i++) {
    if (xp >= PILOT_RANKS[i].xp) { cur = PILOT_RANKS[i]; next = PILOT_RANKS[i + 1] || null }
  }
  const pct = next ? Math.min(1, (xp - cur.xp) / Math.max(1, next.xp - cur.xp)) : 1
  return { ...cur, next, pct }
}

// Old v4 saves only tracked lifetime kills. A new campaign resets the
// current dam without touching lifetime achievements or difficulty unlocks.
export function damCleared(state) {
  return state.campaignDamCleared ?? (state.bossKills > 0)
}

export function getCurrentChapter(state) {
  const rels = state.relaysCleared || []
  const subs = state.subBossesCleared || []
  for (const ch of CHAPTERS) {
    if (ch.id === 5) {
      if (!damCleared(state)) return ch
    } else if (ch.relay && ch.subBoss) {
      if (!rels.includes(ch.relay) || !subs.includes(ch.subBoss)) return ch
    } else if (ch.relay) {
      if (!rels.includes(ch.relay)) return ch
    }
  }
  return { id: 9, act: 2, code: 'ENDGAME', zh: '主线已通关', en: 'ENDLESS HORIZON', desc: '八章主线已完成。还可以挑战重型指挥舰、首领连战和无尽守卫战，寻找 8 处遗迹，收集 25 枚勋章。' }
}

export function defaultState() {
  const s = {
    alloy: 90,
    cores: 0,
    xp: 0,
    upgrades: { thruster: 0, armor: 0, weapon: 0, melee: 0, scanner: 0, wingman: 0 },
    chassis: 'valkyrie',
    unlockedChassis: ['valkyrie'],
    primary: 'pulse',
    unlockedWeapons: ['pulse'],
    unlockedModules: [],
    equippedModules: [],
    unlockedExotics: [],
    equippedExotic: null,
    loadouts: [null, null, null], // 3 custom Division/Destiny saved loadout preset slots!
    storyLog: [], // unlocked dialogue entries { who, text, ch }
    livery: 0,
    secondary: 'blade', // 'blade' OR any unlocked weapon id for Dual-Gun loadout!
    unlockedLiveries: [0],
    discovered: ['hub', 'canyon'],
    relaysCleared: [],
    subBossesCleared: [],
    relicsFound: [],
    cachesOpened: [],
    crystalsMined: [],
    ringsCleared: [],
    bountiesCleared: [],
    achievements: [],
    contracts: [],
    trialBests: {},
    trialPrecision: {},
    operations: {},
    operationCheckpoints: {},
    arenaBestWave: 0,
    bossKills: 0, campaignDamCleared: null,
    threatLevel: 1,
    totalKills: 0,
    totalParries: 0,
    stormKills: 0,
    playTimeSec: 0,
    weatherMode: 'auto', // 'auto' | 'dusk' | 'noon' | 'sunset' | 'storm'
    difficulty: 'standard', // 'standard' | 'ace' | 'inferno'
    tutorialDone: false,
    showDamageNums: true,
    wingmanEnabled: true,
    settings: { volMaster: 0.94, volSfx: 1.0, volBgm: 1.0, volRadio: 1.0, mouseSens: 1.0, aimAssist: true },
    career: { perfectDodges: 0, bladeKills: 0, distanceKm: 0, maxHeat: 0, maxStyle: 0, contractsDone: 0, carriersDown: 0, weaversDown: 0, apexKills: 0, gauntletClears: 0, fastestBossSec: 0, totalAlloyEarned: 0 },
    waypoint: null,
  }
  ensureContracts(s)
  return s
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? readProgress(JSON.parse(raw), false) : defaultState()
  } catch {
    return defaultState()
  }
}

// A pasted v4 save must receive the same defaults as a save opened from disk.
export function readProgress(parsed, importing = true) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (importing && !Number.isFinite(parsed.alloy))) {
    throw new Error('存档格式无效')
  }
  const base = defaultState()
  parsed = { ...parsed }
  delete parsed.__proto__
  for (const [key, value] of Object.entries(base)) {
    if (Array.isArray(value) && key in parsed && !Array.isArray(parsed[key])) {
      if (importing) throw new Error('存档列表无效')
      delete parsed[key]
    }
  }
  const merged = {
    ...base,
    ...parsed,
    upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
    settings: { ...base.settings, ...(parsed.settings || {}) },
    career: { ...base.career, ...(parsed.career || {}) },
    trialBests: { ...(parsed.trialBests || {}) },
    trialPrecision: { ...(parsed.trialPrecision || {}) },
    operations: { ...parsed.operations },
    operationCheckpoints: { ...parsed.operationCheckpoints },
  }
  if (!Object.hasOwn(WEAPONS, merged.primary) || !merged.unlockedWeapons.includes(merged.primary)) merged.primary = 'pulse'
  if (!Array.isArray(merged.unlockedChassis) || !merged.unlockedChassis.length) merged.unlockedChassis = ['valkyrie']
  if (!CHASSIS_FRAMES[merged.chassis]) merged.chassis = 'valkyrie'
  if (!Array.isArray(merged.relicsFound)) merged.relicsFound = []
  if (!Array.isArray(merged.unlockedExotics)) merged.unlockedExotics = []
  if (merged.equippedExotic && !EXOTIC_CORES.some(e => e.id === merged.equippedExotic)) merged.equippedExotic = null
  if (!Array.isArray(merged.loadouts) || merged.loadouts.length < 3) merged.loadouts = [null, null, null]
  if (!Array.isArray(merged.storyLog)) merged.storyLog = []
  if (merged.secondary !== 'blade' && (!WEAPONS[merged.secondary] || !(merged.unlockedWeapons || []).includes(merged.secondary))) merged.secondary = 'blade'
  ensureContracts(merged)
  return merged
}

export function saveProgress(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem('inkrun_sandbox_v3')
    localStorage.removeItem('inkrun_sandbox_v2')
    localStorage.removeItem('inkrun_sandbox_v1')
  } catch {}
  return defaultState()
}

export function canAfford(state, cost) {
  if (!cost) return true
  return state.alloy >= (cost.alloy || 0) && state.cores >= (cost.cores || 0)
}

export function spend(state, cost) {
  if (!canAfford(state, cost)) return false
  state.alloy -= cost.alloy || 0
  state.cores -= cost.cores || 0
  saveProgress(state)
  return true
}

export function hasModule(state, id) {
  return Array.isArray(state.equippedModules) && state.equippedModules.includes(id)
}

// Compute Division-2 / Destiny-2 Build Summary: Red/Blue/Yellow Core Tiers, Active Brand Set 2pc/3pc & Exotic!
export function getBuildSummary(state) {
  const frame = CHASSIS_FRAMES[state.chassis] || CHASSIS_FRAMES.valkyrie
  const cores = { red: frame.cores?.red || 1, blue: frame.cores?.blue || 1, yellow: frame.cores?.yellow || 1 }
  const brandCounts = { striker: 0, bulwark: 0, arc_proto: 0, ronin: 0 }
  for (const mid of (state.equippedModules || [])) {
    const m = CORE_MODULES.find(x => x.id === mid)
    if (!m) continue
    if (m.brand && brandCounts[m.brand] !== undefined) brandCounts[m.brand]++
    if (m.core && cores[m.core] !== undefined) cores[m.core]++
  }
  const exotic = EXOTIC_CORES.find(e => e.id === state.equippedExotic) || null
  if (exotic && cores[exotic.core] !== undefined) cores[exotic.core]++
  if (brandCounts.arc_proto >= 2) cores.yellow += 2

  const activeSets = []
  for (const [bid, cnt] of Object.entries(brandCounts)) {
    if (cnt >= 2) activeSets.push({ ...BRAND_SETS[bid], count: cnt, tier: cnt >= 3 ? 3 : 2 })
  }
  const archetype = brandCounts.striker >= 2 ? '连射突袭'
    : brandCounts.arc_proto >= 2 ? '连锁电弧'
      : brandCounts.bulwark >= 2 ? '护盾防护'
        : brandCounts.ronin >= 2 ? '近战反击'
          : cores.red >= 3 ? '强化火力'
            : cores.yellow >= 3 ? '强化技能'
              : cores.blue >= 3 ? '重型装甲'
                : '攻守均衡'
  return { cores, brandCounts, activeSets, exotic, archetype }
}

export function getStats(state, activeGunId = null) {
  const u = state.upgrades
  const w = WEAPONS[activeGunId || state.primary] || WEAPONS.pulse
  const frame = CHASSIS_FRAMES[state.chassis] || CHASSIS_FRAMES.valkyrie
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.standard
  const rank = getPilotRank(state.xp || 0)
  const rankMul = 1 + rank.bonus
  const rankHpMul = 1 + (rank.hpBonus || 0)
  const build = getBuildSummary(state)

  // Permanent Exploration Relic Vault passive multipliers!
  const rel = { hp: 1, shield: 1, dmg: 1, speed: 1, blade: 1, loot: 1, overdrive: 1, energy: 1 }
  for (const rid of (state.relicsFound || [])) {
    const rv = RELIC_VAULTS.find(v => v.id === rid)
    if (rv && rel[rv.stat] !== undefined) rel[rv.stat] += rv.bonus
  }

  const thLv = Math.min(5, u.thruster || 0)
  const armorLv = Math.min(5, u.armor || 0)
  const wepLv = Math.min(5, u.weapon || 0)
  const melLv = Math.min(5, u.melee || 0)
  const scLv = Math.min(5, u.scanner || 0)
  const wLv = Math.min(5, u.wingman || 0)
  const magMul = [1, 1.25, 1.5, 1.75, 2.0, 2.35][wepLv]

  const hasSurvey = hasModule(state, 'survey')
  const hasSalvo = hasModule(state, 'salvo')
  const hasVampire = hasModule(state, 'vampire')
  const hasParry = hasModule(state, 'parry')
  const hasDeadeye = hasModule(state, 'deadeye')
  const hasCapacitor = hasModule(state, 'capacitor')
  const hasWingSync = hasModule(state, 'wing_sync')
  const hasOverclock = hasModule(state, 'overclock')
  const hasVortexCore = hasModule(state, 'vortex_core')
  const hasCounterBlade = hasModule(state, 'counter_blade')
  const hasLootMagnet = hasModule(state, 'loot_magnet')
  const hasBreakerCore = hasModule(state, 'breaker_core')

  // Core Attribute & Brand Set multipliers!
  const redTier = build.cores.red
  const blueTier = build.cores.blue
  const yellowTier = build.cores.yellow
  const bulwark2 = build.brandCounts.bulwark >= 2
  const bulwark3 = build.brandCounts.bulwark >= 3
  const arc2 = build.brandCounts.arc_proto >= 2
  const arc3 = build.brandCounts.arc_proto >= 3
  const striker2 = build.brandCounts.striker >= 2
  const striker3 = build.brandCounts.striker >= 3
  const ronin2 = build.brandCounts.ronin >= 2
  const ronin3 = build.brandCounts.ronin >= 3

  const critChance = Math.min(0.75, 0.10 + redTier * 0.055 + (hasDeadeye ? 0.12 : 0))
  const critDmg = 1.42 + redTier * 0.08 + (hasSalvo ? 0.18 : 0)
  const skillHaste = Math.max(0.45, (1 - yellowTier * 0.055) * (arc2 ? 0.74 : 1.0))
  const skillDmgMul = 1 + yellowTier * 0.10 + (hasOverclock ? 0.20 : 0)
  const shieldCoreMul = (1 + blueTier * 0.08) * (bulwark2 ? 1.30 : 1.0) * (hasVampire ? 1.12 : 1.0)
  const redDmgMul = 1 + redTier * 0.045

  return {
    rank,
    frame,
    difficulty: diff,
    build,
    exoticId: build.exotic?.id || null,
    striker2, striker3, bulwark2, bulwark3, arc2, arc3, ronin2, ronin3,
    critChance, critDmg, skillHaste, skillDmgMul,
    relicCount: (state.relicsFound || []).length,
    enemyDmgMul: diff.enemyDmg,
    enemyHpMul: diff.enemyHp,
    enemyRateMul: diff.enemyRate,
    moduleSlots: frame.moduleSlots || 2,
    maxHp: Math.round([1120, 1450, 1850, 2350, 2950, 3600][armorLv] * frame.hpMul * rankHpMul * rel.hp * (1 + blueTier * 0.05)),
    maxShield: Math.round([260, 360, 480, 620, 790, 980][armorLv] * frame.shieldMul * rankHpMul * rel.shield * shieldCoreMul),
    shieldRegenRate: Math.round([80, 110, 148, 195, 250, 315][armorLv] * frame.shieldMul * rel.shield * (1 + blueTier * 0.07)),
    shieldDelay: Math.max(2.6, (frame.id === 'bastion' ? 4.4 : 5.5) - blueTier * 0.25),
    dmgResist: Math.min(0.72, [0, 0.10, 0.20, 0.30, 0.40, 0.48][armorLv] + (frame.resistAdd || 0) + blueTier * 0.025),
    hpRegen: armorLv >= 5 ? 42 : armorLv >= 4 ? 26 : 0,
    maxEn: Math.round([105, 145, 195, 255, 325, 410][thLv] * frame.enMul * rel.energy),
    boostSpeed: Math.round([68, 78, 90, 104, 118, 134][thLv] * frame.spdMul * rel.speed),
    cruiseSpeed: Math.round([25, 29, 33, 38, 43, 49][thLv] * frame.spdMul * rel.speed),
    enDrain: [28, 24, 20, 16, 13, 10][thLv],
    enRegen: Math.round([18, 24, 32, 42, 54, 68][thLv] * rel.energy),
    weapon: w,
    magSize: Math.round(w.magSize * magMul),
    reserveMax: Math.round(w.reserveMax * magMul),
    reloadTime: w.reload * [1, 0.92, 0.84, 0.72, 0.62, 0.54][wepLv],
    weaponDmg: w.damage * [1, 1.25, 1.55, 1.9, 2.35, 2.9][wepLv] * rankMul * frame.dmgMul * rel.dmg * redDmgMul,
    bladeDmg: [8, 12, 17, 23, 32, 44][melLv] * rankMul * frame.bladeMul * rel.blade * (1 + redTier * 0.05),
    lungeRange: [52, 62, 74, 86, 98, 112][melLv] + (frame.lungeAdd || 0),
    waveEverySlash: !!frame.waveEverySlash,
    grazeMul: frame.grazeMul || 1.0,
    dodgeSlowDur: Math.min(1.15, (frame.dodgeSlowDur || 1.0) * 0.80),
    dodgeDmgBonus: frame.dodgeDmgBonus ? 1.18 : 1.12,
    killEnGain: [18, 26, 36, 50, 65, 82][melLv] + (hasVampire ? 30 : 0),
    killHpGain: [0, 45, 85, 160, 230, 320][melLv] + (hasVampire ? 160 : 0),
    killShieldGain: hasLootMagnet ? 75 : 0,
    lootMagnetRange: hasLootMagnet ? 95 : 42,
    acsMul: hasBreakerCore ? 1.45 : 1.0,
    staggerCritMul: hasBreakerCore ? 1.55 : 1.30,
    scanRadius: Math.round([280, 420, 580, 780, 1050, 1400][scLv] * (hasSurvey ? 1.45 : 1)),
    scanDuration: [10, 14, 18, 25, 32, 40][scLv],
    scanBonus: [1.0, 1.04, 1.08, 1.13, 1.18, 1.24][scLv],
    missileCount: (hasSalvo ? 5 : 3) + (frame.extraMissiles ? 1 : 0),
    missileCd: Math.max(3.2, (hasSalvo ? 7.0 : 8.5) * skillHaste),
    lootMul: (hasSurvey ? 1.4 : 1.0) * (hasLootMagnet ? 1.3 : 1.0) * rel.loot * diff.rewardMul,
    radarRange: hasSurvey ? 780 : 560,
    parryRadiusSq: (hasParry ? 32 : 16) * (frame.id === 'phantom' ? 1.45 : 1.0),
    parryDmgMul: hasParry ? 3.6 : 1.0,
    parryHoming: hasParry,
    lockDot: hasDeadeye ? 0.875 : 0.905,
    eliteDmgMul: hasDeadeye ? 1.30 : 1.0,
    empCapacitor: hasCapacitor,
    overdriveDur: hasOverclock ? 14.0 : 10.0,
    overdriveGainMul: (hasOverclock ? 1.5 : 1.0) * rel.overdrive * (1 + yellowTier * 0.08),
    vortexCore: hasVortexCore,
    counterBlade: hasCounterBlade,
    surveyCrit: hasSurvey,
    // AI Wingman "Shadow Falcon-02" stats
    wingDmg: [1.0, 1.45, 2.0, 2.8, 3.8, 5.0][wLv] * (hasWingSync ? 1.8 : 1.0) * rankMul * skillDmgMul,
    wingFireRate: [0.82, 0.66, 0.52, 0.40, 0.32, 0.25][wLv],
    wingStrikeMissiles: [4, 6, 8, 10, 12, 16][wLv],
    wingStrikeHeal: [240, 380, 540, 740, 980, 1300][wLv],
    wingStrikeCd: Math.max(4.5, (hasWingSync ? 7.5 : 13.5) * skillHaste),
  }
}
