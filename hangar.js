// Visual AAA Game-UI 3D Hangar & Config Terminal (Zero Text Walls!)
// Custom SVG Mecha & Weapon Silhouettes | Visual Stat Bars | Glossy Paint Swatches | Segmented Controls
import {
  DIFFICULTIES, CHASSIS_FRAMES, WEAPONS, CORE_MODULES, LIVERIES, UPGRADE_DEFS, CHAPTERS, BOUNTY_DEFS,
  ACHIEVEMENT_DEFS, CONTRACT_POOL, APEX_RAID_DEF, GAUNTLET_DEF, ENEMY_BESTIARY, LORE_LOGS, REGION_TIERS, RELIC_VAULTS,
  ELEMENTS, BRAND_SETS, EXOTIC_CORES, BUILD_TEMPLATES, STORY_CHARACTERS,
  getPilotRank, getCurrentChapter, damCleared, getBuildSummary, getStats, ensureContracts, canAfford, spend, saveProgress, resetProgress,
} from './progression.js'
import { REGIONS, RELAY_SITES, SUB_BOSS_SITES, TRIAL_COURSES } from './world.js'
import { OPERATIONS, COURSE_VERSION, operationPayout, operationCheckpoint } from './instance-content.js'
import { STORY_ARC, getStoryClues, getGuidedNextStep } from './story-arc.js'
import { creatureCount, openCreatureGuide } from './creature-guide.js'
import { precisionGoal } from './trials.js'
import { GFX_PRESETS } from './quality.js'
import { WEATHER_MOODS } from './ink.js'

// Crisp Custom Vector Silhouettes for 4 Mecha Chassis & 6 Distinct Weapons
const CHASSIS_SVG = {
  valkyrie: `<svg viewBox="0 0 64 48" fill="none"><path d="M24 10l8-6 8 6M22 14h20l4 12-5 16h-6l-3-10-3 10h-6l-5-16z" stroke="#5ce8ff" stroke-width="2.2" fill="#17344d"/><path d="M14 14l8 4v10l-8-4zM50 14l-8 4v10l8-4z" fill="#ffcf54"/></svg>`,
  interceptor: `<svg viewBox="0 0 64 48" fill="none"><path d="M2 10l24 12v6L8 24zM62 10L38 22v6l18-4z" fill="#3ce4ff" opacity=".9"/><path d="M10 28l16-4v6l-12 6zM54 28l-16-4v6l12 6z" fill="#ffcf54"/><path d="M26 12h12l3 14-4 14h-10l-4-14z" stroke="#fff" stroke-width="2" fill="#183854"/></svg>`,
  bastion: `<svg viewBox="0 0 64 48" fill="none"><rect x="14" y="6" width="6" height="14" rx="1" fill="#ffcf54"/><rect x="44" y="6" width="6" height="14" rx="1" fill="#ffcf54"/><rect x="6" y="14" width="12" height="16" rx="2" fill="#3ce4ff" opacity=".85"/><rect x="46" y="14" width="12" height="16" rx="2" fill="#3ce4ff" opacity=".85"/><path d="M20 14h24v16l-5 12H25l-5-12z" stroke="#fff" stroke-width="2.2" fill="#1d354d"/></svg>`,
  phantom: `<svg viewBox="0 0 64 48" fill="none"><path d="M20 6l12 8 12-8" stroke="#ffcf54" stroke-width="2.6" stroke-linecap="round"/><path d="M12 10l12 14-8 14-8-6zM52 10L40 24l8 14 8-6z" fill="#ff4898" opacity=".85"/><path d="M25 15h14l3 13-5 13H27l-5-13z" stroke="#5ce8ff" stroke-width="2" fill="#22193d"/></svg>`,
}

const WEAPON_SVG = {
  pulse: `<svg viewBox="0 0 72 36" fill="none"><rect x="10" y="14" width="38" height="9" rx="2" fill="#d8e6f2"/><rect x="48" y="16" width="16" height="4" fill="#5ce8ff"/><rect x="20" y="9" width="14" height="5" rx="1" fill="#2c3e55"/><path d="M22 23l-3 9h6l3-9z" fill="#1f3144"/><rect x="34" y="23" width="6" height="8" fill="#5ce8ff"/></svg>`,
  scatter: `<svg viewBox="0 0 72 36" fill="none"><rect x="14" y="11" width="34" height="13" rx="2" fill="#f06e1c"/><rect x="48" y="12" width="14" height="5" fill="#d8e6f2"/><rect x="48" y="18" width="14" height="5" fill="#d8e6f2"/><circle cx="32" cy="26" r="7" fill="#ffcf54" stroke="#0b1522" stroke-width="2"/><path d="M18 24l-3 8h6l2-8z" fill="#2c3e55"/></svg>`,
  railgun: `<svg viewBox="0 0 72 36" fill="none"><rect x="6" y="14" width="24" height="9" rx="2" fill="#d8e6f2"/><rect x="30" y="12" width="38" height="4" fill="#ff4898"/><rect x="30" y="19" width="38" height="4" fill="#ff4898"/><path d="M36 16h28" stroke="#5ce8ff" stroke-width="2" stroke-dasharray="4 3"/><rect x="14" y="8" width="18" height="5" rx="1" fill="#5ce8ff"/><path d="M14 23l-3 9h6l2-9z" fill="#2c3e55"/></svg>`,
  vulcan: `<svg viewBox="0 0 72 36" fill="none"><rect x="10" y="12" width="24" height="13" rx="2" fill="#ffcf54"/><path d="M14 12V7h14v5" stroke="#d8e6f2" stroke-width="2.2"/><path d="M34 12h32M34 16h32M34 20h32M34 24h32" stroke="#d8e6f2" stroke-width="2.2"/><rect x="52" y="11" width="5" height="15" fill="#ff9626"/><circle cx="26" cy="27" r="6.5" fill="#ff9626" stroke="#0b1522" stroke-width="2"/></svg>`,
  solaris: `<svg viewBox="0 0 72 36" fill="none"><path d="M22 15L42 4l8 5-16 8zM22 21l20 11 8-5-16-8z" fill="#ffcf54"/><rect x="10" y="14" width="44" height="8" rx="2" fill="#fff"/><ellipse cx="58" cy="18" rx="5" ry="9" stroke="#5ce8ff" stroke-width="2.2"/><circle cx="58" cy="18" r="3" fill="#fff"/></svg>`,
  singularity: `<svg viewBox="0 0 72 36" fill="none"><rect x="8" y="14" width="26" height="9" rx="2" fill="#533288"/><path d="M34 12h24l6 3M34 24h24l6-3" stroke="#b85cff" stroke-width="3" stroke-linecap="round"/><ellipse cx="52" cy="18" rx="10" ry="5" transform="rotate(-24 52 18)" stroke="#5ce8ff" stroke-width="2"/><ellipse cx="52" cy="18" rx="10" ry="5" transform="rotate(24 52 18)" stroke="#ff4898" stroke-width="2"/><circle cx="52" cy="18" r="4" fill="#090414" stroke="#fff" stroke-width="1.5"/></svg>`,
}

const UP_ICO = {
  thruster: '⚡', armor: '🛡', weapon: '◎', melee: '⚔', scanner: '◈', wingman: '✈',
}

export function createHangar({
  state, pipeline, sfx, onApply, onFastTravel, onSetWaypoint,
  onStartOperation, onOpenDossier, onStartBounty, onStartTrial, onStopTrial, onStartArena, onStopArena, onStartApexRaid, onStartGauntlet,
  onSetQuality, onSetWeather, onSettingsChange, onImportSave, onReset, onClose,
}) {
  const root = document.createElement('div')
  root.id = 'hangar'
  root.hidden = true
  root.innerHTML = `
    <div class="hg-shell">
      <div class="hg-top">
        <div class="hg-brand">
          <span class="hg-tag">SKYARK HANGAR // 3D 预览</span>
          <h1>破空机库 <small id="hg-rank" style="font-size:12px;color:#5ce8ff;margin-left:6px;-webkit-text-fill-color:#5ce8ff"></small></h1>
        </div>
        <div class="hg-res">
          <div class="hg-chip"><span>◆ 合金</span><b id="hg-alloy">0</b></div>
          <div class="hg-chip cyan"><span>✦ 晶核</span><b id="hg-cores">0</b></div>
          <div class="hg-chip pink"><span>威胁</span><b id="hg-threat">LV.1</b></div>
          <button class="hg-close" id="hg-close">继续飞行 [G]</button>
        </div>
      </div>
      <div class="hg-tabs">
        <button class="hg-tab active" data-tab="upgrades">机架</button>
        <button class="hg-tab" data-tab="loadout">武装</button>
        <button class="hg-tab" data-tab="missions">战役</button>
        <button class="hg-tab" data-tab="operations">剧情副本</button>
        <button class="hg-tab" data-tab="trials">竞速 / 图鉴</button>
        <button class="hg-tab" data-tab="map">地图</button>
        <button class="hg-tab" data-tab="settings">设置</button>
      </div>
      <div class="hg-body">
        <div class="hg-pane active" id="pane-upgrades"></div>
        <div class="hg-pane" id="pane-loadout"></div>
        <div class="hg-pane" id="pane-missions"></div>
        <div class="hg-pane" id="pane-operations"></div>
        <div class="hg-pane" id="pane-trials"></div>
        <div class="hg-pane" id="pane-map"></div>
        <div class="hg-pane" id="pane-settings"></div>
      </div>
    </div>
    <div class="hg-stage-badge" id="hg-stage-badge">
      <span>LIVE 3D BAY // 拖动旋转</span>
      <b id="hg-stage-name">破空原型 · 红色</b>
      <small id="hg-stage-sub">脉冲步枪</small>
    </div>
  `
  document.body.appendChild(root)

  let guide=null
  function dismissGuide(){
    guide?.dispose()
    guide=null
  }
  function viewCreatures(id){
    dismissGuide()
    guide=openCreatureGuide(root,id,sfx,dismissGuide)
  }

  let activeTab = 'upgrades'
  let selChassis = state.chassis || 'valkyrie'
  let selWeapon = state.primary || 'pulse'
  let selChip = CORE_MODULES[0].id
  let selExotic = state.equippedExotic || EXOTIC_CORES[0].id
  let selChapterId = null
  let playerPos = { x: 0, y: 12, z: 0 }
  let activeEvent = null
  let activeBountyId = null
  let arenaRunning = false
  let trialId = null

  const tabs = root.querySelectorAll('.hg-tab')
  tabs.forEach(btn => {
    btn.onclick = () => {
      sfx?.uiClick(false)
      activeTab = btn.dataset.tab
      tabs.forEach(b => b.classList.toggle('active', b === btn))
      root.querySelectorAll('.hg-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + activeTab))
      const bodyEl = root.querySelector('.hg-body'); if (bodyEl) bodyEl.scrollTop = 0
      render()
    }
  })

  root.querySelector('#hg-close').onclick = () => { sfx?.uiClick(true); close() }

  function fmtCost(cost) {
    if (!cost) return '免费'
    const parts = []
    if (cost.alloy) parts.push(`${cost.alloy}◆`)
    if (cost.cores) parts.push(`${cost.cores}✦`)
    return parts.join(' ')
  }

  function statBar(label, pct, valStr, cls = '') {
    return `<div class="hg-bar-row"><span>${label}</span><div class="hg-bar-track"><div class="hg-bar-fill ${cls}" style="width:${Math.min(100, Math.max(12, Math.round(pct)))}%"></div></div><span style="text-align:right;color:#fff">${valStr}</span></div>`
  }

  // =========================================================================
  // TAB 1: CHASSIS (Visual 4-Icon Row + Stat-Bar Inspector) & 6 SLIM UPGRADES
  // =========================================================================
  function renderUpgrades() {
    const pane = root.querySelector('#pane-upgrades')
    const rk = getPilotRank(state.xp || 0)
    if (!CHASSIS_FRAMES[selChassis]) selChassis = state.chassis || 'valkyrie'
    const fr = CHASSIS_FRAMES[selChassis]
    const unlockedSet = state.unlockedChassis || ['valkyrie']
    const frUnlocked = unlockedSet.includes(fr.id)
    const frEquipped = (state.chassis || 'valkyrie') === fr.id
    const frCanBuy = !frUnlocked && canAfford(state, fr.cost)

    const tilesHtml = Object.values(CHASSIS_FRAMES).map(c => {
      const un = unlockedSet.includes(c.id), eq = (state.chassis || 'valkyrie') === c.id, sel = selChassis === c.id
      const shortName = c.zh.split('·')[0].trim()
      return `
        <div class="hg-tile ${sel ? 'sel' : ''} ${eq ? 'equipped' : ''} ${!un ? 'locked' : ''}" data-chassis="${c.id}">
          ${eq ? '<span class="hg-dot"></span>' : !un ? `<span class="hg-dot lock">${fmtCost(c.cost)}</span>` : ''}
          ${CHASSIS_SVG[c.id] || ''}
          <b>${shortName}</b>
          <small>${c.tag}</small>
        </div>
      `
    }).join('')

    const inspectorHtml = `
      <div class="hg-inspector">
        <div>
          <div class="hg-insp-hd">
            <h3>${fr.zh}</h3>
            <span class="hg-badge">${fr.moduleSlots} 芯片槽</span>
          </div>
          <div class="hg-insp-trait">${fr.trait}</div>
          <button class="hg-btn ${frEquipped ? 'done' : frUnlocked ? 'equip' : frCanBuy ? 'buy' : 'lock'}" id="hg-chassis-act" ${frEquipped || (!frUnlocked && !frCanBuy) ? 'disabled' : ''}>
            ${frEquipped ? '已装备 ✓' : frUnlocked ? '换用这台机架' : `解锁 · ${fmtCost(fr.cost)}`}
          </button>
        </div>
        <div class="hg-bars">
          ${statBar('装甲值', fr.hpMul * 68, `${Math.round(fr.hpMul * 100)}%`)}
          ${statBar('护盾值', fr.shieldMul * 58, `${Math.round(fr.shieldMul * 100)}%`)}
          ${statBar('最高速度', fr.spdMul * 78, `${Math.round(fr.spdMul * 100)}%`, 'amber')}
          ${statBar('光刃伤害', fr.bladeMul * 66, `${Math.round(fr.bladeMul * 100)}%`, 'pink')}
        </div>
      </div>
    `

    const upHtml = UPGRADE_DEFS.map(def => {
      const lv = state.upgrades[def.key] || 0
      const maxed = lv >= def.max
      const cost = maxed ? null : def.costs[lv]
      const ok = !maxed && canAfford(state, cost)
      const pips = Array.from({ length: def.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')
      const shortCur = (def.tiers[lv] || '').split('·')[0].trim()
      return `
        <div class="hg-up-row">
          <div class="hg-up-l">
            <div class="hg-up-ico">${UP_ICO[def.key] || '◆'}</div>
            <div class="hg-up-meta">
              <b>${def.zh}</b>
              <div class="hg-pips">${pips}</div>
              <small>${shortCur}</small>
            </div>
          </div>
          <button class="hg-btn sm ${maxed ? 'done' : ok ? 'buy' : 'lock'}" data-up="${def.key}" ${maxed || !ok ? 'disabled' : ''}>
            ${maxed ? 'MAX' : fmtCost(cost)}
          </button>
        </div>
      `
    }).join('')

    const relicCnt = (state.relicsFound || []).length
    pane.innerHTML = `
      <div class="hg-sec-title"><span>机架选择 · CHASSIS</span><b>LV.${rk.rank} ${rk.zh} · 伤害 +${Math.round(rk.bonus * 100)}% · 遗迹 ${relicCnt}/${RELIC_VAULTS.length}</b></div>
      <div class="hg-tile-row">${tilesHtml}</div>
      ${inspectorHtml}
      <div class="hg-sec-title"><span>机甲升级 · UPGRADES</span><b>6 项 · 每项最高 5 级</b></div>
      <div class="hg-up-grid">${upHtml}</div>
    `

    pane.querySelectorAll('[data-chassis]').forEach(el => {
      el.onclick = () => {
        const id = el.dataset.chassis
        selChassis = id
        sfx?.uiClick(false)
        // Instant equip on click if already unlocked for effortless 3D preview!
        if ((state.unlockedChassis || ['valkyrie']).includes(id) && state.chassis !== id) {
          state.chassis = id
          const maxSlots = CHASSIS_FRAMES[id]?.moduleSlots || 2
          if (state.equippedModules && state.equippedModules.length > maxSlots) state.equippedModules = state.equippedModules.slice(0, maxSlots)
          saveProgress(state); onApply()
        }
        render()
      }
    })
    const actBtn = pane.querySelector('#hg-chassis-act')
    if (actBtn) {
      actBtn.onclick = () => {
        if (!state.unlockedChassis) state.unlockedChassis = ['valkyrie']
        if (!state.unlockedChassis.includes(fr.id)) {
          if (!spend(state, fr.cost)) return
          state.unlockedChassis.push(fr.id)
        }
        state.chassis = fr.id
        const maxSlots = fr.moduleSlots || 2
        if (state.equippedModules && state.equippedModules.length > maxSlots) state.equippedModules = state.equippedModules.slice(0, maxSlots)
        saveProgress(state); onApply(); render()
      }
    }
    pane.querySelectorAll('[data-up]').forEach(btn => {
      btn.onclick = () => {
        const key = btn.dataset.up, def = UPGRADE_DEFS.find(d => d.key === key), lv = state.upgrades[key] || 0
        if (!def || lv >= def.max) return
        if (spend(state, def.costs[lv])) { state.upgrades[key] = lv + 1; saveProgress(state); onApply(); render() }
      }
    })
  }

  // =========================================================================
  // TAB 2: DIVISION-2 × DESTINY-2 BUILDCRAFTER (CORES, SETS, EXOTICS, PRESETS)
  // =========================================================================
  function renderLoadout() {
    const pane = root.querySelector('#pane-loadout')
    const curFrame = CHASSIS_FRAMES[state.chassis] || CHASSIS_FRAMES.valkyrie
    const maxSlots = curFrame.moduleSlots || 2
    const bSum = getBuildSummary(state)
    const liveSt = getStats(state)
    if (!WEAPONS[selWeapon]) selWeapon = state.primary || 'pulse'
    const w = WEAPONS[selWeapon]
    const wEl = ELEMENTS[w.element] || ELEMENTS.arc
    const wUnlocked = state.unlockedWeapons.includes(w.id)
    const secId = state.secondary || 'blade'
    const wEquipped1 = state.primary === w.id
    const wEquipped2 = secId === w.id
    const wCanBuy = !wUnlocked && canAfford(state, w.unlockCost)

    // Division 2 Red / Blue / Yellow Core Tiers + Live Crit/Cooldown Summary + Presets!
    const activeSetHtml = bSum.activeSets.length
      ? bSum.activeSets.map(s => `<span class="hg-badge" style="border-color:${s.color};color:${s.color}">${s.zh.split('·')[0].trim()} ${s.tier}件✓</span>`).join(' ')
      : `<span style="font-size:11px;color:#8ca9bf">装上 2 枚同系列芯片即可获得套装加成</span>`
    const loadouts = state.loadouts || [null, null, null]
    const presetHtml = ['A', 'B', 'C'].map((lbl, idx) => {
      const sv = loadouts[idx]
      return `
        <div style="display:flex;align-items:center;gap:3px;background:rgba(12,24,40,.85);border:1px solid ${sv ? 'rgba(92,232,255,.45)' : 'rgba(255,255,255,.14)'};border-radius:6px;padding:3px 6px">
          <button class="hg-btn sm ${sv ? 'equip' : 'lock'}" data-ld-load="${idx}" ${sv ? '' : 'disabled'} style="padding:2px 6px;font-size:10px">${sv ? `方案${lbl}·${sv.tag}` : `方案${lbl}(空)`}</button>
          <button class="hg-btn sm buy" data-ld-save="${idx}" title="把当前装备存为方案${lbl}" style="padding:2px 5px;font-size:10px">存</button>
        </div>
      `
    }).join('')
    const tplHtml = BUILD_TEMPLATES.map(tp => `
      <button class="hg-btn sm" data-tpl="${tp.id}" title="${tp.desc}" style="background:rgba(10,20,34,.92);border:1px solid ${tp.color};color:${tp.color};padding:3px 8px;font-size:10.5px">★ ${tp.zh}</button>
    `).join('')

    const buildBanner = `
      <div class="hg-inspector" style="margin-bottom:10px;grid-template-columns:1.25fr 1fr;gap:10px;padding:10px 12px">
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <b style="font-size:13.5px;color:#ffdf68">◈ ${bSum.archetype}</b>
            <span class="hg-badge" style="color:#ff5c74;border-color:#ff5c74">火力 ${bSum.cores.red}</span>
            <span class="hg-badge" style="color:#4cc0ff;border-color:#4cc0ff">装甲 ${bSum.cores.blue}</span>
            <span class="hg-badge" style="color:#ffcf40;border-color:#ffcf40">技能 ${bSum.cores.yellow}</span>
          </div>
          <div style="font-size:11px;color:#cbe5f6;margin-bottom:6px">
            暴击率 <b style="color:#ffcf54">${Math.round(liveSt.critChance * 100)}%</b> · 暴击伤害 <b style="color:#ff7894">${Math.round(liveSt.critDmg * 100)}%</b> · 技能冷却 <b style="color:#52f4ff">-${Math.round((1 - liveSt.skillHaste) * 100)}%</b>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">${activeSetHtml}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;justify-content:center">
          <div style="display:flex;gap:4px;flex-wrap:wrap">${presetHtml}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">
            <span style="font-size:10px;color:#8eddf0">推荐搭配</span>${tplHtml}
          </div>
        </div>
      </div>
    `

    const wepGrid = Object.values(WEAPONS).map(item => {
      const un = state.unlockedWeapons.includes(item.id), eq1 = state.primary === item.id, eq2 = secId === item.id, sel = selWeapon === item.id
      const el = ELEMENTS[item.element] || ELEMENTS.arc
      const badge = eq1 && eq2 ? '<span class="hg-dot" style="width:auto;height:15px;padding:0 5px;border-radius:4px;font-size:9px;font-weight:800;color:#111;background:#ffcf54">1+2</span>'
        : eq1 ? '<span class="hg-dot" style="width:auto;height:15px;padding:0 5px;border-radius:4px;font-size:9px;font-weight:800;color:#111;background:#ffcf54">1</span>'
        : eq2 ? '<span class="hg-dot" style="width:auto;height:15px;padding:0 5px;border-radius:4px;font-size:9px;font-weight:800;color:#05141c;background:#52f4ff">2</span>'
        : !un ? `<span class="hg-dot lock">${fmtCost(item.unlockCost)}</span>` : ''
      return `
        <div class="hg-tile ${sel ? 'sel' : ''} ${(eq1 || eq2) ? 'equipped' : ''} ${!un ? 'locked' : ''}" data-weap="${item.id}">
          ${badge}
          ${WEAPON_SVG[item.id] || ''}
          <b>${item.zh}</b>
          <small style="color:${el.color}">${el.icon} ${el.zh} · 弹匣 ${item.magSize}</small>
        </div>
      `
    }).join('')

    const pwrPct = Math.min(100, Math.round((w.damage * w.pellets) / 7.4 * 100))
    const rpmPct = Math.min(100, Math.round((0.052 / w.fireRate) * 100))
    const wepInsp = `
      <div class="hg-inspector">
        <div>
          <div class="hg-insp-hd">
            <h3>${w.zh}</h3>
            <span class="hg-badge" style="color:${wEl.color};border-color:${wEl.color}">${wEl.icon} ${wEl.zh} // ${wEl.en}</span>
          </div>
          <div class="hg-insp-trait">${w.desc}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="hg-btn sm ${wEquipped1 ? 'done' : wUnlocked ? 'equip' : wCanBuy ? 'buy' : 'lock'}" id="hg-wep-act" ${wEquipped1 || (!wUnlocked && !wCanBuy) ? 'disabled' : ''}>
              ${wEquipped1 ? '[1] 主武器 ✓' : wUnlocked ? '设为 [1] 主武器' : `解锁 · ${fmtCost(w.unlockCost)}`}
            </button>
            ${wUnlocked ? `<button class="hg-btn sm ${wEquipped2 ? 'done' : 'equip'}" id="hg-wep-act2" ${wEquipped2 ? 'disabled' : ''}>${wEquipped2 ? '[2] 副武器 ✓' : '设为 [2] 副武器'}</button>` : ''}
          </div>
        </div>
        <div class="hg-bars">
          ${statBar('单发威力', pwrPct, `${Math.round(w.damage * w.pellets * 20)}`, 'amber')}
          ${statBar('射速', rpmPct, `${Math.round(1 / w.fireRate)}/s`)}
          ${statBar('弹速', Math.min(100, (w.speed / 440) * 100), `${w.speed}m/s`, 'pink')}
        </div>
      </div>
    `

    // Destiny-2 Golden Exotic Core Slot (Equip 1 of 6 Game-Changing Exotics!)
    const exUnSet = state.unlockedExotics || []
    const exGrid = EXOTIC_CORES.map(ex => {
      const un = exUnSet.includes(ex.id), eq = state.equippedExotic === ex.id, sel = selExotic === ex.id
      return `
        <div class="hg-mchip ${eq ? 'on' : ''} ${!un ? 'lock' : ''}" data-exotic="${ex.id}" style="border-color:${eq ? '#ffcf40' : sel ? ex.color : 'rgba(255,207,64,.28)'};background:${eq ? 'rgba(255,190,48,.16)' : ''}">
          <b style="color:${eq ? '#ffdf68' : ex.color}">✦ ${ex.zh}</b>
          <small>${eq ? '已装 ✓' : un ? ex.tag : fmtCost(ex.cost)}</small>
        </div>
      `
    }).join('')
    const activeEx = EXOTIC_CORES.find(e => e.id === selExotic) || EXOTIC_CORES[0]
    const exUn = exUnSet.includes(activeEx.id), exEq = state.equippedExotic === activeEx.id, exOk = !exUn && canAfford(state, activeEx.cost)

    // 12 Brand-Tagged Tactical Chips (2pc / 3pc Brand Set Synergies!)
    const modGrid = CORE_MODULES.map(m => {
      const un = (state.unlockedModules || []).includes(m.id)
      const eq = (state.equippedModules || []).includes(m.id)
      const br = BRAND_SETS[m.brand]
      return `
        <div class="hg-mchip ${eq ? 'on' : ''} ${!un ? 'lock' : ''}" data-mod="${m.id}" style="border-left:3px solid ${br?.color || '#52f4ff'}">
          <b>${m.zh}</b>
          <small style="color:${eq ? '#ffdf68' : br?.color || '#8eddf0'}">${br?.zh.split('·')[0].trim() || ''} · ${eq ? '已装 ✓' : un ? '未装' : fmtCost(m.cost)}</small>
        </div>
      `
    }).join('')
    const activeChip = CORE_MODULES.find(m => m.id === selChip) || CORE_MODULES[0]
    const activeBr = BRAND_SETS[activeChip.brand]
    const brCnt = bSum.brandCounts[activeChip.brand] || 0
    const chUn = (state.unlockedModules || []).includes(activeChip.id)
    const chEq = (state.equippedModules || []).includes(activeChip.id)
    const chOk = !chUn && canAfford(state, activeChip.cost)

    const curLiv = LIVERIES.find(l => l.id === state.livery) || LIVERIES[0]
    const swatchBtns = LIVERIES.map(l => {
      const un = state.unlockedLiveries.includes(l.id), eq = state.livery === l.id
      return `<button class="hg-sw-btn ${eq ? 'on' : ''} ${!un ? 'lock' : ''}" data-liv="${l.id}" title="${l.name} (${fmtCost(l.cost)})" style="background:${l.swatch}"></button>`
    }).join('')

    const secName = secId === 'blade' ? '光刃' : (WEAPONS[secId]?.zh || '光刃')
    pane.innerHTML = `
      ${buildBanner}
      <div class="hg-sec-title">
        <span>主副武器 · DUAL SLOTS</span>
        <b style="display:flex;align-items:center;gap:8px">
          <span>[1] ${WEAPONS[state.primary]?.zh || '脉冲步枪'}</span>
          <span style="color:#52f4ff">[2] ${secName}</span>
          ${secId !== 'blade' ? '<button class="hg-btn sm equip" id="hg-sec-blade" style="padding:2px 8px;font-size:10px">切回光刃</button>' : ''}
        </b>
      </div>
      <div class="hg-wep-grid">${wepGrid}</div>
      ${wepInsp}
      <div class="hg-sec-title"><span style="color:#ffcf40">✦ 特殊核心 · EXOTIC CORE (限装 1 件)</span><b>${bSum.exotic ? bSum.exotic.zh : '未装配'}</b></div>
      <div class="hg-chip-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${exGrid}</div>
      <div class="hg-chip-tip" style="border-color:rgba(255,207,64,.45)">
        <span><b style="color:#ffdf68">✦ ${activeEx.zh}</b>：${activeEx.desc}</span>
        <button class="hg-btn sm ${exEq ? 'equip' : exUn ? 'equip' : exOk ? 'buy' : 'lock'}" id="hg-ex-act" ${!exUn && !exOk ? 'disabled' : ''}>
          ${exEq ? '卸下' : exUn ? '装备核心' : `解锁 ${fmtCost(activeEx.cost)}`}
        </button>
      </div>
      <div class="hg-sec-title"><span>套装芯片 · BRAND MODS</span><b>槽位 ${(state.equippedModules || []).length}/${maxSlots} · 2 件、3 件各有加成</b></div>
      <div class="hg-chip-grid">${modGrid}</div>
      <div class="hg-chip-tip">
        <div style="flex:1;min-width:0">
          <div><b style="color:#ffcf54">${activeChip.zh}</b>：${activeChip.desc}</div>
          ${activeBr ? `<div style="margin-top:4px;font-size:10.5px;color:${activeBr.color}"><b>${activeBr.zh} (${brCnt}/3)</b> · ${activeBr.p2} | ${activeBr.p3}</div>` : ''}
        </div>
        <button class="hg-btn sm ${chEq ? 'equip' : chUn ? 'equip' : chOk ? 'buy' : 'lock'}" id="hg-chip-act" ${!chUn && !chOk ? 'disabled' : ''}>
          ${chEq ? '卸下' : chUn ? '装配' : `解锁 ${fmtCost(activeChip.cost)}`}
        </button>
      </div>
      <div class="hg-sec-title"><span>机甲涂装 · LIVERY</span><b>${curLiv.name}</b></div>
      <div class="hg-swatch-bar">
        ${swatchBtns}
        <span style="margin-left:auto;font-size:11px;color:#8eddf0">点击色块更换机甲颜色</span>
      </div>
    `

    // Bind 3 Saved Loadouts + 3 Curated Archetype Templates!
    pane.querySelectorAll('[data-ld-save]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.ldSave)
        if (!state.loadouts) state.loadouts = [null, null, null]
        state.loadouts[idx] = {
          tag: bSum.archetype.slice(0, 4),
          chassis: state.chassis, primary: state.primary, secondary: state.secondary || 'blade',
          modules: [...(state.equippedModules || [])], exotic: state.equippedExotic || null, livery: state.livery,
        }
        sfx?.uiClick(true); saveProgress(state); render()
      }
    })
    pane.querySelectorAll('[data-ld-load]').forEach(btn => {
      btn.onclick = () => {
        const sv = (state.loadouts || [])[Number(btn.dataset.ldLoad)]
        if (!sv) return
        if ((state.unlockedChassis || ['valkyrie']).includes(sv.chassis)) state.chassis = sv.chassis
        if (state.unlockedWeapons.includes(sv.primary)) state.primary = sv.primary
        if (sv.secondary === 'blade' || state.unlockedWeapons.includes(sv.secondary)) state.secondary = sv.secondary
        const cap = CHASSIS_FRAMES[state.chassis]?.moduleSlots || 2
        state.equippedModules = (sv.modules || []).filter(id => (state.unlockedModules || []).includes(id)).slice(0, cap)
        state.equippedExotic = sv.exotic && (state.unlockedExotics || []).includes(sv.exotic) ? sv.exotic : null
        if (state.unlockedLiveries.includes(sv.livery)) state.livery = sv.livery
        sfx?.uiClick(true); saveProgress(state); onApply(); render()
      }
    })
    pane.querySelectorAll('[data-tpl]').forEach(btn => {
      btn.onclick = () => {
        const tp = BUILD_TEMPLATES.find(t => t.id === btn.dataset.tpl)
        if (!tp) return
        if ((state.unlockedChassis || ['valkyrie']).includes(tp.chassis)) state.chassis = tp.chassis
        if (state.unlockedWeapons.includes(tp.primary)) state.primary = tp.primary
        if (tp.secondary === 'blade' || state.unlockedWeapons.includes(tp.secondary)) state.secondary = tp.secondary
        const cap = CHASSIS_FRAMES[state.chassis]?.moduleSlots || 2
        const eqM = tp.modules.filter(id => (state.unlockedModules || []).includes(id)).slice(0, cap)
        if (eqM.length) state.equippedModules = eqM
        if ((state.unlockedExotics || []).includes(tp.exotic)) state.equippedExotic = tp.exotic
        selExotic = tp.exotic; selChip = tp.modules[0]; selWeapon = tp.primary
        sfx?.uiClick(true); saveProgress(state); onApply(); render()
      }
    })

    pane.querySelectorAll('[data-exotic]').forEach(el => {
      el.onclick = () => {
        const id = el.dataset.exotic
        selExotic = id; sfx?.uiClick(false)
        if ((state.unlockedExotics || []).includes(id)) {
          state.equippedExotic = state.equippedExotic === id ? null : id
          saveProgress(state); onApply()
        }
        render()
      }
    })
    const exAct = pane.querySelector('#hg-ex-act')
    if (exAct) {
      exAct.onclick = () => {
        if (!state.unlockedExotics) state.unlockedExotics = []
        if (!state.unlockedExotics.includes(activeEx.id)) {
          if (!spend(state, activeEx.cost)) return
          state.unlockedExotics.push(activeEx.id)
          state.equippedExotic = activeEx.id
        } else {
          state.equippedExotic = state.equippedExotic === activeEx.id ? null : activeEx.id
        }
        saveProgress(state); onApply(); render()
      }
    }

    pane.querySelectorAll('[data-weap]').forEach(el => {
      el.onclick = () => {
        const id = el.dataset.weap
        selWeapon = id
        sfx?.uiClick(false)
        render()
      }
    })
    const wepAct = pane.querySelector('#hg-wep-act')
    if (wepAct) {
      wepAct.onclick = () => {
        if (!state.unlockedWeapons.includes(w.id)) { if (!spend(state, w.unlockCost)) return; state.unlockedWeapons.push(w.id) }
        state.primary = w.id; saveProgress(state); onApply(); render()
      }
    }
    const wepAct2 = pane.querySelector('#hg-wep-act2')
    if (wepAct2) {
      wepAct2.onclick = () => {
        if (!state.unlockedWeapons.includes(w.id)) return
        state.secondary = w.id; saveProgress(state); onApply(); render()
      }
    }
    const secBladeBtn = pane.querySelector('#hg-sec-blade')
    if (secBladeBtn) {
      secBladeBtn.onclick = () => {
        state.secondary = 'blade'; saveProgress(state); onApply(); render()
      }
    }
    pane.querySelectorAll('[data-mod]').forEach(el => {
      el.onclick = () => {
        const id = el.dataset.mod
        selChip = id
        sfx?.uiClick(false)
        if ((state.unlockedModules || []).includes(id)) {
          if (!state.equippedModules) state.equippedModules = []
          const idx = state.equippedModules.indexOf(id)
          if (idx >= 0) state.equippedModules.splice(idx, 1)
          else { if (state.equippedModules.length >= maxSlots) state.equippedModules.shift(); state.equippedModules.push(id) }
          saveProgress(state); onApply()
        }
        render()
      }
    })
    const chipAct = pane.querySelector('#hg-chip-act')
    if (chipAct) {
      chipAct.onclick = () => {
        if (!state.unlockedModules) state.unlockedModules = []
        if (!state.equippedModules) state.equippedModules = []
        if (!state.unlockedModules.includes(activeChip.id)) {
          if (!spend(state, activeChip.cost)) return
          state.unlockedModules.push(activeChip.id)
        }
        const idx = state.equippedModules.indexOf(activeChip.id)
        if (idx >= 0) state.equippedModules.splice(idx, 1)
        else { if (state.equippedModules.length >= maxSlots) state.equippedModules.shift(); state.equippedModules.push(activeChip.id) }
        saveProgress(state); onApply(); render()
      }
    }
    pane.querySelectorAll('[data-liv]').forEach(btn => {
      btn.onclick = () => {
        const id = Number(btn.dataset.liv), l = LIVERIES.find(v => v.id === id)
        if (!state.unlockedLiveries.includes(id)) { if (!spend(state, l.cost)) return; state.unlockedLiveries.push(id) }
        state.livery = id; saveProgress(state); onApply(); render()
      }
    })
  }

  // =========================================================================
  // TAB 3: 《天幕协议》STORY OPERATIONS BOARD + ENDGAME MODES & BOUNTIES
  // =========================================================================
  function renderMissions() {
    const pane = root.querySelector('#pane-missions')
    const curCh = getCurrentChapter(state)
    const rels = state.relaysCleared || [], subs = state.subBossesCleared || []
    const isChDone = ch => ch.id === 5 ? damCleared(state) : (!ch.relay || rels.includes(ch.relay)) && (!ch.subBoss || subs.includes(ch.subBoss))
    const viewCh = CHAPTERS.find(c => c.id === (selChapterId || (curCh.id <= 8 ? curCh.id : 8))) || CHAPTERS[0]
    const chPills = CHAPTERS.map(ch => {
      const done = isChDone(ch), cur = ch.id === curCh.id, sel = ch.id === viewCh.id
      return `<button class="hg-btn sm ${sel ? 'buy' : done ? 'done' : cur ? 'equip' : 'lock'}" data-ch="${ch.id}" style="padding:4px 8px;font-size:10.5px">${done ? '✓ ' : cur ? '★ ' : ''}第${ch.id}章</button>`
    }).join('')

    const logEntries = (state.storyLog || []).slice(-4).reverse().map(lg => {
      const ch = STORY_CHARACTERS[lg.who] || STORY_CHARACTERS.linlan
      return `<div style="display:flex;gap:7px;align-items:flex-start;font-size:11px;line-height:1.45;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span style="flex:0 0 20px;height:20px;border-radius:5px;background:${ch.color};color:#091320;font-weight:900;display:grid;place-items:center;font-size:11px">${ch.badge}</span><div><b style="color:${ch.color}">${ch.name}</b> <span style="color:#dbe8f5">${lg.text}</span></div></div>`
    }).join('')

    const contracts = ensureContracts(state)
    const ctHtml = contracts.map(ct => {
      const def = CONTRACT_POOL.find(t => t.id === ct.id)
      if (!def) return ''
      const pct = Math.round(100 * Math.min(1, (ct.prog || 0) / def.goal))
      return `
        <div class="hg-row-card">
          <div style="flex:1;min-width:0">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#fff9ec;margin-bottom:5px">
              <b>${def.zh}</b><span style="color:#5ce8ff">${ct.prog || 0}/${def.goal}</span>
            </div>
            <div class="hg-bar-track"><div class="hg-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <span class="hg-badge">+${def.alloy}◆ +${def.cores}✦</span>
        </div>
      `
    }).join('')

    const mul = 1 + (state.threatLevel - 1) * 0.35
    const bCards = BOUNTY_DEFS.map(b => {
      const isAct = activeBountyId === b.id
      return `
        <div class="hg-row-card">
          <div style="min-width:0">
            <b style="font-size:13px;color:#fff9ec;display:block">${b.name.replace('悬赏 · ', '')}</b>
            <small style="font-size:10.5px;color:#ffcf54">+${Math.round(b.rewardAlloy * mul)}◆ +${b.rewardCores}✦ · ${REGIONS.find(r => r.id === b.region)?.zh || '附近'}</small>
          </div>
          <button class="hg-btn sm ${isAct ? 'done' : 'buy'}" data-bounty="${b.id}" ${isAct ? 'disabled' : ''}>${isAct ? '追踪中' : '接取'}</button>
        </div>
      `
    }).join('')

    pane.innerHTML = `
      <div class="hg-sec-title"><span>主线任务 · STORY OPERATIONS</span><b>${curCh.id <= CHAPTERS.length ? curCh.code : '主线已通关'}</b></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">${chPills}</div>
      <div class="hg-inspector" style="grid-template-columns:1fr;margin-bottom:10px;padding:11px 13px;gap:6px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <b style="font-size:14px;color:#fff9ec">${viewCh.code} · ${viewCh.zh}</b>
            <span class="hg-badge" style="margin-left:6px;color:#ffcf54;border-color:#ffcf54">推荐装备　${viewCh.recommendBuild || '均衡搭配'}</span>
          </div>
          <button class="hg-btn sm buy" id="hg-op-deploy">前往任务区域 ▶</button>
        </div>
        <div style="font-size:11.5px;color:#d6e9f8;line-height:1.5">${viewCh.desc}</div>
        <div style="font-size:11px;color:#ffdf68;background:rgba(255,196,48,.10);border-left:3px solid #ffcf40;padding:5px 8px;border-radius:4px">${viewCh.mechanic || ''}</div>
        ${logEntries ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(92,232,255,.22)"><div style="font-size:10px;color:#6fe4ff;letter-spacing:1px;margin-bottom:3px">COMMS ARCHIVE // 最近通讯</div>${logEntries}</div>` : ''}
      </div>
      <div class="hg-sec-title"><span>开放世界挑战 · ENDGAME</span><b>守卫 / 连战 / 突袭</b></div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">
        <div class="hg-row-card pink">
          <div><b style="font-size:14px;color:#fff9ec">无尽守卫战</b><small style="display:block;font-size:11px;color:#8eddf0">最高通过 ${state.arenaBestWave || 0} 波 · 每 5 波出现攻城舰</small></div>
          <button class="hg-btn ${arenaRunning ? 'equip' : 'buy'}" id="hg-arena-btn">${arenaRunning ? '结束挑战' : '开始守卫'}</button>
        </div>
        <div class="hg-row-card violet">
          <div><b style="font-size:14px;color:#fff9ec">首领连战 · 共 3 轮</b><small style="display:block;font-size:11px;color:#d296ff">已通关 ${state.career?.gauntletClears || 0} 次 · 通关奖励 +900◆ +12✦</small></div>
          <button class="hg-btn buy" id="hg-gauntlet-btn">开始连战</button>
        </div>
        <div class="hg-row-card accent">
          <div><b style="font-size:14px;color:#fff9ec">突袭重型指挥舰</b><small style="display:block;font-size:11px;color:#ffcf54">已击毁 ${state.career?.apexKills || 0} 次 · 奖励 +680◆ +8✦</small></div>
          <button class="hg-btn buy" id="hg-apex-btn">立即突袭</button>
        </div>
      </div>
      <div class="hg-sec-title"><span>每日任务 · CONTRACTS</span><b>已完成 ${state.career?.contractsDone || 0}</b></div>
      <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:12px">${ctHtml}</div>
      <div class="hg-sec-title"><span>悬赏任务 · BOUNTIES</span><b>${BOUNTY_DEFS.length} 项悬赏</b></div>
      <div class="hg-up-grid">${bCards}</div>
    `

    pane.querySelectorAll('[data-ch]').forEach(btn => {
      btn.onclick = () => { selChapterId = Number(btn.dataset.ch); sfx?.uiClick(false); render() }
    })
    const opDeploy = pane.querySelector('#hg-op-deploy')
    if (opDeploy) {
      opDeploy.onclick = () => {
        const reg = REGIONS.find(r => r.id === viewCh.region) || REGIONS[1]
        sfx?.uiClick(true); close(); onFastTravel(reg)
      }
    }

    pane.querySelector('#hg-arena-btn').onclick = () => { sfx?.uiClick(true); close(); if (arenaRunning) onStopArena(); else onStartArena() }
    pane.querySelector('#hg-gauntlet-btn').onclick = () => { sfx?.uiClick(true); close(); onStartGauntlet?.() }
    pane.querySelector('#hg-apex-btn').onclick = () => { sfx?.uiClick(true); close(); onStartApexRaid() }
    pane.querySelectorAll('[data-bounty]').forEach(btn => {
      btn.onclick = () => {
        const def = BOUNTY_DEFS.find(b => b.id === btn.dataset.bounty)
        if (!def) return
        sfx?.uiClick(true); close(); onStartBounty(def)
      }
    })
  }

  // =========================================================================
  // TAB 4: COMPACT TRIALS, VISUAL MEDAL BADGES & 10-CLASS BESTIARY
  // =========================================================================
  function renderOperations() {
    const pane = root.querySelector('#pane-operations')
    const defs = Object.values(OPERATIONS)
    const count = defs.filter(d => state.operations?.[d.id]?.clears).length
    const clues = getStoryClues(state)
    const clueCount = clues.filter(c => c.unlocked).length
    const guided = getGuidedNextStep(state)
    pane.innerHTML = `
      <div class="hg-sec-title"><span>七号线档案 · 北岸 317　/　剧情副本</span><b>通关 ${count} / ${defs.length} · 物证 ${clueCount} / ${clues.length}</b></div>
      <div class="hg-banner-box" style="margin-bottom:12px">
        <div>
          <span class="hg-tag">STANDALONE CAMPAIGN // 北岸三章独立物证线</span>
          <h3>${STORY_ARC.title}</h3>
          <p>${guided.title} — ${STORY_ARC.tagline}</p>
        </div>
        <button class="hg-btn equip" id="hg-open-dossier">◈ 案件线索板 (${clueCount}/${clues.length})</button>
      </div>
      ${defs.map(d => {
        const rec = state.operations?.[d.id]
        const point = operationCheckpoint(state,d.id)
        const first = !rec?.clears
        const payout = operationPayout(d,first,state.difficulty)
        const best = rec?.version === COURSE_VERSION ? '最佳 ' : '旧版最佳 '
        const challenge = d.id === 'pass' ? '救出吊篮里的老周并通关' : d.id === 'archive'
          ? '两条路各通关一次　' + (rec?.routes?.inside ? '✓' : '○') + ' 车厢　' + (rec?.routes?.outside ? '✓' : '○') + ' 车顶'
          : '救生艇到达时耐久至少 75%' + (rec?.boatBest != null ? '　最佳 ' + Number(rec.boatBest) + '%' : '')
        const earned = d.id === 'pass' ? rec?.workerSaved : d.id === 'archive' ? rec?.routes?.inside && rec.routes.outside : rec?.boatBest >= 75
        return `<article class="op-card" style="--accent:${d.color}">
          <div class="op-head"><span>第 ${d.number} 章　/　${d.subtitle}</span><span>${first ? d.area : '已完成 ' + Number(rec.clears) + ' 次　' + best + Math.floor(rec.best/60)+' 分 '+(rec.best%60).toFixed(2)+' 秒'}</span></div>
          <div class="op-head"><h2>${d.title}</h2><button class="wg-launch" data-guide="${d.id}">生物图鉴　›</button></div><p>${d.description}</p>
          ${(() => { const a = STORY_ARC.acts.find(x => x.id === d.id); return a ? `<div class="op-story-link">${rec?.clears ? '◈ 已核实物证：' + a.evidence : '▸ 承接线索：' + a.hook}</div>` : '' })()}
          <div class="op-path">${d.route}</div>
          <div class="op-challenge">${challenge}　·　${earned ? '已领取 1 晶核' : '首次达成送 1 晶核'}</div>
          <div class="op-foot"><span>${first ? '首通　' + payout.alloy + ' 合金　' + d.cores + ' 晶核　' + payout.xp + ' 经验' : '重打　' + payout.alloy + ' 合金　' + payout.xp + ' 经验'}</span>
          <div class="op-actions"><button class="hg-btn ${point?'':'buy'}" data-operation="${d.id}">${point ? '从头开始' : first ? '开始行动　▶' : '再次出击　▶'}</button>
          ${point?`<button class="hg-btn buy" data-resume="${d.id}">${DIFFICULTIES[point.difficulty].zh} · 继续第 ${point.step+1} 段　▶</button>`:''}</div></div>
        </article>`
      }).join('')}
      <p class="hg-race-rules">建议按章节顺序体验。出击会退出正在进行的竞速或首领挑战。每章 14 段，自动存档。继续行动沿用出发时的难度。通关后结算奖励。</p>`
    const dosBtn = pane.querySelector('#hg-open-dossier')
    if (dosBtn && onOpenDossier) dosBtn.onclick = () => { sfx.uiClick(true); onOpenDossier() }
    pane.querySelectorAll('[data-guide]').forEach(btn=>btn.onclick=()=>viewCreatures(btn.dataset.guide))
    pane.querySelectorAll('[data-resume]').forEach(button => {
      const id=button.dataset.resume
      button.onclick = () => { sfx.uiClick(true); close(); onStartOperation(OPERATIONS[id],operationCheckpoint(state,id)) }
    })
    pane.querySelectorAll('[data-operation]').forEach(button => {
      button.onclick = () => { sfx.uiClick(true); close(); onStartOperation(OPERATIONS[button.dataset.operation]) }
    })
  }

  function renderTrials() {
    const pane = root.querySelector('#pane-trials')
    const tRows = TRIAL_COURSES.map(tr => {
      const best = state.trialBests?.[tr.id]
      const gold = best && best <= tr.parTime
      const score = state.trialPrecision?.[tr.id] || 0
      const goal = precisionGoal(tr)
      return `
        <div class="hg-row-card ${gold ? 'accent' : ''}">
          <div class="hg-race-info">
            <b>${gold ? '★ ' : ''}${tr.name}</b>
            <small>金牌 ≤ ${tr.parTime}s　最佳 ${best ? best.toFixed(2) + 's' : '—'}</small>
            <small class="${score >= goal ? 'earned' : ''}">金圈 ${score}/${tr.rings.length}　${score >= goal ? '已获精准奖励' : '穿过 ' + goal + ' 个金圈奖 1 晶核'}</small>
          </div>
          <button class="hg-btn sm equip" data-trial="${tr.id}">${trialId === tr.id ? '重试' : '出发'}</button>
        </div>
      `
    }).join('')

    const medals = ACHIEVEMENT_DEFS.map(a => {
      const got = (state.achievements || []).includes(a.id)
      return `<div class="hg-medal ${got ? 'on' : ''}" title="${a.desc}"><span style="font-size:16px">${got ? '★' : '☆'}</span><div><b>${a.zh}</b><small>${got ? '已解锁' : `+${a.reward.alloy}◆`}</small></div></div>`
    }).join('')

    const bestiary = ENEMY_BESTIARY.map(b => `
      <div class="hg-card">
        <div class="hg-card-hd"><h3>${b.zh}</h3><span class="hg-badge">${b.tier}</span></div>
        <p class="hg-desc">${b.tactic}</p>
      </div>
    `).join('')

    pane.innerHTML = `
      <div class="hg-sec-title"><span>穿环竞速 · SPEED TRIALS</span>${trialId ? '<button class="hg-btn sm buy" id="hg-trial-exit">退出本次竞速</button>' : `<b>${TRIAL_COURSES.length} 条赛道</b>` }</div>
      <p class="hg-race-rules">穿过第一个环开始计时。按顺序穿环，漏环可以回头补穿。单次完赛穿过的金色内圈越多，精准分越高。每条赛道的完赛、金牌和精准奖励各发一次晶核，重赛仍有合金和经验。</p>
      <div class="hg-up-grid" style="margin-bottom:12px">${tRows}</div>
      <div class="hg-sec-title"><span>勋章 · MEDALS</span><b>${(state.achievements || []).length}/${ACHIEVEMENT_DEFS.length}</b></div>
      <div class="hg-medal-grid">${medals}</div>
      <div class="hg-sec-title"><span>敌人图鉴</span><button class="hg-btn sm buy" id="hg-creatures">查看 ${creatureCount} 种野外生物　›</button></div>
      <div class="hg-grid">${bestiary}</div>
    `
    pane.querySelector('#hg-creatures').onclick=()=>viewCreatures('archive')
    const exit = pane.querySelector('#hg-trial-exit')
    if (exit) exit.onclick = () => { sfx?.uiClick(false); close(); onStopTrial() }
    pane.querySelectorAll('[data-trial]').forEach(btn => {
      btn.onclick = () => {
        const tr = TRIAL_COURSES.find(v => v.id === btn.dataset.trial)
        if (!tr) return
        sfx?.uiClick(true); close(); onStartTrial(tr)
      }
    })
  }

  // =========================================================================
  // TAB 5: INTERACTIVE BASIN MAP
  // =========================================================================
  function renderMap() {
    const pane = root.querySelector('#pane-map')
    const sx = x => 210 + x * 0.174
    const sy = z => 210 + (z + 450) * 0.197
    const byId = Object.fromEntries(REGIONS.map(r => [r.id, r]))
    const routes = [
      ['hub', 'canyon', 'skyline', 'citadel', 'trench'],
      ['badlands', 'quarry', 'canyon', 'shipyard', 'archipelago', 'windfarm', 'reef', 'hub', 'highland'],
    ].map(ids => ids.map((id, i) => {
      const r = byId[id]
      return (i ? 'L' : 'M') + sx(r.x) + ',' + sy(r.z)
    }).join(' ')).join(' ')
    const relaySvg = RELAY_SITES.map(r => {
      const cl = state.relaysCleared.includes(r.id)
      return `<g transform="translate(${sx(r.x)},${sy(r.z)})"><polygon points="0,-6 5,0 0,6 -5,0" fill="${cl ? '#42d7f6' : '#e22a67'}" stroke="#080b10" stroke-width="1.8"/></g>`
    }).join('')
    const relicSvg = RELIC_VAULTS.map(rv => {
      if ((state.relicsFound || []).includes(rv.id)) return ''
      return `<g transform="translate(${sx(rv.x)},${sy(rv.z)})"><polygon points="0,-5 4.5,0 0,5 -4.5,0" fill="#ffd24a" stroke="#080b10" stroke-width="1.5"/></g>`
    }).join('')
    const subSvg = SUB_BOSS_SITES.map(sb => {
      if ((state.subBossesCleared || []).includes(sb.id)) return ''
      return `<g transform="translate(${sx(sb.x)},${sy(sb.z)})"><circle r="6.5" fill="none" stroke="#ffcf54" stroke-width="2"/><circle r="2.6" fill="#e22a67"/></g>`
    }).join('')
    const regSvg = REGIONS.map(r => {
      const disc = state.discovered.includes(r.id)
      const isWp = state.waypoint?.id === r.id
      const tInfo = REGION_TIERS[r.id] || REGION_TIERS.canyon
      return `<g data-wp="${r.id}" class="hg-map-point" transform="translate(${sx(r.x)},${sy(r.z)})"><title>${r.zh} · ${isWp ? '取消标记' : '标记目的地'}</title><circle r="${r.id === 'citadel' ? 10 : 7.5}" fill="${disc ? '#1d4460' : '#182430'}" stroke="${isWp ? '#ffbb59' : disc ? tInfo.color : '#536878'}" stroke-width="2"/><text y="${r.id === 'hub' ? 21 : -15}" paint-order="stroke" stroke="#0d1b29" stroke-width="3" text-anchor="middle" fill="${isWp ? '#ffcf54' : disc ? '#fff9ec' : '#a7bacc'}" font-size="10" font-weight="900">${r.zh.split('·')[0].trim()}</text></g>`
    }).join('')
    const px = sx(playerPos.x), py = sy(playerPos.z)
    const locList = REGIONS.map(r => {
      const isWp = state.waypoint?.id === r.id
      const tInfo = REGION_TIERS[r.id] || REGION_TIERS.canyon
      return `
        <div class="hg-loc">
          <b style="display:flex;align-items:center;gap:5px"><span>${r.zh.split('·')[0].trim()}</span><span style="font-size:9px;padding:1px 4px;border-radius:3px;background:rgba(255,255,255,.08);color:${tInfo.color}">T${tInfo.tier}</span></b>
          <div class="hg-loc-acts">
            <button class="hg-btn sm ${isWp ? 'done' : 'equip'}" data-wp="${r.id}">${isWp ? '取消' : '标记'}</button>
            <button class="hg-btn sm buy" data-tp="${r.id}">传送</button>
          </div>
        </div>
      `
    }).join('')

    pane.innerHTML = `
      <div class="hg-map-layout">
        <div class="hg-map-canvas">
          <svg viewBox="0 0 420 420">
            <rect width="420" height="420" fill="#0d1b29"/>
            <path d="${routes}" stroke="#18516d" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
            ${regSvg}
            <g pointer-events="none">${relaySvg}${relicSvg}${subSvg}</g>
            <circle pointer-events="none" cx="${px}" cy="${py}" r="5.5" fill="#ffbb59" stroke="#080b10" stroke-width="2"/>
          </svg>
          <div class="hg-map-key"><span>点击地名设置标记</span><span style="color:#ff6081">◆ 中继塔</span><span style="color:#ffd24a">◆ 遗迹</span><span style="color:#ffe4a5">◉ 首领</span></div>
        </div>
        <div class="hg-map-side">
          ${locList}
          <div class="hg-world-ctrl">
            <b>威胁等级 LV.${state.threatLevel}</b>
            <div class="hg-loc-acts">
              <button class="hg-btn sm equip" id="hg-th-dn" ${state.threatLevel <= 1 ? 'disabled' : ''}>-</button>
              <button class="hg-btn sm buy" id="hg-th-up" ${state.threatLevel >= Math.min(5, 1 + state.bossKills) ? 'disabled' : ''}>+</button>
              <button class="hg-reset" id="hg-reset">清空进度</button>
            </div>
          </div>
        </div>
      </div>
    `
    pane.querySelectorAll('[data-tp]').forEach(btn => {
      btn.onclick = () => { const r = REGIONS.find(v => v.id === btn.dataset.tp); if (!r) return; sfx?.uiClick(true); close(); onFastTravel(r) }
    })
    pane.querySelectorAll('[data-wp]').forEach(btn => {
      btn.onclick = () => {
        const r = REGIONS.find(v => v.id === btn.dataset.wp); if (!r) return
        sfx?.uiClick(false)
        state.waypoint = state.waypoint?.id === r.id ? null : { id: r.id, name: r.zh, x: r.x, y: r.y, z: r.z }
        saveProgress(state); onSetWaypoint(state.waypoint); render()
      }
    })
    pane.querySelector('#hg-th-dn').onclick = () => { if (state.threatLevel > 1) { state.threatLevel--; saveProgress(state); onApply(); render() } }
    pane.querySelector('#hg-th-up').onclick = () => { if (state.threatLevel < Math.min(5, 1 + state.bossKills)) { state.threatLevel++; saveProgress(state); onApply(); render() } }
    pane.querySelector('#hg-reset').onclick = () => { if (confirm('确定清空所有进度？')) { Object.assign(state, resetProgress()); onReset(); render() } }
  }

  // =========================================================================
  // TAB 6: ULTRA-CLEAN CONFIG MENU (Segmented Bars + Sliders + Toggle Switches!)
  // =========================================================================
  function renderSettings() {
    const pane = root.querySelector('#pane-settings')
    const curPreset = pipeline.getPreset()
    const curW = state.weatherMode || 'auto'
    const curDiff = state.difficulty || 'standard'
    const st = state.settings || { volMaster: 0.94, volSfx: 1.0, volBgm: 1.0, volRadio: 1.0, mouseSens: 1.0, aimAssist: true }

    const diffSeg = Object.values(DIFFICULTIES).map(d =>
      `<button class="${curDiff === d.id ? 'on' : ''}" data-hdiff="${d.id}">${d.zh}${d.rewardMul > 1 ? ` +${Math.round((d.rewardMul - 1) * 100)}%` : ''}</button>`
    ).join('')
    const weatherOpts = [{ id: 'auto', zh: '自动循环' }, ...Object.values(WEATHER_MOODS)]
    const weatherSeg = weatherOpts.map(w =>
      `<button class="${curW === w.id ? 'on cyan' : ''}" data-weather="${w.id}">${w.zh}</button>`
    ).join('')
    const gfxSeg = Object.values(GFX_PRESETS).map(p =>
      `<button class="${curPreset === p.id ? 'on cyan' : ''}" data-gfx="${p.id}">${p.zh}</button>`
    ).join('')

    pane.innerHTML = `
      <div class="hg-sec-title"><span>难度 · DIFFICULTY</span><b>${DIFFICULTIES[curDiff]?.zh || '标准'}</b></div>
      <div class="hg-seg">${diffSeg}</div>
      <div class="hg-sec-title"><span>天气 · WEATHER</span><b>飞行时 [T] 切换天气 · [K] 拍照</b></div>
      <div class="hg-seg">${weatherSeg}</div>
      <div class="hg-sec-title"><span>画质 · GRAPHICS</span><b>飞行时 [O] 切换画质 · [P] 查看帧率</b></div>
      <div class="hg-seg">${gfxSeg}</div>
      <div class="hg-sec-title"><span>音频与灵敏度 · AUDIO &amp; AIM</span><b>实时生效</b></div>
      <div class="hg-sliders">
        <div class="hg-sbox"><label><span>总音量</span><b id="v-master">${Math.round(st.volMaster * 100)}%</b></label><input type="range" id="sl-master" min="0" max="100" value="${Math.round(st.volMaster * 100)}"></div>
        <div class="hg-sbox"><label><span>音效 SFX</span><b id="v-sfx">${Math.round(st.volSfx * 100)}%</b></label><input type="range" id="sl-sfx" min="0" max="140" value="${Math.round(st.volSfx * 100)}"></div>
        <div class="hg-sbox"><label><span>音乐 BGM</span><b id="v-bgm">${Math.round(st.volBgm * 100)}%</b></label><input type="range" id="sl-bgm" min="0" max="140" value="${Math.round(st.volBgm * 100)}"></div>
        <div class="hg-sbox"><label><span>语音 RADIO</span><b id="v-radio">${Math.round(st.volRadio * 100)}%</b></label><input type="range" id="sl-radio" min="0" max="140" value="${Math.round(st.volRadio * 100)}"></div>
        <div class="hg-sbox"><label><span>灵敏度</span><b id="v-sens">${Math.round(st.mouseSens * 100)}%</b></label><input type="range" id="sl-sens" min="40" max="200" value="${Math.round(st.mouseSens * 100)}"></div>
      </div>
      <div class="hg-sec-title"><span>战斗辅助 · PREFERENCES</span></div>
      <div class="hg-toggle-row">
        <div class="hg-tog ${state.showDamageNums !== false ? 'on' : ''}" id="hg-toggle-dmg"><span>伤害数字</span><i></i></div>
        <div class="hg-tog ${state.wingmanEnabled !== false ? 'on' : ''}" id="hg-toggle-wing"><span>僚机伴飞</span><i></i></div>
        <div class="hg-tog ${st.aimAssist !== false ? 'on' : ''}" id="hg-toggle-aim"><span>辅助瞄准</span><i></i></div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="hg-btn sm equip" id="hg-export-save">导出存档</button>
        <button class="hg-btn sm equip" id="hg-import-save">导入存档</button>
      </div>
    `

    const bindSlider = (id, lblId, key) => {
      const el = pane.querySelector('#' + id); if (!el) return
      el.oninput = () => {
        if (!state.settings) state.settings = { ...st }
        state.settings[key] = Number(el.value) / 100
        pane.querySelector('#' + lblId).textContent = el.value + '%'
        saveProgress(state); onSettingsChange?.(state.settings)
      }
    }
    bindSlider('sl-master', 'v-master', 'volMaster')
    bindSlider('sl-sfx', 'v-sfx', 'volSfx')
    bindSlider('sl-bgm', 'v-bgm', 'volBgm')
    bindSlider('sl-radio', 'v-radio', 'volRadio')
    bindSlider('sl-sens', 'v-sens', 'mouseSens')

    pane.querySelectorAll('[data-hdiff]').forEach(btn => {
      btn.onclick = () => { sfx?.uiClick(true); state.difficulty = btn.dataset.hdiff; saveProgress(state); onApply(); render() }
    })
    pane.querySelectorAll('[data-weather]').forEach(btn => {
      btn.onclick = () => { sfx?.uiClick(false); state.weatherMode = btn.dataset.weather; saveProgress(state); onSetWeather(state.weatherMode); render() }
    })
    pane.querySelectorAll('[data-gfx]').forEach(btn => {
      btn.onclick = () => { sfx?.uiClick(true); onSetQuality(btn.dataset.gfx); render() }
    })
    pane.querySelector('#hg-toggle-dmg').onclick = () => { sfx?.uiClick(false); state.showDamageNums = state.showDamageNums === false; saveProgress(state); render() }
    pane.querySelector('#hg-toggle-wing').onclick = () => { sfx?.uiClick(false); state.wingmanEnabled = state.wingmanEnabled === false; saveProgress(state); onApply(); render() }
    pane.querySelector('#hg-toggle-aim').onclick = () => {
      sfx?.uiClick(false)
      if (!state.settings) state.settings = { ...st }
      state.settings.aimAssist = state.settings.aimAssist === false
      saveProgress(state); onSettingsChange?.(state.settings); render()
    }
    pane.querySelector('#hg-export-save').onclick = () => {
      sfx?.uiClick(true); const txt = JSON.stringify(state)
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).catch(() => {})
      window.prompt('已复制存档 JSON：', txt)
    }
    pane.querySelector('#hg-import-save').onclick = () => {
      sfx?.uiClick(true); const raw = window.prompt('粘贴存档 JSON：', ''); if (!raw) return
      try { const p = JSON.parse(raw); if (typeof p !== 'object' || !p) throw 0; onImportSave?.(p); render() }
      catch { window.alert('存档格式无效') }
    }
  }

  function render() {
    const rk = getPilotRank(state.xp || 0)
    root.querySelector('#hg-rank').textContent = `LV.${rk.rank} ${rk.zh}`
    root.querySelector('#hg-alloy').textContent = state.alloy
    root.querySelector('#hg-cores').textContent = state.cores
    root.querySelector('#hg-threat').textContent = 'LV.' + state.threatLevel
    const fr = CHASSIS_FRAMES[state.chassis] || CHASSIS_FRAMES.valkyrie
    const lv = LIVERIES.find(l => l.id === state.livery) || LIVERIES[0]
    const wp = WEAPONS[state.primary] || WEAPONS.pulse
    const stName = root.querySelector('#hg-stage-name'), stSub = root.querySelector('#hg-stage-sub')
    if (stName) stName.textContent = `${fr.zh.split('·')[0].trim()} · ${lv.name}`
    if (stSub) stSub.textContent = `${wp.zh} · 拖动空白处旋转`
    if (activeTab === 'upgrades') renderUpgrades()
    else if (activeTab === 'loadout') renderLoadout()
    else if (activeTab === 'missions') renderMissions()
    else if (activeTab === 'operations') renderOperations()
    else if (activeTab === 'trials') renderTrials()
    else if (activeTab === 'map') renderMap()
    else renderSettings()
  }

  function open(pos, eventObj, tab, bountyId = null, isArena = false, trial = null) {
    playerPos = pos; activeEvent = eventObj; activeBountyId = bountyId; arenaRunning = isArena; trialId = trial
    selChassis = state.chassis || 'valkyrie'
    selWeapon = state.primary || 'pulse'
    if (tab) {
      activeTab = tab
      tabs.forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab))
      root.querySelectorAll('.hg-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + activeTab))
    }
    root.hidden = false
    const bodyEl = root.querySelector('.hg-body'); if (bodyEl) bodyEl.scrollTop = 0
    render()
  }

  function close() { if (root.hidden) return; dismissGuide(); root.hidden = true; onClose() }

  return { open, close, get guide(){return guide}, isOpen: () => !root.hidden }
}
