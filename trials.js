// Metres in the same local plane used to draw each gate.
export const GATE_RADIUS = 9.5
export const PRECISION_RADIUS = 4.5
export const precisionGoal = course => Math.ceil(course.rings.length * 0.75)

export const WIND_COURSE = {
  id: 'trial_windfarm', name: '海上风电场绕桩赛', en: 'TIDAL SLALOM', region: 'windfarm',
  parTime: 10, rewardAlloy: 210, rewardCores: 2,
  rings: [
    [700, 20, 335], [700, 20, 285], [720, 24, 235], [748, 31, 185],
    [740, 26, 135], [712, 19, 85], [700, 16, 35], [720, 21, -15],
  ],
}

// A crossing in either direction lets the pilot recover a missed gate.
// Interpolate the sub-frame crossing so a fast approach scores like a slow one.
export function crossGate(from, to, { pos, normal }) {
  const x = from.x - pos.x, y = from.y - pos.y, z = from.z - pos.z
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z
  const start = x * normal.x + y * normal.y + z * normal.z
  const travel = dx * normal.x + dy * normal.y + dz * normal.z
  if (Math.abs(travel) < 1e-7 || start === 0) return null
  const at = -start / travel
  if (at < 0 || at > 1) return null
  const offset = Math.hypot(x + dx * at, y + dy * at, z + dz * at)
  if (offset > GATE_RADIUS) return null
  return { at, precise: offset <= PRECISION_RADIUS }
}

export function advanceTrial(trial, from, to, dt) {
  if (dt <= 0 || trial.nextIdx >= trial.rings.length) return null
  const crossing = crossGate(from, to, trial.rings[trial.nextIdx])
  if (trial.nextIdx !== 0) trial.elapsed += dt
  if (!crossing) return null
  if (trial.nextIdx === 0) trial.elapsed = dt * (1 - crossing.at)
  if (crossing.precise) trial.precise++
  trial.nextIdx++
  if (trial.nextIdx === trial.rings.length) trial.elapsed -= dt * (1 - crossing.at)
  return crossing
}

// Best time and precision are independent. A later gold tops up the first
// finish reward, so the order of medals cannot multiply core payouts.
export function recordTrial(state, { course, elapsed, precise }) {
  const { id, parTime, rewardCores, rewardAlloy } = course
  const times = state.trialBests ??= {}
  const aim = state.trialPrecision ??= {}
  const best = times[id] || Infinity
  const time = Number(elapsed.toFixed(2))
  const gold = time <= parTime
  const first = best === Infinity
  const firstGold = gold && best > parTime
  const goal = precisionGoal(course)
  const precisionAward = precise >= goal && (aim[id] || 0) < goal
  const cores = (firstGold ? rewardCores - (first ? 0 : 1) : first ? 1 : 0) + Number(precisionAward)
  const base = gold ? rewardAlloy : rewardAlloy * 0.5
  const alloy = Math.round(first ? base : firstGold ? base * 0.5 : base * 0.2)
  const xp = first ? (gold ? 180 : 90) : firstGold ? 90 : gold ? 36 : 18
  times[id] = Math.min(best, time)
  aim[id] = Math.max(aim[id] || 0, precise)
  return { time, gold, newBest: time < best, precisionAward, cores, alloy, xp }
}
