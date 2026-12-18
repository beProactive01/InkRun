// Complete Mature 3+ Hour Game Progression Ecosystem:
// 4 Chassis Frames | 5 Weapons | 8 Core Modules (up to 3 Slots) | 6 Upgrade Trees (incl. AI Wingman)
// 5-Chapter Story + Apex Super-Boss Raid | 8 Sector Bounties | 3 Rotating Tactical Contracts
// 4 Speed Trials | Endless Wave Arena | 15 Mastery Medals | 7-Class Bestiary | Career Dossier
const KEY = 'inkrun_sandbox_v4'

export const REGION_TIERS = {
  hub:         { tier: 1, tag: 'SAFE', hpMul: 1.00, dmgMul: 1.00, lootMul: 1.00, color: '#42d7f6' },
  canyon:      { tier: 1, tag: 'LV.1 断谷前线', hpMul: 1.00, dmgMul: 1.00, lootMul: 1.05, color: '#42d7f6' },
  shipyard:    { tier: 2, tag: 'LV.2 峡湾战区', hpMul: 1.30, dmgMul: 1.15, lootMul: 1.45, color: '#5ce8a0' },
  quarry:      { tier: 2, tag: 'LV.2 峡湾战区', hpMul: 1.32, dmgMul: 1.15, lootMul: 1.50, color: '#5ce8a0' },
  reef:        { tier: 2, tag: 'LV.2 峡湾战区', hpMul: 1.28, dmgMul: 1.14, lootMul: 1.45, color: '#5ce8a0' },
  highland:    { tier: 2, tag: 'LV.2 峡湾战区', hpMul: 1.35, dmgMul: 1.18, lootMul: 1.55, color: '#5ce8a0' },
  skyline:     { tier: 3, tag: 'LV.3 高空要塞', hpMul: 1.68, dmgMul: 1.32, lootMul: 1.95, color: '#ffbb59' },
  citadel:     { tier: 3, tag: 'LV.3 巨坝核心', hpMul: 1.78, dmgMul: 1.36, lootMul: 2.10, color: '#ffbb59' },
  archipelago: { tier: 4, tag: 'LV.4 终焉外域', hpMul: 2.15, dmgMul: 1.48, lootMul: 2.65, color: '#ff4b72' },
  badlands:    { tier: 4, tag: 'LV.4 终焉外域', hpMul: 2.25, dmgMul: 1.52, lootMul: 2.80, color: '#ff4b72' },
  trench:      { tier: 4, tag: 'LV.4 终焉外域', hpMul: 2.38, dmgMul: 1.58, lootMul: 3.00, color: '#d072ff' },
}

export function getRegionTier(regionId) {
  return REGION_TIERS[regionId] || REGION_TIERS.canyon
}

// 8 Hidden Exploration Relic Vaults (each grants a PERMANENT passive buff + core burst!)
export const RELIC_VAULTS = [
  { id: 'relic_canyon',      region: 'canyon',      zh: '断谷古闸核心',   stat: 'hp',       bonus: 0.08, label: '永久 +8% 最大耐久',     x: -44,  y: 26,  z: -286, rewardAlloy: 160, rewardCores: 2, xp: 140 },
  { id: 'relic_shipyard',    region: 'shipyard',    zh: '沉船反应堆芯',   stat: 'shield',   bonus: 0.10, label: '永久 +10% 蓝盾容量',    x: 342,  y: 24,  z: -110, rewardAlloy: 200, rewardCores: 2, xp: 170 },
  { id: 'relic_quarry',      region: 'quarry',      zh: '晶脉共鸣原石',   stat: 'dmg',      bonus: 0.07, label: '永久 +7% 全枪械伤害',   x: -350, y: 22,  z: -214, rewardAlloy: 210, rewardCores: 2, xp: 180 },
  { id: 'relic_reef',        region: 'reef',        zh: '赤潮推进秘匣',   stat: 'speed',    bonus: 0.06, label: '永久 +6% 飞行极速',     x: 342,  y: 18,  z: 166,  rewardAlloy: 200, rewardCores: 2, xp: 170 },
  { id: 'relic_highland',    region: 'highland',    zh: '双瀑灵能棱镜',   stat: 'blade',    bonus: 0.12, label: '永久 +12% 光刃与剑气伤', x: -254, y: 46,  z: 148,  rewardAlloy: 220, rewardCores: 2, xp: 190 },
  { id: 'relic_archipelago', region: 'archipelago', zh: '无畏舰主控核',   stat: 'loot',     bonus: 0.15, label: '永久 +15% 合金与经验',   x: 734,  y: 34,  z: -248, rewardAlloy: 340, rewardCores: 4, xp: 280 },
  { id: 'relic_badlands',    region: 'badlands',    zh: '黑曜熔炉模块',   stat: 'overdrive',bonus: 0.16, label: '永久 +16% 超载充能',     x: -790, y: 126, z: -560, rewardAlloy: 360, rewardCores: 4, xp: 300 },
  { id: 'relic_trench',      region: 'trench',      zh: '星环奇点秘钥',   stat: 'energy',   bonus: 0.12, label: '永久 +12% 能量与回复',   x: 355,  y: 44,  z: -1165,rewardAlloy: 420, rewardCores: 5, xp: 350 },
]

export const DIFFICULTIES = {
  standard: {
    id: 'standard', zh: '标准模式', en: 'STANDARD',
    desc: '高强度硬核空战体验，敌军火力与装甲全面强化。',
    enemyDmg: 1.35, enemyHp: 1.0, enemyRate: 0.82, rewardMul: 1.0, color: '#42d7f6',
  },
  ace: {
    id: 'ace', zh: '王牌模式', en: 'ACE PILOT',
    desc: '敌军火力与机动显著提升，全额合金与经验收益 +35%！',
    enemyDmg: 1.78, enemyHp: 1.28, enemyRate: 0.68, rewardMul: 1.35, color: '#ffbb59',
  },
  inferno: {
    id: 'inferno', zh: '炼狱模式', en: 'INFERNO',
    desc: '极限弹幕与高侵略 AI 协同，全额合金与经验收益 +80%！',
    enemyDmg: 2.32, enemyHp: 1.62, enemyRate: 0.56, rewardMul: 1.80, color: '#e22a67',
  },
}

export const ELEMENTS = {
  solar: { id: 'solar', zh: '烈焰', en: 'SOLAR', color: '#ff8a2e', icon: '🔥', desc: '叠加灼烧，叠满触发大范围烈焰引爆 (IGNITION)' },
  arc:   { id: 'arc',   zh: '电弧', en: 'ARC',   color: '#46ecff', icon: '⚡', desc: '高效破除蓝盾并弹射 32m 连锁电弧 (JOLT)' },
  void:  { id: 'void',  zh: '虚空', en: 'VOID',  color: '#c26cff', icon: '✦', desc: '施加 25% 虚空易伤 (WEAKEN) 与紫晶爆破' },
}

export const BRAND_SETS = {
  striker: {
    id: 'striker', zh: '赤红火控 · 突袭者', en: 'STRIKER // RED', core: 'red', color: '#ff4868',
    p2: '【2件】连续命中叠层（上限25层，每层枪伤+2.5%、射速+1%）',
    p3: '【3件】15层以上暴击触发灼烧且无视 35% 敌方护盾减伤',
  },
  bulwark: {
    id: 'bulwark', zh: '圣盾堡垒 · 铸造厂', en: 'BULWARK // BLUE', core: 'blue', color: '#42b8ff',
    p2: '【2件】蓝盾上限+30%，击坠或破盾获赠虚空过充护盾',
    p3: '【3件】蓝盾存在时额外减伤+18%，弹反/光刃施加虚空易伤',
  },
  arc_proto: {
    id: 'arc_proto', zh: '电弧协议 · 技师网', en: 'ARC PROTOCOL // YELLOW', core: 'yellow', color: '#ffcf40',
    p2: '【2件】技能阶级+2，导弹/僚机/轨道炮冷却-26%，技能触发连锁电弧',
    p3: '【3件】破盾/击杀返还 32% 导弹与超载充能，超载期周期释放链电',
  },
  ronin: {
    id: 'ronin', zh: '修罗影流 · 鬼武者', en: 'RONIN // VOID', core: 'red', color: '#c46bff',
    p2: '【2件】闪避/光刃触发 4s「影步」（暴击率+45%、移速+18%）',
    p3: '【3件】剑气与黑洞施加「虚空引爆」，目标受后续伤害连环爆破',
  },
}

export const EXOTIC_CORES = [
  {
    id: 'solaris_crown', zh: '太阳神之冠', en: 'SOLARIS CROWN', element: 'solar', core: 'red', color: '#ff9632',
    tag: '烈焰引爆核心',
    desc: '【异域特效】连续命中 6 发在目标处引爆「烈焰新星」(24m 高额灼烧爆破) 并瞬间装填 50% 弹匣！',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'pale_ghost', zh: '苍白幽灵', en: 'PALE GHOST', element: 'arc', core: 'red', color: '#ff5296',
    tag: '狙击永动核心',
    desc: '【异域特效】弱点/失衡暴击立即返还 1 发弹药，并使下一发枪械伤害提升 +40%（最高叠 2 层）！',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'mjolnir_coil', zh: '雷神之锤线圈', en: 'MJOLNIR COIL', element: 'arc', core: 'yellow', color: '#46f0ff',
    tag: '电弧雷暴核心',
    desc: '【异域特效】长按 [E] 导弹齐射进化为「电弧集束雷暴」，命中即向 28m 内弹射 3 道连锁闪电并直接击碎蓝盾！',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'aegis_heart', zh: '永夜壁垒之心', en: 'AEGIS HEART', element: 'void', core: 'blue', color: '#4cb4ff',
    tag: '不死堡垒核心',
    desc: '【异域特效】护盾归零时自动触发「圣盾脉冲」：清除 28m 内所有敌弹并瞬间回复 48% 蓝盾（14 秒冷却）！',
    cost: { alloy: 220, cores: 3 },
  },
  {
    id: 'nameless_blade', zh: '无名浪人刃核', en: 'NAMELESS BLADE', element: 'void', core: 'red', color: '#d072ff',
    tag: '居合剑圣核心',
    desc: '【异域特效】光刃斩杀或破盾立即叠加「居合」(最高 3 层，近战伤+90%) 并回复 28% 蓝盾与 45 推进能！',
    cost: { alloy: 280, cores: 4 },
  },
  {
    id: 'void_weaver', zh: '奇点编织者', en: 'VOID WEAVER', element: 'void', core: 'yellow', color: '#9c5cff',
    tag: '虚空易伤核心',
    desc: '【异域特效】暴击或破盾有 30% 概率在目标处展开虚空力场，对 24m 敌机施加 6 秒「虚空易伤 (+25% 全伤)」！',
    cost: { alloy: 300, cores: 4 },
  },
]

export const BUILD_TEMPLATES = [
  {
    id: 'tpl_striker', zh: '突袭烈焰暴击流', tag: '红核火力 · 叠层爆发', color: '#ff5268',
    chassis: 'interceptor', primary: 'vulcan', secondary: 'railgun',
    modules: ['deadeye', 'breaker_core', 'salvo'], exotic: 'solaris_crown',
    desc: '3件赤红突袭叠层 + 太阳神之冠烈焰引爆，专克巨舰与高血量首领输出窗口！',
  },
  {
    id: 'tpl_arc', zh: '电弧技师雷暴流', tag: '黄核技能 · 连锁清场', color: '#ffcf40',
    chassis: 'bastion', primary: 'solaris', secondary: 'pulse',
    modules: ['capacitor', 'wing_sync', 'overclock'], exotic: 'mjolnir_coil',
    desc: '3件电弧协议极速冷却 + 雷神之锤连锁导弹，技能循环永动机！',
  },
  {
    id: 'tpl_ronin', zh: '虚空影刃刺客流', tag: '近战易伤 · 居合斩杀', color: '#c46bff',
    chassis: 'phantom', primary: 'scatter', secondary: 'blade',
    modules: ['vortex_core', 'counter_blade', 'survey'], exotic: 'nameless_blade',
    desc: '3件修罗影流虚空引爆 + 无名浪人居合叠加，贴身破盾一刀秒杀精英！',
  },
]

export const STORY_CHARACTERS = {
  linlan: { id: 'linlan', name: '林岚舰长', callsign: '苍穹号指挥官', color: '#42e8ff', badge: '岚' },
  noah:   { id: 'noah',   name: '诺亚 // ISAC-9', callsign: '战术智能核心', color: '#ffcf48', badge: '诺' },
  lujin:  { id: 'lujin',  name: '苍白爵士 · 陆烬', callsign: '前 0 号叛变王牌', color: '#ff4874', badge: '烬' },
  falcon: { id: 'falcon', name: '影隼-02', callsign: 'AI 伴飞僚机', color: '#64f5a8', badge: '隼' },
}

export const CHASSIS_FRAMES = {
  valkyrie: {
    id: 'valkyrie', zh: '破空原型 · 均衡机架', en: 'VALKYRIE // BALANCED',
    tag: '均衡万金油', cores: { red: 1, blue: 1, yellow: 1 },
    desc: '经典高机动全能骨架，拥有均衡的装甲、能量护盾与推进性能，适合全地形适应作战。',
    trait: '标准 2 芯片槽 · 红1/蓝1/黄1 均衡核心',
    cost: null,
    hpMul: 1.0, shieldMul: 1.0, spdMul: 1.0, enMul: 1.0, bladeMul: 1.0, dmgMul: 1.0,
    extraMissiles: 0, resistAdd: 0, lungeAdd: 0, dodgeSlowDur: 1.30, dodgeDmgBonus: 1.25,
    waveEverySlash: false, moduleSlots: 2,
  },
  interceptor: {
    id: 'interceptor', zh: '疾风猎隼 · 高速空战架', en: 'INTERCEPTOR // ACE',
    tag: '极速·时停反击', cores: { red: 2, blue: 0, yellow: 1 },
    desc: '超轻量化空优机架，极速 +18%、推进能量 +25%，解锁第 3 芯片槽，专精极限闪避子弹时间！',
    trait: '3 芯片槽 · 红2/黄1 核心 · 闪避时停 1.85s 且增伤 +38%',
    cost: { alloy: 240, cores: 3 },
    hpMul: 0.88, shieldMul: 0.92, spdMul: 1.18, enMul: 1.25, bladeMul: 1.0, dmgMul: 1.12,
    extraMissiles: 0, resistAdd: 0, lungeAdd: 4, dodgeSlowDur: 1.85, dodgeDmgBonus: 1.38,
    waveEverySlash: false, moduleSlots: 3,
  },
  bastion: {
    id: 'bastion', zh: '苍穹铁壁 · 重装要塞架', en: 'BASTION // FORTRESS',
    tag: '厚盾·弹幕齐射', cores: { red: 0, blue: 2, yellow: 1 },
    desc: '双层重装骨架与超容再生护盾发生器，耐久 +40%、蓝盾容量 +65%、肩部导弹额外 +2 发！',
    trait: '3 芯片槽 · 蓝2/黄1 核心 · 护盾 +65% · 减伤 +12% · 导弹 +2',
    cost: { alloy: 280, cores: 4 },
    hpMul: 1.40, shieldMul: 1.65, spdMul: 0.92, enMul: 1.05, bladeMul: 1.0, dmgMul: 1.06,
    extraMissiles: 2, resistAdd: 0.12, lungeAdd: 0, dodgeSlowDur: 1.25, dodgeDmgBonus: 1.20,
    waveEverySlash: false, moduleSlots: 3,
  },
  phantom: {
    id: 'phantom', zh: '影刃幽灵 · 剑气刺客架', en: 'PHANTOM // RONIN',
    tag: '连斩月牙剑气', cores: { red: 2, blue: 0, yellow: 1 },
    desc: '近战决斗特化机架，光刃伤害 +45%、突进距离 +22m，每次挥刃皆发射 95m 穿透月牙剑气波！',
    trait: '3 芯片槽 · 红2/黄1 核心 · 每次挥刃释放月牙剑气 · 弹反强化',
    cost: { alloy: 320, cores: 5 },
    hpMul: 0.94, shieldMul: 1.08, spdMul: 1.10, enMul: 1.15, bladeMul: 1.45, dmgMul: 1.0,
    extraMissiles: 0, resistAdd: 0.04, lungeAdd: 22, dodgeSlowDur: 1.55, dodgeDmgBonus: 1.30,
    waveEverySlash: true, moduleSlots: 3,
  },
  seraph: {
    id: 'seraph', zh: '炽天使 · 轨道截击机架', en: 'SERAPH // INTERCEPTOR',
    tag: '超音速擦弹特化', cores: { red: 1, blue: 0, yellow: 2 },
    desc: '终极高机动轨道截击机架！极速 +24%、能量容量 +32%，触发「极限擦弹」时能量与超载回复翻倍！',
    trait: '3 芯片槽 · 红1/黄2 核心 · 擦弹收益 2.0× · 全域超高速巡航',
    cost: { alloy: 440, cores: 6 },
    hpMul: 0.88, shieldMul: 1.12, spdMul: 1.24, enMul: 1.32, bladeMul: 1.05, dmgMul: 1.08,
    extraMissiles: 1, resistAdd: 0.04, lungeAdd: 12, dodgeSlowDur: 1.35, dodgeDmgBonus: 1.22,
    waveEverySlash: false, grazeMul: 2.0, moduleSlots: 3,
  },
}

export const WEAPONS = {
  pulse: {
    id: 'pulse', name: 'ARC // PULSE', zh: '脉冲步枪', element: 'arc',
    desc: '【电弧】高射速均衡突击步枪，稳定破盾与精准点射谐振信标',
    unlockCost: null, magSize: 36, reserveMax: 324, fireRate: 0.096,
    speed: 220, damage: 1.22, pellets: 1, spread: 0, color: 0x50fcff,
    scale: [0.135, 0.135, 2.0], reload: 0.92, splash: 0,
    hitR: 0.44, homing: 0, proxR: 0, pierce: false,
  },
  scatter: {
    id: 'scatter', name: 'FLAK // SCATTER', zh: '散射等离子', element: 'solar',
    desc: '【烈焰】七连近距破盾霰弹，近身瞬叠灼烧与突袭者层数',
    unlockCost: { alloy: 140, cores: 2 }, magSize: 12, reserveMax: 120, fireRate: 0.34,
    speed: 185, damage: 0.96, pellets: 7, spread: 0.052, color: 0xffc63a,
    scale: [0.16, 0.16, 1.35], reload: 1.05, splash: 0,
    hitR: 0.56, homing: 0, proxR: 0, pierce: false,
  },
  railgun: {
    id: 'railgun', name: 'LANCE // RAILGUN', zh: '磁轨狙击炮', element: 'arc',
    desc: '【电弧】440m/s 直线贯穿电磁炮，弱点暴击与破除谐振信标利器',
    unlockCost: { alloy: 240, cores: 4 }, magSize: 5, reserveMax: 40, fireRate: 0.74,
    speed: 440, damage: 6.2, pellets: 1, spread: 0, color: 0xff4694,
    scale: [0.22, 0.22, 4.6], reload: 1.32, splash: 4.5,
    hitR: 0.62, homing: 0, proxR: 0, pierce: true,
  },
  vulcan: {
    id: 'vulcan', name: 'VULCAN // ROTARY', zh: '旋风加特林', element: 'solar',
    desc: '【烈焰】六管超高速火神机炮，极速叠满突袭层数并触发烈焰引爆',
    unlockCost: { alloy: 320, cores: 5 }, magSize: 84, reserveMax: 600, fireRate: 0.052,
    speed: 235, damage: 0.92, pellets: 1, spread: 0.018, color: 0xffc630,
    scale: [0.12, 0.12, 1.7], reload: 1.35, splash: 0,
    hitR: 0.46, homing: 0, proxR: 0, pierce: false,
  },
  solaris: {
    id: 'solaris', name: 'SOLARIS // BEAM', zh: '阳电子光束炮', element: 'solar',
    desc: '【烈焰】重型阳电子炮，微弱修正弹道 + 6.8m 灼烧等离子爆轰',
    unlockCost: { alloy: 520, cores: 8 }, magSize: 6, reserveMax: 48, fireRate: 0.72,
    speed: 275, damage: 4.2, pellets: 1, spread: 0, color: 0x62fff4,
    scale: [0.28, 0.28, 3.2], reload: 1.42, splash: 6.8,
    hitR: 0.78, homing: 0.35, proxR: 0.8, pierce: false,
  },
  singularity: {
    id: 'singularity', name: 'SINGULARITY // GRAV', zh: '奇点重力炮', element: 'void',
    desc: '【虚空】重型重力奇点炮，16m 牵引轻型敌机并施加虚空易伤与坍缩冲击',
    unlockCost: { alloy: 680, cores: 10 }, magSize: 4, reserveMax: 32, fireRate: 1.15,
    speed: 215, damage: 3.8, pellets: 1, spread: 0, color: 0xb85cff,
    scale: [0.32, 0.32, 3.4], reload: 1.55, splash: 11.0, vortex: true,
    hitR: 0.85, homing: 0.55, proxR: 1.0, pierce: false,
  },
  burst_rifle: {
    id: 'burst_rifle', name: 'TEMPEST // 3-BURST', zh: '疾风三连脉冲枪', element: 'arc',
    desc: '【电弧】285m/s 极低散布三连点射步枪，纯手动中远距精准点杀巨舰弱点核心！',
    unlockCost: { alloy: 280, cores: 4 }, magSize: 30, reserveMax: 270, fireRate: 0.28,
    speed: 285, damage: 0.92, pellets: 3, spread: 0.008, color: 0x3ef4ff,
    scale: [0.125, 0.125, 2.3], reload: 0.98, splash: 0,
    hitR: 0.44, homing: 0, proxR: 0, pierce: false,
  },
  gauss_cannon: {
    id: 'gauss_cannon', name: 'AEGIS // GAUSS', zh: '重型高斯穿甲炮', element: 'void',
    desc: '【虚空】520m/s 超高速纯动能穿甲狙击炮，零溅射零自瞄，命中弱点核心毁天灭地！',
    unlockCost: { alloy: 460, cores: 7 }, magSize: 5, reserveMax: 40, fireRate: 0.88,
    speed: 520, damage: 7.4, pellets: 1, spread: 0, color: 0xd874ff,
    scale: [0.20, 0.20, 5.2], reload: 1.42, splash: 0,
    hitR: 0.54, homing: 0, proxR: 0, pierce: true,
  },
}

export const CORE_MODULES = [
  {
    id: 'deadeye', zh: '死眼弱点模组', en: 'DEADEYE OPTICS', brand: 'striker', core: 'red',
    desc: '【突袭者·红】锁定视野更宽广，对精英/巨像与首领弱点伤害 +30%，暴击率 +12%',
    cost: { alloy: 200, cores: 2 },
  },
  {
    id: 'breaker_core', zh: '破甲崩解核', en: 'ACS BREAKER CORE', brand: 'striker', core: 'red',
    desc: '【突袭者·红】ACS 失衡积累 +45%，对破盾/失衡与输出窗口目标暴伤 +35%',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'salvo', zh: '多目标火控阵列', en: 'SALVO MATRIX', brand: 'striker', core: 'red',
    desc: '【突袭者·红】肩部导弹齐射增至 5 发，冷却缩短至 7.0 秒，暴击伤害 +18%',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'vampire', zh: '吸血共振核', en: 'VAMPIRE SIPHON', brand: 'bulwark', core: 'blue',
    desc: '【圣盾·蓝】每次击坠恢复 +160 耐久与 +30 推进能，护盾上限 +12%',
    cost: { alloy: 160, cores: 2 },
  },
  {
    id: 'parry', zh: '弹反超频器', en: 'AEGIS REFLECTOR', brand: 'bulwark', core: 'blue',
    desc: '【圣盾·蓝】光刃弹反判定扩大 1.8 倍，弹回敌弹造成 360% 追踪反伤',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'loot_magnet', zh: '磁力回收核心', en: 'SALVAGE MAGNET', brand: 'bulwark', core: 'blue',
    desc: '【圣盾·蓝】战利品磁吸 +60m、收益 +30%，每次击坠立回 +75 能量蓝盾',
    cost: { alloy: 180, cores: 2 },
  },
  {
    id: 'capacitor', zh: '惯性超载电容', en: 'AERO CAPACITOR', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】推进蓄能后下一次光刃释放 26m EMP 震荡波，瞬间破盾清弹',
    cost: { alloy: 200, cores: 2 },
  },
  {
    id: 'wing_sync', zh: '僚机共振链接', en: 'FALCON DATALINK', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】AI 僚机火力 +80%，[Z] 协同齐射与护盾维修冷却减半',
    cost: { alloy: 220, cores: 3 },
  },
  {
    id: 'overclock', zh: '破空极速超频', en: 'AETHER OVERCLOCK', brand: 'arc_proto', core: 'yellow',
    desc: '【电弧·黄】[V] 破空超载充能 +50%，持续延长至 14 秒，技能伤害 +20%',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'vortex_core', zh: '引力超频核', en: 'SINGULARITY CORE', brand: 'ronin', core: 'red',
    desc: '【修罗·紫】三段终结斩或剑锋弹反生成微型黑洞强力聚怪坍缩',
    cost: { alloy: 260, cores: 3 },
  },
  {
    id: 'counter_blade', zh: '修罗反击矩阵', en: 'RONIN COUNTER', brand: 'ronin', core: 'red',
    desc: '【修罗·紫】极限闪避与弹反立回 +180 蓝盾、缩减 4 秒僚机冷却并高额反击',
    cost: { alloy: 240, cores: 3 },
  },
  {
    id: 'survey', zh: '晶脉增幅仪', en: 'SURVEY AMPLIFIER', brand: 'ronin', core: 'yellow',
    desc: '【修罗·紫】合金收益 +40%、扫描半径 +45%，扫描标记额外叠加暴击率 +15%',
    cost: { alloy: 150, cores: 1 },
  },
]

export const LIVERIES = [
  { id: 0, name: '炽红原型', en: 'CRIMSON PROTOTYPE', swatch: '#d01c32', cost: null },
  { id: 1, name: '极光苍蓝', en: 'AURORA COBALT', swatch: '#248ff0', cost: { alloy: 120 } },
  { id: 2, name: '沙漠金蜂', en: 'WASP AMBER', swatch: '#f5b82e', cost: { alloy: 160 } },
  { id: 3, name: '暗夜黑曜', en: 'OBSIDIAN STEALTH', swatch: '#343b50', cost: { alloy: 200, cores: 2 } },
  { id: 4, name: '樱华女武神', en: 'SAKURA VALKYRIE', swatch: '#f275a8', cost: { alloy: 260, cores: 3 } },
  { id: 5, name: '苍穹王牌', en: 'TITANIUM ACE', swatch: '#ebe6da', cost: { alloy: 340, cores: 4 } },
  { id: 6, name: '紫电幻影', en: 'PHANTOM VIOLET', swatch: '#7a3eff', cost: { alloy: 380, cores: 5 } },
  { id: 7, name: '炽金帝皇', en: 'SOLARIS EMPEROR', swatch: '#e8a818', cost: { alloy: 460, cores: 6 } },
]

export const UPGRADE_DEFS = [
  {
    key: 'thruster', zh: '推进核心', en: 'THRUSTER CORE', max: 5,
    costs: [{ alloy: 60, cores: 0 }, { alloy: 140, cores: 1 }, { alloy: 250, cores: 3 }, { alloy: 390, cores: 5 }, { alloy: 580, cores: 7 }],
    tiers: [
      '极速 68 m/s · 能量 105',
      '极速 78 m/s · 能量 145 · 爬升能耗降低',
      '极速 90 m/s · 能量 195 · 疾速拉升',
      '极速 104 m/s · 能量 255 · 超音速巡航',
      '极速 118 m/s · 能量 325 · 破空极速域',
      '极速 134 m/s · 能量 410 · 苍穹音障大师',
    ],
  },
  {
    key: 'armor', zh: '装甲框架', en: 'ARMOR FRAME', max: 5,
    costs: [{ alloy: 60, cores: 0 }, { alloy: 135, cores: 1 }, { alloy: 240, cores: 2 }, { alloy: 380, cores: 4 }, { alloy: 560, cores: 7 }],
    tiers: [
      '耐久 1400 · 蓝盾 360',
      '耐久 1850 · 蓝盾 500 · 减伤 +10%',
      '耐久 2400 · 蓝盾 680 · 减伤 +20%',
      '耐久 3100 · 蓝盾 900 · 减伤 +30%',
      '耐久 3950 · 蓝盾 1160 · 减伤 +40% · 缓修',
      '耐久 4900 · 蓝盾 1480 · 减伤 +48% · 纳米再生',
    ],
  },
  {
    key: 'weapon', zh: '火控增幅', en: 'FIRE CONTROL', max: 5,
    costs: [{ alloy: 75, cores: 1 }, { alloy: 160, cores: 2 }, { alloy: 270, cores: 3 }, { alloy: 420, cores: 5 }, { alloy: 620, cores: 8 }],
    tiers: [
      '全枪伤害 100% · 标准弹容',
      '全枪伤害 125% · 弹容 +25%',
      '全枪伤害 155% · 弹容 +50%',
      '全枪伤害 190% · 极速换弹',
      '全枪伤害 235% · 弹容 +100% · 超载火控',
      '全枪伤害 290% · 弹容 +135% · 终焉火控',
    ],
  },
  {
    key: 'melee', zh: '相位光刃', en: 'PHASE BLADE', max: 5,
    costs: [{ alloy: 70, cores: 1 }, { alloy: 155, cores: 2 }, { alloy: 265, cores: 3 }, { alloy: 400, cores: 5 }, { alloy: 590, cores: 7 }],
    tiers: [
      '斩击 8 伤 · 磁吸突斩 52m',
      '斩击 12 伤 · 突斩 62m · 击杀回能 +25',
      '斩击 17 伤 · 突斩 74m · 击杀回血 +85',
      '斩击 23 伤 · 突斩 86m · 击杀回血 +160',
      '斩击 32 伤 · 突斩 98m · 破空剑气增幅',
      '斩击 44 伤 · 突斩 112m · 苍穹剑圣终极刃',
    ],
  },
  {
    key: 'scanner', zh: '战术扫描仪', en: 'TACTICAL SCANNER', max: 5,
    costs: [{ alloy: 55, cores: 0 }, { alloy: 125, cores: 1 }, { alloy: 220, cores: 2 }, { alloy: 340, cores: 4 }, { alloy: 500, cores: 6 }],
    tiers: [
      '扫描半径 280m · 标记 10s',
      '扫描半径 420m · 标记 14s · 透视遗迹',
      '扫描半径 580m · 标记 18s · 标记增伤 +18%',
      '扫描半径 780m · 标记 25s · 标记增伤 +32%',
      '扫描半径 1050m · 标记 32s · 标记增伤 +46%',
      '扫描半径 1400m · 标记 40s · 标记增伤 +62%',
    ],
  },
  {
    key: 'wingman', zh: '僚机「影隼-02」', en: 'AI WINGMAN UNIT', max: 5,
    costs: [{ alloy: 95, cores: 1 }, { alloy: 190, cores: 2 }, { alloy: 310, cores: 3 }, { alloy: 450, cores: 5 }, { alloy: 640, cores: 8 }],
    tiers: [
      '伴飞点射 · [Z] 4发导弹 + 回血 240',
      '双联强化 · [Z] 6发导弹 + 回血 380',
      '穿甲连射 · [Z] 8发导弹 + 回血 540',
      '王牌猎杀 · [Z] 10发导弹 + 回血 740',
      '女武神协议 · [Z] 12发导弹 + 全盾满充',
      '终极双星 · [Z] 16发齐射 + 全盾满充回血',
    ],
  },
]

export const CHAPTERS = [
  {
    id: 1, act: 1, code: 'OP 01 · 静默频率', zh: '断谷初临 · 零号残响', en: 'OPERATION SILENT FREQUENCY',
    region: 'canyon', relay: 'relay_canyon', subBoss: 'sub_canyon',
    desc: '苍穹号迫降断谷外海，全境被「天幕协议」锁死。诺亚破译出三年前失踪 0 号机的求救频率，需骇入断谷中继塔并击败巡逻统帅「断谷铁隼」。',
    mechanic: '【机制破局】中继塔半血后贴近 [F] 电磁骇入直接过载引爆；首领 60% 血开启免疫相位盾，击碎 2 枚环绕「谐振信标」即触发 5.5 秒 1.85× 输出窗口！',
    recommendBuild: '电弧破盾 + 脉冲/磁轨精准点射',
    commsRelay: [
      { who: 'noah',   text: '「已截获断谷黑匣子残片……指挥官，信号签名竟与您机体的神经密钥同源！」' },
      { who: 'lujin',  text: '「……苍穹号居然又把“零号机”捞起来了？替我问候林岚，断谷的天空已经归我接管。」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「陆烬还活着？！三年前的叛逃王牌居然成了天幕封锁网的执行者……破空-01，立刻追查东湾沉没船坞的加密节点！」' },
    ],
  },
  {
    id: 2, act: 1, code: 'OP 02 · 沉船黑匣', zh: '东湾孤影 · 清洗真相', en: 'OPERATION SUNKEN BLACKBOX',
    region: 'shipyard', relay: 'relay_shipyard', subBoss: 'sub_shipyard',
    desc: '循陆烬留下的加密频段突入东峡湾沉没船坞，打捞旧轨道舰队残骸黑匣子，揭开三年前“天幕清洗”的真正幕后指令。',
    mechanic: '【机制破局】优先击毁光幕支援机切断减伤连线；旗舰「深海利维坦」免疫期摧毁 2 枚谐振信标进入超频输出阶段。',
    recommendBuild: '突袭者烈焰流 / 散射破盾',
    commsRelay: [
      { who: 'noah',   text: '「黑匣子破译完成：三年前并非轨道守卫者失控——而是财团高轨委员会下令销毁断谷生态库，陆烬违抗军令强行锁死了封锁网！」' },
      { who: 'lujin',  text: '「总算有人看懂了日志。只要天幕不降，外海财团舰队就别想踏进断谷半步。」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「无论他当年有什么理由，封锁网正在窒息整个自由域。向西转向晶簇矿坑，切断它的晶核供能脉！」' },
    ],
  },
  {
    id: 3, act: 1, code: 'OP 03 · 晶脉惊雷', zh: '晶簇矿坑 · 裂谷攻城', en: 'OPERATION CALDERA CORE',
    region: 'quarry', relay: 'relay_quarry', subBoss: 'sub_quarry',
    desc: '西侧火山矿坑正将高纯度晶核泵送至北境巨坝，击破矿坑中继节点并摧毁重装攻城舰「晶核暴君」。',
    mechanic: '【机制破局】利用矿坑山体掩体规避迫击炮轰击，趁重炮装填间隙击碎谐振信标并倾泻高爆伤害！',
    recommendBuild: '苍白幽灵狙击流 / 阳电子光束',
    commsRelay: [
      { who: 'noah',   text: '「警告！我在矿坑晶脉回传代码里检测到非人类协议——某种来自北境坠毁星环的寄生 AI 正在吞噬天幕防卫网！」' },
      { who: 'lujin',  text: '「不可能……我的加密密钥绝不会漏！除非……北境大坝的守卫者核心已经被改写了？！」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「局势失控了！只剩 104m 凌风天桥的最后一座内湾上行塔，必须立刻登顶夺回高空制权！」' },
    ],
  },
  {
    id: 4, act: 1, code: 'OP 04 · 凌风截听', zh: '凌风天桥 · 云端决战', en: 'OPERATION WINDSPIRE UPLINK',
    region: 'skyline', relay: 'relay_skyline', subBoss: 'sub_skyline',
    desc: '借崖底热风柱直上 104m 凌风古脊天桥，切断寄生 AI 向轨道残环发出的唤醒信号，迎战高空巡洋舰「苍穹鹰眼」！',
    mechanic: '【机制破局】高空空战切勿盲目追杂兵，利用风柱瞬升俯冲点杀 3 枚谐振信标，瘫痪巡洋舰护盾一举击沉！',
    recommendBuild: '电弧技师雷暴流 / 疾风猎隼',
    commsRelay: [
      { who: 'lujin',  text: '「林岚、零号……我错了。天幕不是在保护断谷，它在替星环残骸里的“母皇”筑巢！我已解除北境巨坝外环权限，去拆了守卫者！」' },
    ],
    commsClear: [
      { who: 'noah',   text: '「内湾四座中继塔全部净化！北境巨坝能源屏障归零——但寄生信号已全部汇入“轨道守卫者”主核！」' },
    ],
  },
  {
    id: 5, act: 1, code: 'OP 05 · 天幕坠落', zh: '北境巨坝 · RAID 首领战', en: 'RAID: CITADEL RECKONING',
    region: 'citadel', relay: null, subBoss: null,
    desc: '【第一幕终战】突入北境水电巨坝，在陆烬远程解码协助下迎战三阶段巨像「轨道守卫者」，粉碎寄生防线、开启外域远征！',
    mechanic: '【RAID 三阶段】65% 与 30% 血量展开免疫盾 + 3 枚谐振水晶，全部击碎触发 6 秒 2.0× 核心熔毁输出窗口；借巨坝桥墩躲避轨道扫射！',
    recommendBuild: '双枪切枪 / 满配 3件套 + 异域核心',
    commsRelay: [],
    commsClear: [
      { who: 'lujin',  text: '「干得漂亮，搭档。这只是外围哨兵——真正的母体藏在东海巨舰墓场、黑曜火山与北境轨降裂谷深处。停火结盟吧，我们一起终结它！」' },
    ],
  },
  {
    id: 6, act: 2, code: 'OP 06 · 巨舰墓场', zh: '第二幕 · 东海残骸旗舰', en: 'ACT II: ARCHIPELAGO DREADNOUGHT',
    region: 'archipelago', relay: 'relay_archipelago', subBoss: 'sub_archipelago',
    desc: '【第二幕·外域远征】与陆烬联手东进巨舰墓场，净化海湾寄生中继并击沉失控无畏旗舰「深渊无畏」。',
    mechanic: '【LV.4 外域机制】敌军全员高韧性护盾，务必配齐电弧/虚空套装并利用谐振窗口爆发秒杀！',
    recommendBuild: '电弧协议 3件 + 雷神之锤',
    commsRelay: [
      { who: 'noah',   text: '「东海残骸舰的广播已截断，母皇的信号源正在向西侧黑曜断崖收缩！」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「东海防线肃清！全舰补给就绪，下一站：西侧黑曜火山断崖！」' },
    ],
  },
  {
    id: 7, act: 2, code: 'OP 07 · 黑曜断崖', zh: '第二幕 · 熔岩攻城巨像', en: 'ACT II: OBSIDIAN FURNACE',
    region: 'badlands', relay: 'relay_badlands', subBoss: 'sub_badlands',
    desc: '【第二幕·外域远征】攀升至西侧黑曜火山高原，摧毁地热增幅塔并击破重装攻城巨像「黑曜炎魔」。',
    mechanic: '【LV.4 外域机制】高空热流掩护下优先破除 3 枚谐振信标，利用虚空易伤 + 突袭叠层在单轮窗口内重创首领！',
    recommendBuild: '突袭者 3件 + 太阳神之冠',
    commsRelay: [
      { who: 'lujin',  text: '「火山地热堆芯离线了！母皇失去了最后的备用能源，只剩北境冰峡的坠毁星环！」' },
    ],
    commsClear: [
      { who: 'noah',   text: '「通往北境轨降裂谷的最终航道已开启，所有真相都在冰峡星环尽头！」' },
    ],
  },
  {
    id: 8, act: 2, code: 'OP 08 · 星环回响', zh: '第二幕终章 · 轨降母皇', en: 'ACT II FINALE: RING SOVEREIGN',
    region: 'trench', relay: 'relay_trench', subBoss: 'sub_trench',
    desc: '【第二幕·终章】直飞北境冰峡坠毁星环，揭开零号与陆烬的双子渊源，彻底歼灭幕后主宰「星环母皇」！',
    mechanic: '【终局机制】母皇兼具双轮谐振相位盾与高能轨道扫射，善用异域核心特效与 3件套连锁爆发完成终极讨伐！',
    recommendBuild: '全满毕业 3件套 + 异域核心',
    commsRelay: [
      { who: 'lujin',  text: '「零号……三年前我把你弹射出星环救生舱，自己留下来锁死了天幕。今天，由我们兄弟俩亲手画上句号！」' },
    ],
    commsClear: [
      { who: 'linlan', text: '「星环母皇彻底沉默！天幕协议解除——整片苍穹自由域，正式归还给人类了！向你致敬，破空-01！」' },
    ],
  },
]

export const PILOT_RANKS = [
  { rank: 1,  xp: 0,     zh: '见习机师', en: 'ROOKIE PILOT',      bonus: 0.00, hpBonus: 0.00 },
  { rank: 2,  xp: 220,   zh: '断谷游侠', en: 'CANYON RANGER',     bonus: 0.05, hpBonus: 0.03 },
  { rank: 3,  xp: 560,   zh: '峡湾先锋', en: 'FJORD VANGUARD',    bonus: 0.10, hpBonus: 0.06 },
  { rank: 4,  xp: 1050,  zh: '苍穹王牌', en: 'SKYARK ACE',        bonus: 0.15, hpBonus: 0.09 },
  { rank: 5,  xp: 1750,  zh: '破空战神', en: 'TEMPEST VALKYRIE',  bonus: 0.20, hpBonus: 0.12 },
  { rank: 6,  xp: 2650,  zh: '外域远征官', en: 'FRONTIER CAPTAIN', bonus: 0.25, hpBonus: 0.15 },
  { rank: 7,  xp: 3800,  zh: '赤红彗星', en: 'CRIMSON COMET',     bonus: 0.30, hpBonus: 0.18 },
  { rank: 8,  xp: 5200,  zh: '星环猎手', en: 'RINGSLAYER ACE',    bonus: 0.35, hpBonus: 0.21 },
  { rank: 9,  xp: 7000,  zh: '传说机师', en: 'LEGENDARY ACE',     bonus: 0.40, hpBonus: 0.24 },
  { rank: 10, xp: 9400,  zh: '苍穹主宰', en: 'SKYARK SOVEREIGN',  bonus: 0.46, hpBonus: 0.28 },
]

// 8 Sector Ace Bounty Contracts (1 dedicated Ace Bounty per sector!)
export const BOUNTY_DEFS = [
  {
    id: 'b_canyon', name: '悬赏 · 断谷高速截击翼', region: 'canyon',
    desc: '断谷主航道出现高机动游击小队，在峡谷水面上方展开贴水狗斗并将其全歼。',
    x: 0, y: 22, z: -210, rewardAlloy: 170, rewardCores: 2, xp: 150,
    squad: [
      { kind: 'heavy', hpBase: 13, scale: 1.45, off: [0, 8, 0] },
      { kind: 'hunter', hpBase: 6, scale: 1.1, off: [-12, 2, 18] },
      { kind: 'hunter', hpBase: 6, scale: 1.1, off: [12, 2, -18] },
    ],
  },
  {
    id: 'b_shipyard', name: '悬赏 · 铁壁重甲统领', region: 'shipyard',
    desc: '沉没船坞上空出现强化型「铁壁」神盾编队，肃清全部 3 架精英目标。',
    x: 290, y: 34, z: -145, rewardAlloy: 210, rewardCores: 3, xp: 180,
    squad: [
      { kind: 'heavy', hpBase: 16, scale: 1.65, off: [0, 6, 0] },
      { kind: 'hunter', hpBase: 7, scale: 1.12, off: [-22, 0, 14] },
      { kind: 'hunter', hpBase: 7, scale: 1.12, off: [22, 0, -14] },
    ],
  },
  {
    id: 'b_quarry', name: '悬赏 · 矿坑晶脉掠夺舰', region: 'quarry',
    desc: '一艘巨型铁穹空天驱逐舰正试图窃取西侧火山矿坑的高能晶核，即刻拦截！',
    x: -295, y: 52, z: -165, rewardAlloy: 300, rewardCores: 4, xp: 260,
    squad: [
      { kind: 'cruiser', hpBase: 74, scale: 3.25, off: [0, 8, 0] },
      { kind: 'sniper', hpBase: 11, scale: 1.3, off: [-32, 12, -18] },
    ],
  },
  {
    id: 'b_highland', name: '悬赏 · 幽谷幽影狙击队', region: 'highland',
    desc: '西南幽谷悬湖遗迹聚集了赤骸重甲机与游隼狙击编队，趁激光锁定前贴身近战斩杀！',
    x: -252, y: 62, z: 135, rewardAlloy: 260, rewardCores: 3, xp: 230,
    squad: [
      { kind: 'sniper', hpBase: 11, scale: 1.35, off: [-22, 6, -12] },
      { kind: 'sniper', hpBase: 11, scale: 1.35, off: [22, 8, 12] },
      { kind: 'vanguard', hpBase: 34, scale: 2.4, off: [0, 4, 0] },
    ],
  },
  {
    id: 'b_reef', name: '悬赏 · 峡礁海盗游击队', region: 'reef',
    desc: '绯红峡礁海蚀拱门与驱逐舰残骸间潜伏着重装炮艇掠夺编队，全歼肃清海湾。',
    x: 278, y: 32, z: 168, rewardAlloy: 240, rewardCores: 3, xp: 210,
    squad: [
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [0, 10, 0] },
      { kind: 'sniper', hpBase: 11, scale: 1.3, off: [28, 12, -18] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [-22, 4, 16] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [18, 4, 22] },
    ],
  },
  {
    id: 'b_skyline', name: '悬赏 · 凌风风暴王牌翼', region: 'skyline',
    desc: '凌风古脊高山天桥高空出现重甲与王牌截击编队，制霸风场赢取高额悬赏！',
    x: 0, y: 136, z: -372, rewardAlloy: 320, rewardCores: 4, xp: 280,
    squad: [
      { kind: 'vanguard', hpBase: 38, scale: 2.45, off: [0, 10, 0] },
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [-38, 12, 0] },
      { kind: 'sniper', hpBase: 12, scale: 1.35, off: [38, 10, 0] },
    ],
  },
  {
    id: 'b_hub', name: '悬赏 · 南湾紧急护航战', region: 'hub',
    desc: '敌军突击巨像攻城舰正逼近苍穹号母舰南湾空域！在母舰炮火掩护下将其击沉。',
    x: 18, y: 64, z: 96, rewardAlloy: 300, rewardCores: 4, xp: 250,
    squad: [
      { kind: 'titan', hpBase: 72, scale: 3.1, off: [0, 8, 0] },
      { kind: 'gunship', hpBase: 26, scale: 2.15, off: [-32, 0, 14] },
      { kind: 'hunter', hpBase: 6, scale: 1.15, off: [30, 0, 14] },
    ],
  },
  {
    id: 'b_citadel', name: '悬赏 · 巨坝近卫重装团', region: 'citadel',
    desc: '北境巨坝前线集结了巨像战舰与赤骸重甲护卫编队，超高风险换取顶级赏金！',
    x: 0, y: 74, z: -565, rewardAlloy: 420, rewardCores: 5, xp: 360,
    squad: [
      { kind: 'titan', hpBase: 82, scale: 3.25, off: [0, 10, 0] },
      { kind: 'vanguard', hpBase: 34, scale: 2.4, off: [-38, 4, 20] },
      { kind: 'sniper', hpBase: 12, scale: 1.35, off: [38, 12, 20] },
    ],
  },
  {
    id: 'b_ronin_duel', name: '悬赏 · 影刃近卫决斗团', region: 'canyon',
    desc: '三架高危「影刃近卫机」与红莲截击机空降断谷中心，准备用相位光刃正面弹反决斗！',
    x: 0, y: 24, z: -245, rewardAlloy: 320, rewardCores: 4, xp: 290,
    squad: [
      { kind: 'berserker', hpBase: 14, scale: 1.35, off: [0, 4, 0] },
      { kind: 'berserker', hpBase: 12, scale: 1.25, off: [-22, 6, 12] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [22, 10, -12] },
    ],
  },
  {
    id: 'b_bomber_wing', name: '悬赏 · 雷霆布雷航空队', region: 'shipyard',
    desc: '双机编队「雷霆布雷舰」在沉没船坞布设高能感应雷阵，击爆雷阵反杀护航截击机！',
    x: 288, y: 42, z: -156, rewardAlloy: 350, rewardCores: 5, xp: 320,
    squad: [
      { kind: 'bomber', hpBase: 18, scale: 1.4, off: [-18, 8, 0] },
      { kind: 'bomber', hpBase: 18, scale: 1.4, off: [18, 10, -12] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [0, 2, 20] },
      { kind: 'interceptor', hpBase: 8, scale: 1.2, off: [0, 14, -22] },
    ],
  },
  {
    id: 'b_archipelago', name: '悬赏 · 东海残骸炮击舰队', region: 'archipelago',
    desc: '东海巨舰墓场上空集结了「重炮轰击舰」与「光幕支援机」护卫编队！优先斩断支援光束再击沉重炮舰！',
    x: 720, y: 58, z: -260, rewardAlloy: 520, rewardCores: 6, xp: 450,
    squad: [
      { kind: 'artillery_barge', hpBase: 46, scale: 2.35, off: [0, 12, 0] },
      { kind: 'aegis_weaver', hpBase: 18, scale: 1.45, off: [-26, 6, 16] },
      { kind: 'gunship', hpBase: 28, scale: 2.2, off: [28, 4, -14] },
    ],
  },
  {
    id: 'b_badlands', name: '悬赏 · 黑曜断崖巨像突击群', region: 'badlands',
    desc: '西境黑曜火山高原出现攻城巨像、重炮舰与双支援机组成的钢铁堡垒编队，豪取外域顶级赏金！',
    x: -690, y: 122, z: -480, rewardAlloy: 580, rewardCores: 7, xp: 520,
    squad: [
      { kind: 'titan', hpBase: 76, scale: 3.2, off: [0, 10, 0] },
      { kind: 'aegis_weaver', hpBase: 20, scale: 1.5, off: [-28, 14, 18] },
      { kind: 'artillery_barge', hpBase: 44, scale: 2.3, off: [32, 8, -20] },
    ],
  },
  {
    id: 'b_trench', name: '悬赏 · 星环裂谷蜂群主宰', region: 'trench',
    desc: '北境轨降裂谷的残破空间电梯环中潜伏着蜂群母舰、巡洋舰与支援光幕机，全歼肃清冰峡！',
    x: 345, y: 88, z: -1155, rewardAlloy: 660, rewardCores: 8, xp: 600,
    squad: [
      { kind: 'carrier', hpBase: 82, scale: 3.3, off: [0, 12, 0] },
      { kind: 'aegis_weaver', hpBase: 22, scale: 1.5, off: [-24, 8, 22] },
      { kind: 'berserker', hpBase: 16, scale: 1.35, off: [26, 4, -16] },
      { kind: 'interceptor', hpBase: 11, scale: 1.25, off: [0, 18, 28] },
    ],
  },
  {
    id: 'b_dreadnought_hunt', name: '悬赏 · 天穹无畏浮空堡垒', region: 'archipelago',
    desc: '超巨型双体战舰「天穹无畏堡垒」率领苍白影翼王牌机侵入东海残骸群岛，精准摧毁其反应堆核心！',
    x: 685, y: 74, z: -265, rewardAlloy: 780, rewardCores: 9, xp: 680,
    squad: [
      { kind: 'dreadnought', hpBase: 260, scale: 3.85, off: [0, 14, 0] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [-34, 8, 26] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [34, 8, 26] },
      { kind: 'aegis_weaver', hpBase: 36, scale: 1.5, off: [0, 24, -22] },
    ],
  },
  {
    id: 'b_valkyrie_duel', name: '悬赏 · 苍白影翼王牌中队', region: 'skyline',
    desc: '三架高机动「苍白影翼王牌机」在凌风高空栈道设立禁飞区，展开王牌级狗斗决胜！',
    x: 20, y: 150, z: -365, rewardAlloy: 620, rewardCores: 7, xp: 540,
    squad: [
      { kind: 'valkyrie_ace', hpBase: 52, scale: 1.58, off: [0, 10, 0] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [-28, 6, 22] },
      { kind: 'valkyrie_ace', hpBase: 48, scale: 1.55, off: [28, 6, -18] },
      { kind: 'vanguard', hpBase: 72, scale: 2.35, off: [0, -8, -28] },
    ],
  },
  {
    id: 'b_frontier_armada', name: '悬赏 · 终焉无畏联合舰队', region: 'badlands',
    desc: '黑曜断崖上空集结了无畏堡垒与铁穹驱逐舰组成的重装打击群，全歼夺取巨额战利品！',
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
  { id: 'ach_first_blood', zh: '初露锋芒', en: 'FIRST BLOOD', desc: '累计击坠 15 架敌机', reward: { alloy: 120, cores: 1 }, check: s => s.totalKills >= 15 },
  { id: 'ach_century',     zh: '百机斩王牌', en: 'CENTURION ACE', desc: '累计击坠 100 架敌机', reward: { alloy: 400, cores: 5 }, check: s => s.totalKills >= 100 },
  { id: 'ach_parry',       zh: '剑光折箭', en: 'BLADE PARRY MASTER', desc: '使用相位光刃完美弹反 10 次敌弹/突斩', reward: { alloy: 240, cores: 3 }, check: s => (s.totalParries || 0) >= 10 },
  { id: 'ach_dodge',       zh: '子弹时间幽影', en: 'CHRONO PHANTOM', desc: '触发 8 次 [Q] 极限闪避子弹时间', reward: { alloy: 260, cores: 3 }, check: s => (s.career?.perfectDodges || 0) >= 8 },
  { id: 'ach_explorer',    zh: '流域全境制图', en: 'GRAND CARTOGRAPHER', desc: '发现全部 11 大战区（含三大外域）', reward: { alloy: 460, cores: 5 }, check: s => (s.discovered || []).length >= 11 },
  { id: 'ach_relics4',     zh: '秘境寻宝者', en: 'RELIC SEEKER', desc: '解封至少 4 座隐藏「秘境遗迹核」', reward: { alloy: 320, cores: 4 }, check: s => (s.relicsFound || []).length >= 4 },
  { id: 'ach_relics8',     zh: '古文明传承者', en: 'ANCIENT ARCHIVIST', desc: '解封全部 8 座秘境遗迹核并激活全永久被动', reward: { alloy: 720, cores: 9 }, check: s => (s.relicsFound || []).length >= 8 },
  { id: 'ach_subboss',     zh: '巨像猎手', en: 'TITAN SLAYER', desc: '击沉全部 7 座区域首领（含三大外域旗舰）', reward: { alloy: 680, cores: 8 }, check: s => (s.subBossesCleared || []).length >= 7 },
  { id: 'ach_carrier',     zh: '斩蜂母舰', en: 'SWARM BREAKER', desc: '击沉 2 艘「蜂群空天母舰」', reward: { alloy: 340, cores: 4 }, check: s => (s.career?.carriersDown || 0) >= 2 },
  { id: 'ach_weaver',      zh: '断链奇袭手', en: 'LINK BREAKER', desc: '击坠 4 架「光幕支援机」并引发 EMP 连锁破盾', reward: { alloy: 300, cores: 4 }, check: s => (s.career?.weaversDown || 0) >= 4 },
  { id: 'ach_campaign',    zh: '流域解放者', en: 'SKYARK LIBERATOR', desc: '突破北境巨坝并击坠轨道守卫者', reward: { alloy: 420, cores: 5 }, check: s => (s.bossKills || 0) >= 1 },
  { id: 'ach_frontier',    zh: '外域开拓霸主', en: 'FRONTIER CONQUEROR', desc: '净化全部 7 座信号中继塔（内湾 + 三大外域）', reward: { alloy: 640, cores: 8 }, check: s => (s.relaysCleared || []).length >= 7 },
  { id: 'ach_apex',        zh: '终焉弑神者', en: 'APEX CONQUEROR', desc: '击败隐藏超限首领「终焉审神者 · APEX」', reward: { alloy: 680, cores: 8 }, check: s => (s.career?.apexKills || 0) >= 1 },
  { id: 'ach_gauntlet',    zh: '苍穹试炼冠军', en: 'GAUNTLET CHAMPION', desc: '通关 3 连战终极 Boss-Rush「苍穹试炼」', reward: { alloy: 750, cores: 9 }, check: s => (s.career?.gauntletClears || 0) >= 1 },
  { id: 'ach_core_shatter',zh: '破核狙击专家', en: 'CORE SHATTERER', desc: '手动精准击碎 3 座巨舰反应堆弱点核心', reward: { alloy: 420, cores: 5 }, check: s => (s.career?.coresShattered || 0) >= 3 },
  { id: 'ach_graze_master',zh: '极限擦弹舞者', en: 'BULLET DANCER', desc: '累计触发 25 次极限擦弹能量回收', reward: { alloy: 360, cores: 4 }, check: s => (s.career?.grazes || 0) >= 25 },
  { id: 'ach_dreadnought', zh: '无畏舰终结者', en: 'DREADNOUGHT SLAYER', desc: '击沉 1 艘超巨型「天穹无畏浮空堡垒」', reward: { alloy: 640, cores: 8 }, check: s => (s.career?.dreadnoughtsDown || 0) >= 1 },
  { id: 'ach_trials',      zh: '七冠竞速王', en: 'APEX SPEEDSTER', desc: '在至少 5 条极限穿环竞速赛道达成完赛纪录', reward: { alloy: 440, cores: 5 }, check: s => Object.keys(s.trialBests || {}).length >= 5 },
  { id: 'ach_arena5',      zh: '死斗生还者', en: 'ARENA SURVIVOR', desc: '在「苍穹死斗」无尽波次中突破第 5 波', reward: { alloy: 300, cores: 4 }, check: s => (s.arenaBestWave || 0) >= 5 },
  { id: 'ach_arena10',     zh: '无尽穹顶霸主', en: 'ENDLESS SOVEREIGN', desc: '在「苍穹死斗」无尽波次中突破第 10 波', reward: { alloy: 560, cores: 7 }, check: s => (s.arenaBestWave || 0) >= 10 },
  { id: 'ach_arsenal',     zh: '全武装兵器库', en: 'MASTER ARMORY', desc: '解锁至少 5 把主武器（含阳电子光束炮）', reward: { alloy: 380, cores: 4 }, check: s => (s.unlockedWeapons || []).length >= 5 },
  { id: 'ach_singularity', zh: '奇点支配者', en: 'SINGULARITY LORD', desc: '制造解锁终极第 6 武装「奇点重力炮」', reward: { alloy: 420, cores: 5 }, check: s => (s.unlockedWeapons || []).includes('singularity') },
  { id: 'ach_blade30',     zh: '苍穹剑圣', en: 'SKYBLADE MASTER', desc: '使用相位光刃与处决累计击坠 30 架敌机', reward: { alloy: 360, cores: 4 }, check: s => (s.career?.bladeKills || 0) >= 30 },
  { id: 'ach_codex',       zh: '历史解码者', en: 'ARCHIVIST', desc: '回收至少 14 个黑匣子补给舱', reward: { alloy: 360, cores: 4 }, check: s => (s.cachesOpened || []).length >= 14 },
  { id: 'ach_storm',       zh: '风暴夜航王牌', en: 'STORM RIDER', desc: '在雷暴星夜天气下击坠 10 架敌机', reward: { alloy: 260, cores: 3 }, check: s => (s.stormKills || 0) >= 10 },
]

// Rotating Tactical Contract Templates (3 always active -> auto-roll fresh orders on completion!)
export const CONTRACT_POOL = [
  { id: 'ct_kill8',   type: 'kill',          goal: 8, zh: '空域清剿：击坠 8 架任意敌机',         alloy: 130, cores: 1, xp: 110 },
  { id: 'ct_elite2',  type: 'elite_kill',    goal: 2, zh: '重甲猎杀：击毁 2 架精英/巨像/母舰',    alloy: 170, cores: 2, xp: 140 },
  { id: 'ct_blade4',  type: 'blade_kill',    goal: 4, zh: '剑刃突袭：用光刃或剑气击坠 4 架敌机',  alloy: 160, cores: 2, xp: 135 },
  { id: 'ct_dodge2',  type: 'dodge_parry',   goal: 2, zh: '极限规避：触发 2 次极限闪避或光刃弹反', alloy: 180, cores: 2, xp: 150 },
  { id: 'ct_missile4',type: 'missile_kill',  goal: 4, zh: '弹幕覆盖：用导弹或僚机齐射击坠 4 机',  alloy: 150, cores: 1, xp: 125 },
  { id: 'ct_shield3', type: 'shield_break',  goal: 3, zh: '破盾专家：击碎 3 次重装/巨像护盾',     alloy: 165, cores: 2, xp: 130 },
  { id: 'ct_storm4',  type: 'storm_kill',    goal: 4, zh: '夜航猎手：雷暴星夜下击坠 4 架敌机',    alloy: 190, cores: 2, xp: 155 },
  { id: 'ct_od4',     type: 'overdrive_kill',goal: 4, zh: '超载爆发：破空超载期间击坠 4 架敌机',  alloy: 175, cores: 2, xp: 145 },
  { id: 'ct_style',   type: 'style_s',       goal: 1, zh: '王牌华丽度：战斗中达成 S 级或以上评级', alloy: 160, cores: 2, xp: 140 },
  { id: 'ct_loot2',   type: 'loot_node',     goal: 2, zh: '资源勘探：回收 2 处晶核或黑匣子',      alloy: 140, cores: 1, xp: 120 },
]

// Hidden Endgame Super-Boss Raid Definition
export const APEX_RAID_DEF = {
  id: 'apex_warden',
  name: '终焉审神者 · APEX WARDEN',
  en: 'ENDGAME APEX SUPER-BOSS RAID',
  desc: '北境高位蓄水库上空出现的终极超限武装旗舰，由「蜂群空天母舰」贴身护航，击坠必掉 8 枚晶核与巨额合金！',
  x: 0, y: 78, z: -742,
  rewardAlloy: 680, rewardCores: 8, xp: 560,
}

// 3-Round Boss-Rush Endgame Mode: TITAN GAUNTLET
export const GAUNTLET_DEF = {
  id: 'titan_gauntlet',
  name: '苍穹试炼 · TITAN GAUNTLET',
  en: '3-STAGE BOSS-RUSH ENDGAME',
  desc: '连续迎战 3 轮极限首领连战（红莲影刃突击团 → 双布雷舰+巨像重舰 → 终焉守卫者+蜂群母舰）！通关豪取 +900 合金与 +12 晶核！',
  rewardAlloy: 900, rewardCores: 12, xp: 800,
}

// 15-Class Enemy Tactical Bestiary & Weak-Point Intel
export const ENEMY_BESTIARY = [
  { id: 'hunter',          zh: '幽影拦截机', en: 'HUNTER DRONE', tier: '常规编队', tactic: '高机动双引擎无人机，擅长侧翼包抄与三连点射。适合脉冲步枪点射、加特林扫射或光刃连斩快速叠高 Style 连击。' },
  { id: 'interceptor',     zh: '红莲截击机', en: 'CRIMSON ACE', tier: '高速空优', tactic: '三角翼高速王牌战机，以 8 字高速俯冲并释放四连发预判弹幕。使用奇点重力炮牵引或磁轨点名克制！' },
  { id: 'bomber',          zh: '雷霆布雷舰', en: 'THUNDER MINELAYER', tier: '重装布雷', tactic: '双体装甲高空轰炸舰，持续投放脉冲感应雷。射击漂浮感应雷会触发 21m 反爆冲击波，瞬间清屏周围敌机！' },
  { id: 'berserker',       zh: '影刃近卫机', en: 'RONIN STRIKER', tier: '近战决斗', tactic: '手持双绯红光刃的刺客机，发出红线预警后极速突斩！在突袭瞬间按 [2] 挥刃或 [Q] 闪避可触发「剑锋弹反」令其 3.6s 失衡！' },
  { id: 'aegis_weaver',    zh: '光幕支援机', en: 'AEGIS WEAVER', tier: '战术支援', tactic: '向 95m 内友军巨舰投射青色能量光链，持续回复护盾与抗性！优先点杀支援机，击毁瞬间将沿光链回流 EMP，直接炸碎被连线巨舰的护盾并令其失衡！' },
  { id: 'heavy',           zh: '神盾重装机', en: 'AEGIS HEAVY', tier: '精英护盾', tactic: '周身环绕蓝能护盾，普通步枪仅造成 35% 伤害。用光刃/散射/磁轨/导弹/阳电子炮可一击破盾触发硬直！' },
  { id: 'sniper',          zh: '游隼狙击机', en: 'PEREGRINE SNIPER', tier: '远程精英', tactic: '发射洋红激光瞄准线锁定 1.45 秒，被贴身会反推后撤。在锁定末段按 [Q] 翻滚极易触发极限闪避子弹时间！' },
  { id: 'gunship',         zh: '毒蛇重装炮艇', en: 'VIPER GUNSHIP', tier: '重型空优', tactic: '双涵道武装重型直升炮艇，挂载机腹火神炮与双翼导弹巢。保持侧翼绕飞躲避齐射，打满 ACS 失衡条可瞬间斩杀！' },
  { id: 'vanguard',        zh: '赤骸重甲统帅', en: 'CRIMSON VANGUARD', tier: '王牌敌机', tactic: '人形重装竞争者机甲，配备右肩 8 联导弹与左臂电磁轨炮。机动灵活，建议用磁吸光刃决斗或奇点炮打断蓄力！' },
  { id: 'artillery_barge', zh: '重炮轰击舰', en: 'SIEGE ARTILLERY', tier: '远程重炮', tactic: '背负双联高爆迫击炮的重装甲空天炮舰，齐射大范围炽橙高爆弹幕！切忌原地悬停，加速突入其俯角死角摧毁背部弹药核心！' },
  { id: 'turret',          zh: '防空高射炮塔', en: 'AA FLAK TURRET', tier: '要塞防卫', tactic: '部署于北境巨坝与外域前哨，射速极快。利用磁轨狙击炮、阳电子炮或 [X] 轨道舰炮超视距拔除最安全。' },
  { id: 'cruiser',         zh: '铁穹空天巡洋舰', en: 'AEGIS SKY-CRUISER', tier: '战列巨舰', tactic: '近 40 米级装甲空天驱逐舰，拥有舰艏棱镜光束、背甲双联舰炮与侧舷垂发导弹。优先打满 ACS 失衡条触发双倍暴击！' },
  { id: 'titan',           zh: '巨像级攻城舰', en: 'SIEGE TITAN', tier: '区域首领', tactic: '巨型四引擎装甲攻城舰，兼具重盾、舷侧高射齐射与青蓝棱镜扫射光束。配合 [Z] 影隼齐射破盾后开启 [V] 超载集火。' },
  { id: 'carrier',         zh: '蜂群空天母舰', en: 'SWARM CARRIER', tier: '战术旗舰', tactic: '双体装甲机库母舰，会从舰艏红色发射舱持续释放幽影无人机！优先集中阳电子炮或奇点炮摧毁母舰本体切断增援。' },
  { id: 'boss',            zh: '轨道守卫者 / 终焉审神者', en: 'ORBITAL & APEX WARDEN', tier: '终极 Boss', tactic: '三阶段主宰级空天要塞：65% 血瞬移闪切+召唤狙击护卫并开启扫射激光，30% 血熔毁暴走。善用能量蓝盾、主动快装与剑气波制胜！' },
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
  { needPods: 1,  title: '档案 01 · 五十年前的寂静', text: '旧流域并非沦陷于外敌——大坝自动防卫 AI「守卫者」在一次地磁暴后判定所有高空飞行物为入侵者，强行升起封锁网。' },
  { needPods: 4,  title: '档案 02 · 矿坑深处的晶脉', text: '西侧晶簇矿坑开采出的高纯等离子晶核引发了强烈电磁共振，旧枢纽封锁空域是为了阻止失控的晶脉能量外泄。' },
  { needPods: 8,  title: '档案 03 · 凌风天桥撤离记录', text: '最后的工程师在凌风天桥关闭了主风力发电机并切断了中继主干，却未能阻止轨道炮台转入焦土巡航死循环。' },
  { needPods: 12, title: '档案 04 · 驱逐舰「赤潮号」遗言', text: '赤潮号试图借海蚀拱门掩护突入南湾关闭信号塔，最终在绯红峡礁搁浅。船员在沉船前留下了「破空」原型机与「影隼-02」僚机的联动密钥。' },
  { needPods: 16, title: '档案 05 · 东海无畏舰坠毁日志', text: '外域远征舰队旗舰「无畏号」在东海巨舰墓场遭遇轨道主炮齐射，舰体断成两截斜插海床，其主控遗迹核至今仍在发射低频信标。' },
  { needPods: 19, title: '档案 06 · 黑曜断崖雷达真相', text: '西境黑曜断崖的三座深空雷达阵曾试图向轨道空间电梯发送停机代码，却在最后三秒被星环母皇的蜂群强行截断。' },
  { needPods: 22, title: '档案 07 · 星环破晓', text: '全部 22 份黑匣子数据归档完毕。从断谷到星环裂谷的整片 2.4 公里流域终于重获自由——苍穹之上，再无枷锁。' },
]

export function getPilotRank(xp = 0) {
  let cur = PILOT_RANKS[0], next = PILOT_RANKS[1] || null
  for (let i = 0; i < PILOT_RANKS.length; i++) {
    if (xp >= PILOT_RANKS[i].xp) { cur = PILOT_RANKS[i]; next = PILOT_RANKS[i + 1] || null }
  }
  const pct = next ? Math.min(1, (xp - cur.xp) / Math.max(1, next.xp - cur.xp)) : 1
  return { ...cur, next, pct }
}

export function getCurrentChapter(state) {
  const rels = state.relaysCleared || []
  const subs = state.subBossesCleared || []
  for (const ch of CHAPTERS) {
    if (ch.id === 5) {
      if ((state.bossKills || 0) === 0) return ch
    } else if (ch.relay && ch.subBoss) {
      if (!rels.includes(ch.relay) || !subs.includes(ch.subBoss)) return ch
    } else if (ch.relay) {
      if (!rels.includes(ch.relay)) return ch
    }
  }
  return { id: 9, act: 2, code: 'ENDGAME', zh: '苍穹自由域 · 全境制霸', en: 'ENDLESS HORIZON', desc: '八幕全境战役通关！挑战终焉审神者、3连战苍穹试炼、10波无尽死斗、8大秘境遗迹与全22枚勋章！' }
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
    arenaBestWave: 0,
    bossKills: 0,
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
    // Purge legacy v1/v2/v3 saves for clean fresh campaign start on v4!
    localStorage.removeItem('inkrun_sandbox_v3')
    localStorage.removeItem('inkrun_sandbox_v2')
    localStorage.removeItem('inkrun_sandbox_v1')
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw)
    const base = defaultState()
    const merged = {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      career: { ...base.career, ...(parsed.career || {}) },
      trialBests: { ...(parsed.trialBests || {}) },
    }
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
  } catch {
    return defaultState()
  }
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
  const archetype = brandCounts.striker >= 2 ? '赤红突袭暴击流'
    : brandCounts.arc_proto >= 2 ? '电弧技师雷暴流'
      : brandCounts.bulwark >= 2 ? '圣盾铸造堡垒流'
        : brandCounts.ronin >= 2 ? '修罗影刃刺客流'
          : cores.red >= 3 ? '高火强攻构筑'
            : cores.yellow >= 3 ? '高频技能构筑'
              : cores.blue >= 3 ? '重甲防线构筑'
                : '自由均衡构筑'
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
