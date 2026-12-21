// Continuous 8-Sector Sculpted Watershed Heightfield Terrain (4x4 Frustum-Culled Tiles).
// Features: South Bay, Central Canyon, East Shipyard Cove, West Crystal Quarry Caldera,
// Windspire Twin Alpine Peaks, SE Crimson Arch Bay, SW Twin-Falls Highland Lake Basin,
// and North Grand Dam Gorge + Elevated Alpine Reservoir.
import * as T from 'three'

const { sin, cos, abs, min, max, exp, pow, hypot, floor, PI } = Math

function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function noise2(x, z) {
  const ix = floor(x), iz = floor(z)
  const fx = x - ix, fz = z - iz
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz), b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function fbm(x, z, oct = 4) {
  let v = 0, amp = 0.5, freq = 1
  for (let i = 0; i < oct; i++) {
    v += amp * noise2(x * freq, z * freq)
    freq *= 2.07
    amp *= 0.48
  }
  return v
}

function ridged(x, z) {
  let v = 0, amp = 0.55, freq = 1
  for (let i = 0; i < 4; i++) {
    const n = 1 - abs(noise2(x * freq, z * freq) * 2 - 1)
    v += amp * n * n
    freq *= 2.12
    amp *= 0.46
  }
  return v
}

function smoothstep(e0, e1, x) {
  const t = max(0, min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const l2 = dx * dx + dz * dz
  const t = l2 > 0 ? max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0
  return hypot(px - (ax + dx * t), pz - (az + dz * t))
}

function terrace(h, step = 18, sharpness = 0.62) {
  if (h <= 2) return h
  const q = h / step
  const base = floor(q)
  const f = q - base
  const s = smoothstep(0.5 - sharpness * 0.5, 0.5 + sharpness * 0.5, f)
  return (base + f * 0.28 + s * 0.72) * step
}

export function terrainHeight(x, z) {
  // Domain warp for organic geological folds
  const wx = x + (fbm(x * 0.0042 + 11.3, z * 0.0042 + 4.7, 3) - 0.5) * 78
  const wz = z + (fbm(x * 0.0042 - 6.1, z * 0.0042 + 19.2, 3) - 0.5) * 78

  // 1. Continental landform: rolling highlands + sharp alpine ridges
  const macro = fbm(wx * 0.0032, wz * 0.0032, 4)
  const ridge = ridged(wx * 0.0042 + 3.1, wz * 0.0042 - 2.4)
  const detail = (fbm(x * 0.017, z * 0.017, 3) - 0.5) * 7.5

  const northSlope = smoothstep(380, -1380, z) * 56
  // Asymmetric continental tectonic tilt: West rises into jagged volcanic cordillera, East drops into open archipelago sea!
  const westCordillera = smoothstep(-160, -980, x) * (54 + ridge * 36)
  const eastCoastalDrop = smoothstep(280, 760, x) * 32
  let h = 16 + macro * 42 + ridge * 38 + northSlope + westCordillera - eastCoastalDrop + detail

  // 2. Asymmetric Outer Horizon Rim (warped organic lobes, wide open Eastern Archipelago Sea!)
  const rx = (x - 45) / 1060, rz = (z + 320) / 1160
  const ang = Math.atan2(rz, rx)
  const lobeWarp = 1 + 0.16 * sin(ang * 3 + 0.7) + 0.11 * cos(ang * 2 - 0.55)
  const radial = hypot(rx, rz) * lobeWarp
  // Keep East / Southeast ocean horizon open instead of a symmetric closed bowl
  const openSeaWindow = smoothstep(0.25, 0.72, cos(ang + 0.25)) * smoothstep(320, 620, x)
  const rimRise = smoothstep(0.84, 1.28, radial) * (128 + ridge * 92) * (1 - openSeaWindow * 0.88)
  h += rimRise

  // 3. Subtle geological sandstone terracing on mid-elevation cliffs
  const tBlend = smoothstep(14, 34, h) * (1 - smoothstep(110, 168, h))
  h = h * (1 - tBlend * 0.52) + terrace(h, 22, 0.48) * (tBlend * 0.52)

  // 4. HYDROLOGY CARVING — Interconnected fjords, coves, archipelago & gorges
  // 4a. Original Central Canyon footprint (x in [-34,34], z in [-445, 22])
  const dCanyon = distToSeg(x, z, 0, 28, 0, -458)
  const canyonCarve = 1 - smoothstep(25, 62, dCanyon)

  // 4b. Asymmetric South Coastal Bay (skewed open toward Southeast Archipelago Sea!)
  const bayCenter = smoothstep(60, 420, z) * 115
  const bayWidth = 112 + smoothstep(20, 380, z) * 120 + sin(z * 0.019) * 24
  const southMask = smoothstep(-4, 60, z) * (1 - smoothstep(520, 780, z))
  const bayCarve = southMask * (1 - smoothstep(bayWidth * 0.58, bayWidth * 1.12, abs(x - bayCenter)))

  // 4g. SECTOR 08 — Far-East Shattered Archipelago Sea (wide open ocean stretching to x=1180!)
  const dEastStrait = distToSeg(x, z, 360, -145, 720, -260)
  const dEastSea = hypot((x - 780) * 0.72, (z + 160) * 0.58)
  const eastSeaCarve = max(1 - smoothstep(58, 128, dEastStrait), 1 - smoothstep(220, 410, dEastSea))

  // 4h. SECTOR 09 — Far-West Diagonal Obsidian Rift Canyon (-340,-210 -> -880,-690)
  const dWestRift = distToSeg(x, z, -340, -210, -880, -690)
  const westRiftCarve = (1 - smoothstep(36, 94, dWestRift)) * 0.85

  // 4i. SECTOR 10 — North-Northeast Orbital Crash Trench (diagonal fjord beyond Grand Dam!)
  const dNorthTrench = distToSeg(x, z, 20, -760, 460, -1320)
  const northTrenchCarve = (1 - smoothstep(52, 126, dNorthTrench)) * 0.92

  // 4c. SE Crimson Arch Reef Bay (NEW! Connects smoothly from South Bay into SE Archipelago)
  const dReefChannel = distToSeg(x, z, 115, 130, 275, 148)
  const reefChanCarve = 1 - smoothstep(34, 78, dReefChannel)
  const dReefBay = hypot((x - 275) * 0.80, (z - 150) * 0.92)
  const reefBayCarve = 1 - smoothstep(82, 148, dReefBay)

  // 4d. East Fjord Branch (organic winding S-curve -> Sunken Shipyard Cove at 290, -145)
  const dEastRiver1 = distToSeg(x, z, 18, -96, 108, -76)
  const dEastRiver2 = distToSeg(x, z, 108, -76, 186, -138)
  const dEastRiver3 = distToSeg(x, z, 186, -138, 290, -145)
  const eastGorgeCarve = 1 - smoothstep(25, 60, min(dEastRiver1, dEastRiver2, dEastRiver3))
  const dShipyardCove = hypot((x - 290) * 0.88, (z + 145) * 1.02)
  const shipyardCarve = 1 - smoothstep(72, 118, dShipyardCove)

  // 4e. West Tributary Gorge (organic winding S-curve -> Crystal Quarry Caldera at -295, -165)
  const dWestRiver1 = distToSeg(x, z, -18, -116, -112, -158)
  const dWestRiver2 = distToSeg(x, z, -112, -158, -196, -118)
  const dWestRiver3 = distToSeg(x, z, -196, -118, -295, -165)
  const westGorgeCarve = 1 - smoothstep(24, 58, min(dWestRiver1, dWestRiver2, dWestRiver3))
  const dQuarry = hypot((x + 295) * 0.92, (z + 165) * 0.92)
  const quarryBasin = 1 - smoothstep(66, 128, dQuarry)

  // 4f. North Grand Dam Approach Gorge (wide enough so ALL 7 dam segments & watchtowers sit cleanly!)
  const dNorthApproach = distToSeg(x, z, 0, -445, 0, -640)
  const northGorgeCarve = 1 - smoothstep(58, 124, dNorthApproach)
  // Extra wide carving right at the Grand Dam face (x in [-114, 114], z in [-670, -610])
  const damFaceMask = (1 - smoothstep(82, 128, abs(x))) * (1 - smoothstep(22, 54, abs(z + 642)))

  // The southern inlet of the wind farm rejoins the open sea north of the
  // outpost. Carve through the bay rim too, so the approach is clear at sea level.
  let inlet = 0
  if (x > 530 && x < 880 && z > 80 && z < 580) {
    const bank = distToSeg(wx, wz, 719, 240, 695, 415)
    inlet = 1 - smoothstep(70, 114, bank)
  }

  // Combine low-altitude water carvings
  const waterCarve = max(
    canyonCarve, bayCarve, reefChanCarve, reefBayCarve,
    eastGorgeCarve, shipyardCarve, westGorgeCarve, northGorgeCarve, damFaceMask,
    eastSeaCarve, inlet
  )
  h = h * (1 - waterCarve) + (-9.5) * waterCarve
  // Diagonal Western Rift floor (high-altitude canyon floor at y=22m, dry volcanic gorge!)
  if (westRiftCarve > 0.01) h = h * (1 - westRiftCarve) + 22.0 * westRiftCarve
  // Northern Orbital Crash Trench (elevated glacial fjord at y=16m connecting Reservoir!)
  if (northTrenchCarve > 0.01) h = h * (1 - northTrenchCarve) + 15.5 * northTrenchCarve

  // 5. SCULPTED SPECIAL LANDFORMS & ELEVATED BASINS
  // 5a. East Shipyard Back Cliff Wall (anchors East Waterfall cleanly at x~398, z~-145!)
  const shipCliff = exp(-((x - 425) * (x - 425) / (46 * 46) + (z + 145) * (z + 145) / (78 * 78))) * 56
  h += shipCliff * (1 - shipyardCarve * 0.5)

  // 5b. Terraced Crystal Quarry Amphitheater + high western rim for grounded waterfall
  const quarryRim = exp(-pow((dQuarry - 122) / 36, 2)) * 44
  h += quarryRim * (1 - westGorgeCarve * 0.85)
  if (quarryBasin > 0.01) {
    const benchH = dQuarry < 56 ? -7.2 : dQuarry < 82 ? 12.5 : dQuarry < 106 ? 26.5 : 44
    h = h * (1 - quarryBasin * 0.84) + benchH * (quarryBasin * 0.84)
  }

  // 5c. SW Twin-Falls Highland Lake Basin (NEW! Elevated alpine lake at y=38.5m feeding twin falls into South Bay!)
  const dHighland = hypot((x + 252) * 0.90, (z - 135) * 0.96)
  const highlandPlateau = 1 - smoothstep(74, 126, dHighland)
  if (highlandPlateau > 0.01) {
    const lakeBed = dHighland < 50 ? 32.5 : 44.0
    h = h * (1 - highlandPlateau * 0.90) + lakeBed * (highlandPlateau * 0.90)
  }
  // Steep clean spillway drop-off on eastern edge of Twin-Falls plateau directly into South Bay!
  const dBayDrop = hypot((x + 138) * 1.15, (z - 135) * 0.72)
  const bayDropCarve = 1 - smoothstep(24, 52, dBayDrop)
  h = h * (1 - bayDropCarve) + (-8.5) * bayDropCarve

  // 5d. Windspire Twin Alpine Peaks (NEW! Grounded twin peaks at (±148, -372) holding up the 104m Sky-Bridge!)
  const peakL = exp(-((x + 152) * (x + 152) + (z + 372) * (z + 372)) / (64 * 64))
  const peakR = exp(-((x - 152) * (x - 152) + (z + 372) * (z + 372)) / (64 * 64))
  const peakMask = max(peakL, peakR)
  if (peakMask > 0.01) {
    const targetPeak = 104
    h = h * (1 - peakMask * 0.86) + targetPeak * (peakMask * 0.86)
  }

  // 5e. Elevated Northern Alpine Reservoir behind the Grand Dam (water at y=26m, lake bed at y=16m)
  const dReservoir = hypot(x * 0.58, (z + 762) * 1.12)
  const reservoirMask = 1 - smoothstep(76, 132, dReservoir)
  if (reservoirMask > 0.01) {
    h = h * (1 - reservoirMask) + 15.5 * reservoirMask
  }

  // 5f. Twin Fortress Mountain Shoulders flanking the Grand Dam outside |x| > 125 (anchors dam ends cleanly!)
  const damFlankL = exp(-((x + 168) * (x + 168) + (z + 648) * (z + 648)) / (86 * 86)) * 84
  const damFlankR = exp(-((x - 168) * (x - 168) + (z + 648) * (z + 648)) / (86 * 86)) * 84
  h += (damFlankL + damFlankR) * (1 - damFaceMask * 0.88)

  // 5g. Coastal Headland Promontories framing South Bay & SE Reef Fort
  const capeW = exp(-((x + 215) * (x + 215) + (z - 225) * (z - 225)) / (72 * 72)) * 32
  const capeE = exp(-((x - 375) * (x - 375) + (z - 195) * (z - 195)) / (68 * 68)) * 46
  h += (capeW + capeE) * (1 - bayCarve) * (1 - reefBayCarve * 0.8)

  // 5g2. Break Central Skyline Symmetry (asymmetric NW Jagged Massif + NE Tiered Bluff)
  const nwMassif = exp(-((x + 310) * (x + 310) + (z + 495) * (z + 495)) / (115 * 115)) * 96
  const neBluff = exp(-((x - 265) * (x - 265) + (z + 440) * (z + 440)) / (95 * 95)) * 42
  h += nwMassif + neBluff

  // 5g3. SECTOR 08 — Far-East Volcanic Sea-Stack Islands jutting from Open Archipelago Sea!
  const stacks = [
    [635, -185, 58, 62], [795, -345, 72, 78], [890, -75, 52, 54],
    [605, -490, 68, 74], [809, 265, 46, 52], [995, -245, 86, 88],
  ]
  for (const [sx, sz, sr, sh] of stacks) {
    const d2 = (x - sx) * (x - sx) + (z - sz) * (z - sz)
    if (d2 < sr * sr * 4) h += exp(-d2 / (sr * sr)) * sh
  }

  // Two headlands support the wind farm's service crossing. The clear
  // channel between them opens back out into the northern tidal flats.
  if (x > 460 && x < 1020 && z > 10 && z < 350) {
    const west = hypot((wx - 607) * 0.96, (wz - 184) * 0.76)
    const east = hypot((wx - 874) * 0.88, (wz - 174) * 0.94)
    h += (1 - smoothstep(29, 94, west)) * (60 + ridge * 24)
    h += (1 - smoothstep(24, 86, east)) * (49 + ridge * 22)
  }

  // 5g4. SECTOR 09 — Far-West Stepped Obsidian Mesas flanking Diagonal Rift Canyon!
  const mesas = [
    [-640, -345, 92, 98], [-790, -560, 108, 122], [-520, -645, 96, 108], [-865, -220, 88, 92],
  ]
  for (const [mx, mz, mr, mh] of mesas) {
    const mMask = 1 - smoothstep(mr * 0.62, mr * 1.18, hypot(x - mx, z - mz))
    if (mMask > 0.01) h = h * (1 - mMask * 0.82) + mh * (mMask * 0.82)
  }

  // 5g5. SECTOR 10 — Far-Northwest Glacial Spire Massif (balances NE Orbital Crash Trench asymmetrically!)
  const nwGlacier = exp(-((x + 430) * (x + 430) + (z + 1090) * (z + 1090)) / (185 * 185)) * 118
  h += nwGlacier

  // 5h. Keep central canyon river strictly submerged so canyon.js owns x in [-26, 26], z in [-438, 16]
  if (abs(x) < 28 && z < 18 && z > -442) {
    h = min(h, -8.5)
  }

  return h
}

export function terrainNormal(x, z, out = new T.Vector3()) {
  const e = 2.0
  const hL = terrainHeight(x - e, z), hR = terrainHeight(x + e, z)
  const hD = terrainHeight(x, z - e), hU = terrainHeight(x, z + e)
  return out.set(hL - hR, 2 * e, hD - hU).normalize()
}

// Compute minimum terrain height across a footprint radius so foundations NEVER float on slopes
export function footprintMinY(x, z, r = 8) {
  return min(
    terrainHeight(x, z),
    terrainHeight(x - r, z - r),
    terrainHeight(x + r, z - r),
    terrainHeight(x - r, z + r),
    terrainHeight(x + r, z + r)
  )
}

export function buildTerrain(scene, rockMat) {
  const minX = -1160, maxX = 1280
  const minZ = -1580, maxZ = 960
  const tilesX = 6, tilesZ = 6
  const segPerTileX = 52, segPerTileZ = 52 // 312 x 312 total across 36 frustum-culled tiles (7.8m/v matching core!)
  const tileW = (maxX - minX) / tilesX
  const tileD = (maxZ - minZ) / tilesZ

  const meshes = []
  const sites = []
  let seed = 48271
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const nTmp = new T.Vector3()

  for (let tz = 0; tz < tilesZ; tz++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = minX + tx * tileW
      const z0 = minZ + tz * tileD
      const geo = new T.PlaneGeometry(tileW, tileD, segPerTileX, segPerTileZ)
      geo.rotateX(-PI / 2)
      geo.translate(x0 + tileW * 0.5, 0, z0 + tileD * 0.5)

      const pos = geo.attributes.position
      const count = pos.count
      const norms = new Float32Array(count * 3)
      const cols = new Float32Array(count * 3)

      for (let i = 0; i < count; i++) {
        const x = pos.getX(i), z = pos.getZ(i)
        const y = terrainHeight(x, z)
        pos.setY(i, y)

        // Exact analytic normal ensures ZERO lighting seams across tile boundaries!
        terrainNormal(x, z, nTmp)
        norms[i * 3] = nTmp.x
        norms[i * 3 + 1] = nTmp.y
        norms[i * 3 + 2] = nTmp.z

        const strata = 0.90 + 0.10 * sin(y * 0.24 + x * 0.012)
        const alpine = smoothstep(96, 158, y)
        const k = strata * (0.86 + 0.14 * nTmp.y)
        // Base warm sandstone palette
        let cr = 1.00 + alpine * 0.12
        let cg = 0.94 + alpine * 0.14
        let cb = 0.86 + alpine * 0.18
        // Stylized Regional Biome Color Blending (distinct visual identity per sector!)
        // 1. SE Crimson Arch Reef: Terracotta Danxia red-rock cliffs
        const wReef = 1 - smoothstep(140, 320, hypot(x - 295, z - 160))
        if (wReef > 0.01) { cr += wReef * 0.18; cg -= wReef * 0.16; cb -= wReef * 0.22 }
        // 2. SW Twin-Falls Highland: Emerald mossy alpine stone
        const wHigh = 1 - smoothstep(130, 290, hypot(x + 255, z - 135))
        if (wHigh > 0.01) { cr -= wHigh * 0.14; cg += wHigh * 0.10; cb -= wHigh * 0.04 }
        // 3. West Crystal Quarry: Amethyst-indigo mineral rock veins
        const wQuarry = 1 - smoothstep(115, 250, hypot(x + 295, z + 165))
        if (wQuarry > 0.01) { cr -= wQuarry * 0.04; cg -= wQuarry * 0.14; cb += wQuarry * 0.18 }
        // 4. SECTOR 08 Far-East Archipelago: Warm coral-sand shoreline + tropical turquoise-slate sea stacks
        const wArch = smoothstep(390, 620, x) * (1 - smoothstep(-620, -920, z))
        if (wArch > 0.01) {
          const shoreSand = 1 - smoothstep(4, 24, y)
          cr = cr * (1 - wArch) + (shoreSand ? 1.12 : 0.84) * wArch
          cg = cg * (1 - wArch) + (shoreSand ? 1.04 : 0.92) * wArch
          cb = cb * (1 - wArch) + (shoreSand ? 0.86 : 0.94) * wArch
        }
        // 5. SECTOR 09 Far-West Obsidian Badlands: Charcoal volcanic basalt + glowing amber-ochre fault bands
        const wBad = smoothstep(-390, -610, x) * smoothstep(60, -240, z)
        if (wBad > 0.01) {
          const faultBand = smoothstep(0.62, 0.92, sin(y * 0.32 + x * 0.018))
          cr = cr * (1 - wBad) + (0.48 + faultBand * 0.44) * wBad
          cg = cg * (1 - wBad) + (0.42 + faultBand * 0.16) * wBad
          cb = cb * (1 - wBad) + (0.48 - faultBand * 0.10) * wBad
        }
        // 6. SECTOR 10 Far-North Orbital Trench & NW Glacier: Frost-blue snow-dusted alpine rock!
        const wTrench = smoothstep(-740, -1040, z)
        if (wTrench > 0.01) {
          const snowCap = smoothstep(0.55, 0.86, nTmp.y)
          cr = cr * (1 - wTrench) + (0.76 + snowCap * 0.28) * wTrench
          cg = cg * (1 - wTrench) + (0.88 + snowCap * 0.18) * wTrench
          cb = cb * (1 - wTrench) + (1.06 + snowCap * 0.08) * wTrench
        }
        cols[i * 3] = min(1, max(0.18, k * cr))
        cols[i * 3 + 1] = min(1, max(0.18, k * cg))
        cols[i * 3 + 2] = min(1, max(0.20, k * cb))

        // Seed comic trees, bushes & grass across the FULL 2.44km x 2.54km world (consistent quality everywhere!)
        if (y > 2.8 && y < 142 && nTmp.y > 0.66) {
          if (abs(x) < 42 && z < 26 && z > -445) continue // Canyon inner footprint
          if (hypot(x - 290, z + 145) < 82) continue      // Shipyard cove
          if (hypot(x + 265, z - 135) < 58) continue      // Twin-Falls highland lake water
          if (abs(x) < 118 && abs(z + 648) < 58) continue // Grand Dam fortress footprint
          if (abs(x) < 168 && abs(z + 372) < 26) continue // Windspire bridge abutments
          if (abs(x) > 1080 || z < -1480 || z > 840) continue

          const r = rnd()
          const forestNoise = fbm(x * 0.012 + 5.2, z * 0.012 - 3.1, 3)
          // Scale density slightly in outer regions so trees stay lush without hitting GPU instance budgets
          const isOuter = abs(x) > 520 || z < -820 || z > 360
          const treeP = (isOuter ? 0.026 : 0.036) * (0.55 + forestNoise)
          const bushP = isOuter ? 0.048 : 0.064
          const grassP = isOuter ? 0.068 : 0.088
          if (r < treeP) {
            const sx = x + (rnd() - 0.5) * 3.8
            const sz = z + (rnd() - 0.5) * 3.8
            const sy = terrainHeight(sx, sz)
            if (sy > 2.5 && terrainNormal(sx, sz, nTmp).y > 0.65) {
              const kind = rnd() < 0.56 ? 0 : rnd() < 0.55 ? 1 : 2
              const ht = 5.0 + rnd() * 8.4
              sites.push([sx, sy - 0.12 * ht, sz, ht, kind])
            }
          } else if (r < bushP) {
            const sx = x + (rnd() - 0.5) * 3.8
            const sz = z + (rnd() - 0.5) * 3.8
            const sy = terrainHeight(sx, sz)
            if (sy > 2.2 && terrainNormal(sx, sz, nTmp).y > 0.62) {
              const ht = 1.6 + rnd() * 2.3
              sites.push([sx, sy - 0.10 * ht, sz, ht, 3 + floor(rnd() * 2)])
            }
          } else if (r < grassP && abs(x) < 960 && z > -1360 && z < 720) {
            // 3D grass tufts across both core & frontier exploration zones!
            const sx = x + (rnd() - 0.5) * 3.5
            const sz = z + (rnd() - 0.5) * 3.5
            const sy = terrainHeight(sx, sz)
            if (sy > 2.2 && terrainNormal(sx, sz, nTmp).y > 0.72) {
              const kind = rnd() < 0.58 ? 5 : 6
              const ht = kind === 5 ? 0.45 + rnd() * 0.85 : 0.28 + rnd() * 0.28
              sites.push([sx, sy - 0.08 * ht, sz, ht, kind])
            }
          }
        }
      }

      geo.setAttribute('normal', new T.BufferAttribute(norms, 3))
      geo.setAttribute('color', new T.BufferAttribute(cols, 3))
      geo.computeBoundingBox()
      geo.computeBoundingSphere()
      const tileMesh = new T.Mesh(geo, rockMat)
      scene.add(tileMesh)
      meshes.push(tileMesh)
    }
  }

  return { meshes, sites }
}
