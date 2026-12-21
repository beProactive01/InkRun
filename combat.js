import { getRegionTier } from './progression.js'

export const RELOAD_START = .38, RELOAD_END = .68
export const quickReloadReady = progress => progress >= RELOAD_START && progress <= RELOAD_END

const POSTURE_BASE = {
  boss: 145, dreadnought: 125, cruiser: 98, titan: 98, carrier: 98,
  artillery_barge: 66, vanguard: 58, gunship: 52, valkyrie_ace: 46,
  heavy: 38, bomber: 38,
}

export function reactorHp(maxHp) {
  return Math.max(1, Math.round(maxHp * 0.24))
}

// Arena, bounty and Apex encounters supply their own regional tuning.
export function foeLimits(foe, threatLevel, enemyHpMul) {
  const zone = foe.arenaTag || foe.bountyTag || foe.isApex ? 1 : getRegionTier(foe.region).hpMul
  const threat = threatLevel - 1
  return {
    maxHp: Math.round(foe.hpBase * ((1 + threat * 0.35) * enemyHpMul * zone)),
    acsMax: Math.round((POSTURE_BASE[foe.kind] || 0) * (1 + threat * 0.2)),
  }
}

export function syncFoeLimits(foe, threatLevel, enemyHpMul) {
  const { maxHp, acsMax } = foeLimits(foe, threatLevel, enemyHpMul)
  if (maxHp !== foe.maxHp) {
    // Damage is fractional. Rounding here would heal or kill near-zero targets.
    if (foe.hp > 0) foe.hp = (foe.hp / foe.maxHp) * maxHp
    if (foe.weakpoint && !foe.weakBroken) {
      foe.weakHp = (foe.weakHp / reactorHp(foe.maxHp)) * reactorHp(maxHp)
    }
    foe.maxHp = maxHp
  }
  if (acsMax !== foe.acsMax) {
    foe.acs = foe.acsMax ? (foe.acs / foe.acsMax) * acsMax : 0
    foe.acsMax = acsMax
  }
}
