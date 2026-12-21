// Grand Watershed Open-World Architecture ("破空 · 断谷自由域").
// 100% Grounded Engineering: Every bridge, outpost, lighthouse, waterfall, crystal, relay,
// sea-arch, turbine, and dam bastion is mathematically anchored to terrainHeight/bedrock.
// Zero floating rocks, zero floating cubes, zero floating neon planks!
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { WIND_COURSE } from './trials.js'
import { spray } from './scenery.js'
import { buildTerrain, terrainHeight, footprintMinY } from './terrain.js'

const { sin, cos, abs, pow, min, max, PI, hypot, atan2 } = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
function signPow(a, p) { return Math.sign(a) * pow(abs(a), p) }

export const REGIONS = [
  {
    id: 'hub', code: 'HUB 00', zh: '母舰 · 苍穹号', en: 'MOTHERPORT CARRIER',
    x: 0, y: 46, z: 175, r: 120, safe: true, fastTravel: [0, 58, 224],
    radio: '苍穹号舰桥：「欢迎回到母舰。按 [G] 打开机库，升级机架或更换武器。」',
  },
  {
    id: 'canyon', code: 'SECTOR 01', zh: '断谷水坝', en: 'CANYON DAM & RIVER',
    x: 0, y: 20, z: -195, r: 160, fastTravel: [0, 22, -26],
    radio: '苍穹号舰桥：「断谷水坝前有敌机巡逻。先摧毁山脊上的中继塔，再往东去旧船坞，或往西去水晶矿坑。」',
  },
  {
    id: 'shipyard', code: 'SECTOR 02', zh: '旧船坞', en: 'SUNKEN SHIPYARD COVE',
    x: 290, y: 24, z: -145, r: 165, fastTravel: [215, 28, -125],
    radio: '苍穹号舰桥：「旧船坞上空有支援机保护巡洋舰。先击落支援机，再集中火力打巡洋舰。」',
  },
  {
    id: 'quarry', code: 'SECTOR 03', zh: '水晶矿坑', en: 'CRYSTAL QUARRY CALDERA',
    x: -295, y: 26, z: -165, r: 170, fastTravel: [-212, 32, -146],
    radio: '苍穹号舰桥：「水晶矿坑的中继塔就在裂谷里。西北边的石拱下还藏着晶核。」',
  },
  {
    id: 'skyline', code: 'SECTOR 04', zh: '风车山', en: 'WINDSPIRE ALPINE RIDGE',
    x: 0, y: 112, z: -372, r: 185, fastTravel: [112, 118, -340],
    radio: '苍穹号舰桥：「借上升气流飞到风车山的吊桥。留意风车之间的狙击机，看见激光就闪避。」',
  },
  {
    id: 'reef', code: 'SECTOR 05', zh: '红礁湾', en: 'CRIMSON ARCH REEF',
    x: 275, y: 20, z: 150, r: 175, fastTravel: [192, 26, 128],
    radio: '苍穹号舰桥：「红礁湾的石拱下藏着黑匣子。想试试穿拱赛，可以从机库的竞速页出发。」',
  },
  {
    id: 'highland', code: 'SECTOR 06', zh: '双瀑谷', en: 'TWIN-FALLS HIGHLAND',
    x: -252, y: 48, z: 135, r: 165, fastTravel: [-202, 58, 118],
    radio: '苍穹号舰桥：「双瀑谷有重甲机和近战机把守。留出闪避空间，别被逼到山壁上。」',
  },
  {
    id: 'citadel', code: 'SECTOR 07', zh: '北部大坝', en: 'ORBITAL CITADEL DAM',
    x: 0, y: 54, z: -655, r: 175, fastTravel: [0, 62, -525],
    radio: '苍穹号舰桥：「内湾的四座中继塔给北部大坝提供护盾。先摧毁这四座塔，再攻击大坝守卫。」',
  },
  {
    id: 'archipelago', code: 'SECTOR 08', zh: '东海沉船区', en: 'SHATTERED ARCHIPELAGO',
    x: 720, y: 32, z: -260, r: 240, fastTravel: [560, 44, -210],
    radio: '苍穹号舰桥：「前方是东海沉船区。小心战舰残骸上方巡逻的东海巡洋舰。」',
  },
  {
    id: 'badlands', code: 'SECTOR 09', zh: '西部断崖', en: 'OBSIDIAN RIFT BADLANDS',
    x: -690, y: 92, z: -480, r: 240, fastTravel: [-520, 98, -360],
    radio: '苍穹号舰桥：「西部断崖地势陡峭。沿雷达站向上飞，留意高处的断崖攻城舰。」',
  },
  {
    id: 'trench', code: 'SECTOR 10', zh: '北部大裂谷', en: 'ORBITAL RING TRENCH',
    x: 340, y: 74, z: -1160, r: 240, fastTravel: [210, 82, -960],
    radio: '苍穹号舰桥：「越过大坝就是北部大裂谷。裂谷母舰守在断裂的巨环上空，小心它放出的无人机。」',
  },
  {
    id: 'windfarm', code: 'SECTOR 11', zh: '海上风电场', en: 'TIDAL WIND FARM',
    x: 715, y: 28, z: 175, r: 220, fastTravel: [700, 22, 370],
    radio: '影隼-02：「海上风电场的赛道开放了。从机库的竞速页出发，穿过至少 6 个金色内圈并完赛，就能拿到精准奖励。」',
  },
]

// 7 Grounded Regional Signal Relays (4 Act I Inner Basin + 3 Act II Outer Frontier!)
export const RELAY_SITES = [
  { id: 'relay_canyon',      region: 'canyon',      act: 1, name: '断谷山脊中继塔', x: -16,  y: 23.0,  z: -165 },
  { id: 'relay_shipyard',    region: 'shipyard',    act: 1, name: '旧船坞东岸中继塔', x: 328,  y: 27.6,  z: -148 },
  { id: 'relay_quarry',      region: 'quarry',      act: 1, name: '水晶矿坑中继塔', x: -308, y: 34.4,  z: -188 },
  { id: 'relay_skyline',     region: 'skyline',     act: 1, name: '风车山吊桥中继塔', x: 0,    y: 111.8, z: -372 },
  { id: 'relay_archipelago', region: 'archipelago', act: 2, name: '东海沉船区中继塔', x: 795,  y: 54.0,  z: -345, useTerrain: true, yOff: 14.5 },
  { id: 'relay_badlands',    region: 'badlands',    act: 2, name: '西部断崖中继塔', x: -640, y: 102.0, z: -345, useTerrain: true, yOff: 14.5 },
  { id: 'relay_trench',      region: 'trench',      act: 2, name: '北部大裂谷中继塔', x: 245,  y: 42.0,  z: -1020,useTerrain: true, yOff: 14.5 },
]

// Grounded AA Flak Defense Turrets on Citadel Dam & Coastal Outposts
export const TURRET_SITES = [
  { id: 'tur_dam_l1', region: 'citadel', x: -48, y: 34.5, z: -652 },
  { id: 'tur_dam_r1', region: 'citadel', x:  48, y: 34.5, z: -652 },
  { id: 'tur_dam_l2', region: 'citadel', x: -84, y: 34.5, z: -642 },
  { id: 'tur_dam_r2', region: 'citadel', x:  84, y: 34.5, z: -642 },
  { id: 'tur_reef',   region: 'reef',    x: 375, y: 0,    z: 195, useTerrain: true, yOff: 12.6 },
  { id: 'tur_high',   region: 'highland',    x: -292, y: 0, z: 138,  useTerrain: true, yOff: 12.6 },
  { id: 'tur_arch',   region: 'archipelago', x: 635,  y: 0, z: -185, useTerrain: true, yOff: 12.6 },
  { id: 'tur_bad',    region: 'badlands',    x: -640, y: 0, z: -345, useTerrain: true, yOff: 12.6 },
  { id: 'tur_trench', region: 'trench',      x: 245,  y: 0, z: -1020,useTerrain: true, yOff: 12.6 },
]

// 14 Grounded High-Purity Crystal Clusters across all 8 sectors (zero underground!)
export const CRYSTAL_SITES = [
  { id: 'cry_1',  region: 'canyon',   x: -22,  y: 18.2,  z: -64 },
  { id: 'cry_2',  region: 'quarry',   x: -268, y: 12.6,  z: -136 },
  { id: 'cry_3',  region: 'quarry',   x: -326, y: 14.4,  z: -175 },
  { id: 'cry_4',  region: 'quarry',   x: -288, y: 21.4,  z: -212 },
  { id: 'cry_5',  region: 'quarry',   x: -342, y: 13.8,  z: -128 },
  { id: 'cry_6',  region: 'quarry',   x: -344, y: 15.6,  z: -208 }, // Hidden inside Rock Arch Cave!
  { id: 'cry_7',  region: 'shipyard', x: 324,  y: 10.4,  z: -186 },
  { id: 'cry_8',  region: 'skyline',  x: 138,  y: 104.2, z: -372 },
  { id: 'cry_9',  region: 'skyline',  x: -138, y: 104.2, z: -372 },
  { id: 'cry_10', region: 'reef',     x: 235,  y: 18.6,  z: 140 },  // Atop Crimson Arch 1
  { id: 'cry_11', region: 'reef',     x: 278,  y: 12.2,  z: 198 },  // Destroyer wreck bow
  { id: 'cry_12', region: 'highland', x: -252, y: 40.5,  z: 135 },  // Highland lake sanctuary islet
  { id: 'cry_13', region: 'citadel',  x: 34,   y: 34.4,  z: -655 }, // Accessible dam promenade E
  { id: 'cry_14', region: 'citadel',  x: -34,  y: 34.4,  z: -655 }, // Accessible dam promenade W
  { id: 'cry_15', region: 'archipelago', x: 635, y: 52.0, z: -185 },
  { id: 'cry_16', region: 'archipelago', x: 795, y: 68.0, z: -345 },
  { id: 'cry_17', region: 'badlands',    x: -640, y: 99.0, z: -345 },
  { id: 'cry_18', region: 'badlands',    x: -790, y: 122.0, z: -560 },
  { id: 'cry_19', region: 'trench',      x: 340,  y: 34.0, z: -1160 },
  { id: 'cry_20', region: 'trench',      x: 420,  y: 42.0, z: -1240 },
]

// 16 Black-Box Supply Caches (placed cleanly above open decks, rivers, arches & ruins!)
export const CACHE_SITES = [
  { id: 'pod_1',  region: 'canyon',   x: 6,    y: 7.5,   z: -92 },
  { id: 'pod_2',  region: 'canyon',   x: -7,   y: 9.0,   z: -158 },
  { id: 'pod_3',  region: 'canyon',   x: 8,    y: 8.5,   z: -242 },
  { id: 'pod_4',  region: 'canyon',   x: -5,   y: 11.0,  z: -340 },
  { id: 'pod_5',  region: 'hub',      x: 0,    y: 48.0,  z: 150 },
  { id: 'pod_6',  region: 'shipyard', x: 262,  y: 13.5,  z: -116 },
  { id: 'pod_7',  region: 'shipyard', x: 314,  y: 16.0,  z: -146 },
  { id: 'pod_8',  region: 'shipyard', x: 286,  y: 12.5,  z: -186 },
  { id: 'pod_9',  region: 'quarry',   x: -252, y: 17.0,  z: -156 },
  { id: 'pod_10', region: 'quarry',   x: -344, y: 17.8,  z: -204 }, // Secret Quarry Arch Vault
  { id: 'pod_11', region: 'skyline',  x: 62,   y: 109.0, z: -372 },
  { id: 'pod_12', region: 'skyline',  x: -62,  y: 109.0, z: -372 },
  { id: 'pod_13', region: 'reef',     x: 290,  y: 9.5,   z: 172 },  // Under Crimson Arch 2
  { id: 'pod_14', region: 'reef',     x: 332,  y: 9.5,   z: 118 },  // Under Crimson Arch 3
  { id: 'pod_15', region: 'highland', x: -242, y: 44.5,  z: 162 },  // Highland Ruins
  { id: 'pod_16', region: 'citadel',     x: 0,    y: 41.5,  z: -668 }, // Behind Dam Dais
  { id: 'pod_17', region: 'archipelago', x: 475,  y: 16.0,  z: -185 }, // Under East Strait Sea-Arch
  { id: 'pod_18', region: 'archipelago', x: 725,  y: 36.0,  z: -255 }, // Above Dreadnought Wreck Deck
  { id: 'pod_19', region: 'badlands',    x: -560, y: 84.0,  z: -395 }, // Obsidian Rift Truss Bridge
  { id: 'pod_20', region: 'badlands',    x: -720, y: 98.0,  z: -520 }, // Deep Badlands Sky-Bridge
  { id: 'pod_21', region: 'trench',      x: 355,  y: 56.0,  z: -1165 }, // Inside Orbital Ring Wreck
  { id: 'pod_22', region: 'trench',      x: 220,  y: 46.0,  z: -990 },  // North Trench Salvage Deck
]

// Grounded Thermal Updraft Vent Chimneys (physical industrial wind-vents lifting players up to Windspire & Highland!)
export const UPDRAFT_VENTS = [
  { x: 64,   z: -328, topBoost: 118, r: 16, boostY: 52, label: '东崖上升气流' },
  { x: -64,  z: -328, topBoost: 118, r: 16, boostY: 52, label: '西崖上升气流' },
  { x: 0,    z: -468, topBoost: 112, r: 18, boostY: 48, label: '北峡谷上升气流' },
  { x: -145, z: 135,   topBoost: 68,  r: 16, boostY: 42, label: '双瀑谷上升气流' },
  { x: 525,  z: -210,  topBoost: 86,  r: 18, boostY: 48, label: '东海上升气流' },
  { x: -455, z: -295,  topBoost: 126, r: 18, boostY: 56, label: '西部山谷上升气流' },
  { x: -705, z: -475,  topBoost: 146, r: 18, boostY: 58, label: '西部断崖上升气流' },
  { x: 165,  z: -885,  topBoost: 118, r: 18, boostY: 54, label: '北部冰峡上升气流' },
]

// 7 Sector Sub-Bosses driving Act I (Chapters 1–4) & Act II Outer Frontier (Chapters 6–8)!
export const SUB_BOSS_SITES = [
  {
    id: 'sub_canyon', chapter: 1, region: 'canyon', kind: 'vanguard',
    name: '断谷重甲机', en: 'CANYON VANGUARD COMMANDER',
    x: 0, y: 32, z: -260, hpBase: 115, scale: 2.55, rewardAlloy: 260, rewardCores: 3, xp: 240,
    needRelay: 'relay_canyon',
  },
  {
    id: 'sub_shipyard', chapter: 2, region: 'shipyard', kind: 'cruiser',
    name: '船坞巡洋舰', en: 'LEVIATHAN SKY-DESTROYER',
    x: 290, y: 52, z: -145, hpBase: 210, scale: 3.30, rewardAlloy: 380, rewardCores: 4, xp: 340,
    needRelay: 'relay_shipyard',
  },
  {
    id: 'sub_quarry', chapter: 3, region: 'quarry', kind: 'titan',
    name: '矿坑攻城舰', en: 'PRISM TYRANT DREADNOUGHT',
    x: -295, y: 54, z: -165, hpBase: 235, scale: 3.35, rewardAlloy: 420, rewardCores: 5, xp: 380,
    needRelay: 'relay_quarry',
  },
  {
    id: 'sub_skyline', chapter: 4, region: 'skyline', kind: 'artillery_barge',
    name: '山顶重炮舰', en: 'WINDSPIRE SIEGE FLAGSHIP',
    x: 0, y: 146, z: -372, hpBase: 205, scale: 2.85, rewardAlloy: 480, rewardCores: 5, xp: 430,
    needRelay: 'relay_skyline',
  },
  {
    id: 'sub_archipelago', chapter: 6, region: 'archipelago', kind: 'cruiser',
    name: '东海巡洋舰', en: 'ABYSSAL DREADNOUGHT FLAGSHIP',
    x: 725, y: 68, z: -255, hpBase: 255, scale: 3.55, rewardAlloy: 620, rewardCores: 7, xp: 560,
    needRelay: 'relay_archipelago',
  },
  {
    id: 'sub_badlands', chapter: 7, region: 'badlands', kind: 'titan',
    name: '断崖攻城舰', en: 'OBSIDIAN INFERNO TITAN',
    x: -690, y: 128, z: -480, hpBase: 275, scale: 3.60, rewardAlloy: 680, rewardCores: 8, xp: 620,
    needRelay: 'relay_badlands',
  },
  {
    id: 'sub_trench', chapter: 8, region: 'trench', kind: 'carrier',
    name: '裂谷母舰', en: 'ORBITAL QUEEN CARRIER',
    x: 355, y: 92, z: -1165, hpBase: 295, scale: 3.65, rewardAlloy: 760, rewardCores: 9, xp: 700,
    needRelay: 'relay_trench',
  },
]

// Aerial time trials
export const TRIAL_COURSES = [
  WIND_COURSE,
  {
    id: 'trial_canyon',
    name: '断谷贴水赛',
    en: 'CANYON SKIM RUN',
    region: 'canyon',
    parTime: 24,
    rewardAlloy: 180,
    rewardCores: 2,
    rings: [
      [0, 12, -48],
      [9, 16, -108],
      [-8, 12, -172],
      [6, 13, -238],
      [-5, 13, -310],
      [0, 14, -388],
    ],
  },
  {
    id: 'trial_reef',
    name: '红礁湾穿拱赛',
    en: 'CRIMSON ARCH SLALOM',
    region: 'reef',
    parTime: 26,
    rewardAlloy: 220,
    rewardCores: 3,
    rings: [
      [236, 14, 108],
      [235, 7, 140],
      [244, 22, 180],
      [302, 33, 198],
      [332, 8, 118],
      [359, 22, 80],
    ],
  },
  {
    id: 'trial_skyline',
    name: '风车山绕桥赛',
    en: 'WINDSPIRE TURBINE LOOP',
    region: 'skyline',
    parTime: 30,
    rewardAlloy: 280,
    rewardCores: 3,
    rings: [
      [112, 116, -346],
      [65, 95, -358],
      [0, 92, -372],   // Dive cleanly UNDER the 104m suspension sky-bridge!
      [-72, 94, -389],
      [-150, 136, -392],
      [-60, 132, -412],
      [48, 126, -396],
    ],
  },
  {
    id: 'trial_highland',
    name: '双瀑谷俯冲赛',
    en: 'TWIN-FALLS CLIFF DIVE',
    region: 'highland',
    parTime: 25,
    rewardAlloy: 260,
    rewardCores: 3,
    rings: [
      [-262, 52, 102],
      [-232, 46, 122],
      [-180, 61, 120],
      [-149, 29, 106],
      [-120, 11, 118],
      [-82, 14, 152],
      [-30, 21, 158],
    ],
  },
  {
    id: 'trial_archipelago',
    name: '东海沉船障碍赛',
    en: 'ARCHIPELAGO WRECK RUN',
    region: 'archipelago',
    parTime: 32,
    rewardAlloy: 380,
    rewardCores: 4,
    rings: [
      [475, 48, -185],
      [555, 39, -170],
      [656, 69, -210],
      [670, 18, -110],
      [719, 56, -247],
      [829, 80, -334],
      [840, 16, -195],
    ],
  },
  {
    id: 'trial_badlands',
    name: '西部断崖穿环赛',
    en: 'OBSIDIAN RIFT SLALOM',
    region: 'badlands',
    parTime: 30,
    rewardAlloy: 420,
    rewardCores: 5,
    rings: [
      [-462, 90, -333],
      [-520, 96, -360],
      [-585, 74, -410],
      [-611, 148, -346],
      [-711, 133, -540],
      [-790, 134, -544],
    ],
  },
  {
    id: 'trial_trench',
    name: '北部大裂谷冲刺赛',
    en: 'ORBITAL TRENCH RUN',
    region: 'trench',
    parTime: 31,
    rewardAlloy: 460,
    rewardCores: 5,
    rings: [
      [149, 63, -802],
      [234, 70, -945],
      [245, 80, -1020],
      [300, 82, -1095],
      [341, 81, -1165],
      [455, 66, -1285],
    ],
  },
]

export function detectRegion(p) {
  let best = REGIONS[1], bestScore = Infinity
  for (const r of REGIONS) {
    const d = Math.hypot(p.x - r.x, (p.y - r.y) * 0.72, p.z - r.z)
    if (d < r.r && d / r.r < bestScore) {
      best = r; bestScore = d / r.r
    }
  }
  return best
}

// Custom GLSL Hexagonal Energy Shield Shader for the Citadel Dam Barrier Dome
function createHexShieldMaterial(timeUniform) {
  return new T.ShaderMaterial({
    uniforms: {
      t: timeUniform,
      uPower: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float t;
      uniform float uPower;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec2 vUv;

      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
      }
      float hexGrid(vec2 uv) {
        vec2 r = vec2(1.0, 1.73205);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        return 0.5 - hexDist(gv);
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vNorm), viewDir)), 2.2);
        vec2 hexUv = vec2(vUv.x * 46.0, vUv.y * 22.0);
        float d = hexGrid(hexUv);
        float edge = 1.0 - smoothstep(0.015, 0.065, d);
        float scanWave = pow(0.5 + 0.5 * sin(vWorldPos.y * 0.18 - t * 2.8), 6.0);
        float flicker = 0.85 + 0.15 * sin(t * 9.0 + vWorldPos.x * 0.08);
        vec3 baseCol = mix(vec3(1.0, 0.16, 0.34), vec3(1.0, 0.58, 0.24), scanWave);
        float alpha = (fresnel * 0.52 + edge * (0.18 + 0.36 * scanWave) + scanWave * 0.08) * flicker * uPower;
        // Soft ground fade
        alpha *= smoothstep(0.0, 0.08, vUv.y);
        gl_FragColor = vec4(baseCol * (1.1 + scanWave * 0.6), clamp(alpha, 0.0, 0.85));
      }
    `,
  })
}

export function buildSandboxWorld(scene, mats, time) {
  const ink = 0x202437, steel = 0x65768a, gold = 0xffb524, white = 0xffefd6
  const rust = 0xb97642, crimson = 0xc82b3f, slate = 0x4b5668, cyan = 0x48f6ff
  const coral = 0xe8583c, teal = 0x24a8b8
  const concrete = 0xb8b2a5, darkSteel = 0x343b4a

  let s = 9143
  const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296)

  // ============================================================================
  // 0. 4x4 FRUSTUM-CULLED 8-SECTOR SCULPTED WATERSHED TERRAIN
  // ============================================================================
  const terrain = buildTerrain(scene, mats[1])
  const worldSites = terrain.sites.slice()
  const turbines = []
  const radars = []

  const add = (p, m, x = 0, y = 0, z = 0) => { p.add(m); m.position.set(x, y, z); return m }
  const group = (p, x = 0, y = 0, z = 0) => add(p, new T.Group(), x, y, z)
  function mesh(p, g, c, x = 0, y = 0, z = 0, m = 0) {
    const col = new Float32Array(g.attributes.position.count * 3)
    const r = ((c >> 16) & 255) / 255, gr = ((c >> 8) & 255) / 255, b = (c & 255) / 255
    for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    return add(p, new T.Mesh(g, mats[m]), x, y, z)
  }
  const box = (p, c, x, y, z, a, b, d, r = 0, m = 0) =>
    mesh(p, r ? new RoundedBoxGeometry(a, b, d, 2, r) : new T.BoxGeometry(a, b, d), c, x, y, z, m)
  const cyl = (p, c, x, y, z, r, b, r2 = r, k = 12, m = 0) =>
    mesh(p, new T.CylinderGeometry(r, r2, b, k), c, x, y, z, m)

  // ============================================================================
  // 1. STRATIFIED HERO ROCK OUTCROPS & NATURAL STONE SEA-ARCHES
  // ============================================================================
  let rockVerts = [], rockCols = []
  function tri(a, b, c, k) {
    rockVerts.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) rockCols.push(k, k * 0.92, k * 0.81)
  }
  function flushRock() {
    if (!rockVerts.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(rockVerts, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rockCols, 3))
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    scene.add(new T.Mesh(g, mats[1]))
    rockVerts = []; rockCols = []
  }
  function plantOnTri(a, b, c, kind, height) {
    const r = Math.sqrt(rnd()), u = rnd()
    const x = (1 - r) * a[0] + r * (u * b[0] + (1 - u) * c[0])
    const y = (1 - r) * a[1] + r * (u * b[1] + (1 - u) * c[1])
    const z = (1 - r) * a[2] + r * (u * b[2] + (1 - u) * c[2])
    if (y < 0.8) return
    worldSites.push([x, y - 0.08 * height, z, height, kind])
  }
  function slab(x, z, base, ht, rx, rz, quality = 1, bed = 1) {
    const N = [7, 10, 14][quality], phase = rnd() * 6.28
    const lean = rx * (rnd() - 0.5) * 0.22
    const pitch = (rnd() - 0.5) * 0.12, roll = (rnd() - 0.5) * 0.12
    const skew = (rnd() - 0.5) * 0.18, cap = base + ht, shade = 0.72 + rnd() * 0.34
    const pts = []
    for (let i = 0; i < N; i++) {
      const a = (i + 0.18 * rnd()) * 2 * PI / N
      const r = 0.89 + rnd() * 0.22
      pts.push([r * signPow(cos(a), 0.68), r * signPow(sin(a), 0.68)])
    }
    const levels = quality === 2 ? [0, 0.18, 0.44, 0.72, 0.94, 1] : quality === 1 ? [0, 0.42, 0.86, 1] : [0, 0.75, 1]
    let last
    for (let l = 0; l < levels.length; l++) {
      const u = levels[l], top = u === 1
      const radius = (1.08 - 0.16 * u - (top ? 0.18 : 0)) * (1 + 0.065 * sin(u * 11 + phase))
      const fresh = []
      for (let i = 0; i < N; i++) {
        const [a, b] = pts[i]
        const e = (1 + 0.045 * cos(i * 4 + u * 5) + 0.045 * rnd()) * radius
        const X = rx * a * e, Z = rz * b * e
        const Y = base + ht * u + (pitch * X + roll * Z) + min(ht, rx) * ((rnd() - 0.5) * (top ? 0.06 : 0.10) + 0.03 * sin(i * 3 + phase + u))
        fresh.push([x + X + u * lean + skew * Z, Y, z + Z])
      }
      if (last) for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, k = shade * (0.78 + 0.22 * u)
        tri(last[i], fresh[i], fresh[j], k)
        tri(last[i], fresh[j], last[j], k)
      }
      last = fresh
    }
    const center = [x + lean, cap + 0.04 * min(ht, rx), z]
    for (let i = 0; i < N; i++) {
      const a = last[i], b = last[(i + 1) % N]
      tri(center, b, a, shade)
      if (!bed) continue
      if (rnd() < 0.28) plantOnTri(center, a, b, 6, 0.24 + rnd() * 0.24)
      if (rnd() < 0.38) plantOnTri(center, a, b, 5, 0.42 + rnd() * 0.85)
      if (rnd() < 0.20) plantOnTri(center, a, b, 3 + Math.floor(rnd() * 2), 1.4 + rnd() * 2.0)
      if (bed >= 2 && rnd() < 0.30) plantOnTri(center, a, b, rnd() < 0.65 ? 0 : rnd() < 0.6 ? 1 : 2, 4.2 + rnd() * 7.2)
    }
  }

  // Grounded Natural Stone Sea-Arch / Cave Arch Builder (twin piers sunk to seabed + thick stone vault!)
  function stoneArch(cx, cz, span, height, thickness, rotY = 0, baseY = -12) {
    const ca = cos(rotY), sa = sin(rotY)
    const toW = (lx, ly, lz) => [cx + lx * ca - lz * sa, ly, cz + lx * sa + lz * ca]
    // Grounded twin pillar bases sunk deeply below water/ground with organic flared footings
    for (const side of [-1, 1]) {
      const [px, , pz] = toW(side * span * 0.50, 0, 0)
      slab(px, pz, baseY, height * 0.78 - baseY, thickness * 1.24, thickness * 1.18, 1, 1)
    }
    // Continuous thick faceted sandstone arch bridge connecting the two pillars
    const segs = 12
    const rings = []
    const N = 8
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const ang = PI * (1 - u) // PI -> 0
      const lx = cos(ang) * (span * 0.52)
      const ly = height * 0.48 + sin(ang) * (height * 0.52)
      const rad = thickness * (0.72 + 0.28 * abs(cos(ang)))
      const ring = []
      for (let k = 0; k < N; k++) {
        const a = k * 2 * PI / N
        const rj = rad * (0.88 + 0.20 * sin(i * 2.1 + k * 1.7))
        // Arch tangent in local XY plane
        const tx = sin(ang), ty = -cos(ang)
        const nx = -ty, ny = tx
        const ox = lx + nx * cos(a) * rj * 0.85
        const oy = ly + ny * cos(a) * rj * 0.68
        const oz = sin(a) * rj * 1.08
        ring.push(toW(ox, oy, oz))
      }
      rings.push(ring)
    }
    for (let i = 0; i < segs; i++) {
      const shade = 0.78 + 0.18 * sin((i / segs) * PI)
      for (let k = 0; k < N; k++) {
        const l = (k + 1) % N
        tri(rings[i][k], rings[i + 1][k], rings[i + 1][l], shade)
        tri(rings[i][k], rings[i + 1][l], rings[i][l], shade)
      }
    }
    // Cap crest with vegetation on top of the stone arch!
    const [topX, , topZ] = toW(0, 0, 0)
    const crestY = height + thickness * 0.48
    for (let k = 0; k < 4; k++) {
      const lx = (k - 1.5) * (span * 0.16)
      const [vx, , vz] = toW(lx, 0, (rnd() - 0.5) * thickness * 0.5)
      worldSites.push([vx, crestY - 0.8 - abs(lx) * 0.08, vz, 3.8 + rnd() * 4.2, k % 2 ? 1 : 0])
    }
    return { topX, crestY, topZ }
  }

  // ============================================================================
  // 2. ARCHITECTURAL KITBASH PRIMITIVES (100% Grounded!)
  // ============================================================================
  function railing(p, x1, z1, x2, z2, y) {
    const dx = x2 - x1, dz = z2 - z1, len = hypot(dx, dz)
    if (len < 0.5) return
    const ang = atan2(dx, dz), g = group(p, (x1 + x2) / 2, y, (z1 + z2) / 2)
    g.rotation.y = ang
    box(g, ink, 0, 1.05, 0, 0.12, 0.12, len)
    box(g, steel, 0, 0.55, 0, 0.09, 0.09, len)
    const posts = max(2, Math.floor(len / 3.4))
    for (let i = 0; i <= posts; i++) {
      box(g, ink, 0, 0.55, -len / 2 + (i / posts) * len, 0.13, 1.1, 0.13)
    }
  }

  function trussSpan(p, x1, y1, z1, x2, y2, z2, h = 3.2, w = 4.6, deck = true) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = hypot(dx, dz)
    const g = group(p, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
    g.rotation.y = atan2(dx, dz)
    g.rotation.x = -atan2(dy, len)
    if (deck) {
      box(g, concrete, 0, h * 0.5, 0, w, 0.58, len)
      for (const s of [-1, 1]) {
        box(g, gold, s * (w * 0.44), h * 0.5 + 0.32, 0, 0.32, 0.08, len)
        box(g, ink, s * (w * 0.5 + 0.1), h * 0.5 + 1.05, 0, 0.14, 0.14, len)
        box(g, steel, s * (w * 0.5 + 0.1), h * 0.5 + 0.62, 0, 0.1, 0.1, len)
      }
    }
    const bays = max(3, Math.round(len / 5.4))
    const bayLen = len / bays
    for (const s of [-1, 1]) {
      const sx = s * (w * 0.48)
      box(g, ink, sx, h * 0.45, 0, 0.28, 0.28, len)
      box(g, ink, sx, -h * 0.45, 0, 0.28, 0.28, len)
      for (let i = 0; i <= bays; i++) {
        const bz = -len / 2 + i * bayLen
        box(g, steel, sx, 0, bz, 0.24, h, 0.24)
        if (deck) box(g, ink, s * (w * 0.5 + 0.1), h * 0.5 + 0.55, bz, 0.14, 1.1, 0.14)
        if (i < bays) {
          const diag = box(g, ink, sx, 0, bz + bayLen * 0.5, 0.18, hypot(h, bayLen), 0.18)
          diag.rotation.x = (i % 2 ? 1 : -1) * atan2(bayLen, h)
        }
      }
    }
  }

  function louverFacade(p, x, y, z, w, h, d, accent = gold) {
    const g = group(p, x, y, z)
    box(g, slate, 0, 0, 0, w, h, d)
    box(g, ink, 0, h * 0.5 + 0.25, 0, w + 0.6, 0.55, d + 0.6)
    box(g, steel, 0, h * 0.5 + 0.65, 0, w + 0.9, 0.28, d + 0.9)
    // Roof HVAC unit & warning beacon (eliminates bare flat roof box look!)
    box(g, darkSteel, -w * 0.22, h * 0.5 + 1.3, 0, w * 0.34, 1.2, d * 0.34)
    box(g, accent, w * 0.24, h * 0.5 + 1.0, 0, w * 0.24, 0.5, d * 0.24)
    const ribs = max(2, Math.floor(w / 3.6))
    for (let i = 0; i <= ribs; i++) {
      const rx = -w * 0.46 + (i / ribs) * w * 0.92
      for (const sz of [-1, 1]) box(g, ink, rx, 0, sz * (d * 0.5 + 0.12), 0.28, h, 0.24)
    }
    const slats = max(3, Math.floor(h / 1.4))
    for (let k = 0; k < slats; k++) {
      const sy = -h * 0.38 + (k / slats) * h * 0.76
      box(g, darkSteel, 0, sy, d * 0.5 + 0.08, w * 0.88, 0.22, 0.18)
      box(g, darkSteel, 0, sy, -d * 0.5 - 0.08, w * 0.88, 0.22, 0.18)
    }
    box(g, accent, 0, h * 0.38, d * 0.5 + 0.14, w * 0.94, 0.42, 0.18)
  }

  function cargoContainer(p, x, y, z, rot, col) {
    const g = group(p, x, y, z)
    g.rotation.y = rot
    box(g, col, 0, 0, 0, 8.8, 3.6, 3.6)
    for (const sx of [-4.3, 4.3]) box(g, ink, sx, 0, 0, 0.32, 3.72, 3.72)
    for (let k = -3; k <= 3; k++) box(g, ink, k * 1.1, 0, 0, 0.14, 3.35, 3.74)
    box(g, steel, 0, 1.84, 0, 8.9, 0.16, 3.68)
  }

  function gantryCrane(p, x, y, z, rot) {
    const cr = group(p, x, y, z)
    cr.rotation.y = rot
    for (const sx of [-5.2, 5.2]) {
      for (const sz of [-4.2, 4.2]) {
        box(cr, ink, sx, 14, sz, 1.15, 28, 1.15)
        box(cr, gold, sx, 1.8, sz, 1.8, 3.6, 1.8)
      }
      for (let k = 0; k < 4; k++) {
        const by = 4 + k * 6.4
        box(cr, steel, sx, by, 0, 0.45, 0.45, 8.4)
        const d1 = box(cr, ink, sx, by + 3.2, 0, 0.3, 10.2, 0.3); d1.rotation.x = 0.88
        const d2 = box(cr, ink, sx, by + 3.2, 0, 0.3, 10.2, 0.3); d2.rotation.x = -0.88
      }
    }
    box(cr, slate, 0, 28.4, 0, 13.6, 2.4, 11.2)
    box(cr, gold, 0, 29.8, 0, 14.0, 0.5, 11.6)
    box(cr, crimson, -1.5, 31.8, 0, 7.6, 3.8, 7.4)
    box(cr, ink, -1.5, 33.9, 0, 8.0, 0.45, 7.8)
    box(cr, cyan, 2.4, 32.0, 0, 0.35, 1.9, 5.8)
    box(cr, darkSteel, -11.5, 31.2, 0, 6.2, 3.6, 5.4)
    trussSpan(cr, -12, 32.2, 0, 26, 34.4, 0, 2.4, 2.6, false)
    box(cr, ink, 0, 38.5, 0, 1.2, 10, 4.2)
    const tieF = box(cr, ink, 12, 39.2, 0, 25, 0.25, 0.25); tieF.rotation.z = -0.28
    const tieB = box(cr, ink, -6.5, 38.2, 0, 14, 0.25, 0.25); tieB.rotation.z = 0.56
    box(cr, gold, 18.5, 31.2, 0, 3.2, 1.4, 3.2)
    box(cr, ink, 18.5, 22.5, 0, 0.22, 16, 0.22)
    box(cr, gold, 18.5, 14.2, 0, 1.8, 1.6, 1.4)
  }

  // Strictly Grounded Highland Outpost (plinth sinks 4m below lowest footprint corner!)
  function highlandOutpost(p, x, z, accent = gold) {
    const topY = max(4, terrainHeight(x, z)) + 1.8
    const botY = footprintMinY(x, z, 9) - 4.0
    const plinthH = max(8, topY - botY)
    const g = group(p, x, topY, z)
    box(g, concrete, 0, -plinthH * 0.5, 0, 16.5, plinthH, 16.5)
    box(g, ink, 0, 0.35, 0, 17.2, 0.75, 17.2)
    louverFacade(g, 0, 4.8, 0, 10.6, 8.4, 10.6, accent)
    cyl(g, steel, 2.5, 14.5, -2.5, 0.5, 12, 0.9, 8)
    box(g, gold, 2.5, 19.5, -2.5, 6.4, 1.1, 0.55)
    cyl(g, cyan, 2.5, 21.2, -2.5, 0.55, 1.8, 0.3, 8)
    return topY
  }

  // Strictly Grounded Coastal Lighthouse + Properly Oriented Outward-Flaring Volumetric Searchlight Beam!
  const searchlights = []
  // Narrow emitter aperture (r=1.35m) at z=0 (lantern) flaring cleanly OUTWARD to r=15.5m at z=+112m!
  const beamConeGeo = new T.CylinderGeometry(15.5, 1.35, 112, 24, 1, true)
  beamConeGeo.rotateX(PI / 2)
  beamConeGeo.translate(0, 0, 56)
  // Inner high-intensity core shaft (r=0.75m at lantern -> r=6.8m at z=+96m) for unmistakable Fresnel beam clarity!
  const beamCoreGeo = new T.CylinderGeometry(6.8, 0.75, 96, 18, 1, true)
  beamCoreGeo.rotateX(PI / 2)
  beamCoreGeo.translate(0, 0, 48)
  const beamConeMat = new T.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.42 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNorm = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        // vUv.y = 0 at narrow lantern aperture (z=0), vUv.y = 1 at far wide end (z=+112)
        float axial = pow(1.0 - vUv.y, 1.15) * smoothstep(0.0, 0.03, vUv.y);
        float edgeSoft = pow(abs(dot(normalize(vNorm), normalize(vView))), 0.85);
        vec3 col = mix(vec3(1.0, 0.96, 0.76), vec3(0.95, 0.88, 0.62), vUv.y * 0.5);
        float a = clamp(axial * edgeSoft * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(col * (1.15 - vUv.y * 0.35), a);
      }
    `,
  })
  const lanternBulbMat = new T.MeshBasicMaterial({ color: 0xfff4c2 })
  // Keep opacity property proxy so main.js sl.mat.opacity works seamlessly!
  Object.defineProperty(beamConeMat, 'opacity', {
    get: () => beamConeMat.uniforms.uOpacity.value,
    set: v => { beamConeMat.uniforms.uOpacity.value = v },
  })
  function coastalLighthouse(p, x, z) {
    const topY = max(5, terrainHeight(x, z)) + 1.5
    const botY = footprintMinY(x, z, 8) - 4.0
    const baseH = max(10, topY - botY)
    const g = group(p, x, topY, z)
    cyl(g, concrete, 0, -baseH * 0.5 + 3, 0, 6.4, baseH + 6, 8.2, 12)
    cyl(g, white, 0, 15, 0, 3.6, 18, 4.8, 12)
    cyl(g, crimson, 0, 17, 0, 4.1, 4.2, 4.3, 12)
    cyl(g, ink, 0, 25, 0, 4.4, 1.2, 4.4, 12)
    // Glowing warm Fresnel lantern lens + dark iron dome cap
    const bulb = add(g, new T.Mesh(new T.CylinderGeometry(2.75, 2.75, 4.2, 14), lanternBulbMat), 0, 27.8, 0)
    bulb.layers.set(0)
    cyl(g, ink, 0, 31.2, 0, 0.4, 3.2, 4.2, 12)
    const sl = group(scene, x, topY + 27.8, z)
    for (const dirY of [0, PI]) {
      const arm = group(sl, 0, 0, 0)
      arm.rotation.y = dirY
      arm.rotation.x = 0.07 // tilts gently downward over the sea!
      const outer = add(arm, new T.Mesh(beamConeGeo, beamConeMat))
      outer.layers.set(0)
      const inner = add(arm, new T.Mesh(beamCoreGeo, beamConeMat))
      inner.layers.set(0)
    }
    searchlights.push({ o: sl, mat: beamConeMat, speed: x < 0 ? 0.42 : -0.38, phase: x < 0 ? 0.4 : 1.15 })
  }

  // Grounded Waterfall with Concrete Cliff Culvert / Spillway Chute (NEVER floats!)
  function waterfallSheet(env, x, z, topY, width, rotY = 0, plungeDist = 11.5, withCulvert = true) {
    if (withCulvert) {
      const cul = group(env, x, topY, z)
      cul.rotation.y = rotY
      // Concrete headwall & side wing walls embedded backward into cliff (-Z in local)
      box(cul, concrete, 0, 0.8, -5.0, width + 5.6, 5.4, 11.5)
      box(cul, ink, 0, 3.6, -4.6, width + 6.2, 0.8, 12.0)
      box(cul, gold, 0, 4.1, 0.8, width + 5.2, 0.35, 0.8)
      for (const side of [-1, 1]) {
        box(cul, slate, side * (width * 0.5 + 1.2), -2.4, -2.5, 2.4, 10.5, 9.5)
      }
    }
    const g = new T.PlaneGeometry(1, 1, 40, 18), a = g.attributes.position
    for (let k = 0; k < a.count; k++) {
      const u = 0.5 - a.getY(k), v = a.getX(k), i = 34 * v
      const fx = v * (width + 2.8 * u) + 0.16 * sin(4 * u + i * 0.22)
      const fy = topY * (1 - u) - u * 1.2 + 0.20 * sin(i * 0.65)
      const fz = plungeDist * Math.sqrt(u) + 0.18 * sin(i * 0.6)
      a.setXYZ(k, fx, fy, fz)
    }
    g.computeVertexNormals()
    const m = mesh(env, g, white, x, 0, z, 4)
    m.rotation.y = rotY
    spray(scene, x + sin(rotY) * (plungeDist * 0.92), z + cos(rotY) * (plungeDist * 0.92), time)
  }

  // All rotors share a single mesh and local collision tree. Cross-sections
  // taper into swept, striped tips so the blade angle reads against the sky.
  function rotorTemplate() {
    const hub = new T.Group()
    cyl(hub, ink, 0, 0, -0.35, 1.7, 1.5, 1.7, 10).rotation.x = PI / 2
    cyl(hub, coral, 0, 0, 1, 0.55, 2.1, 1.75, 10).rotation.x = PI / 2
    const profile = [
      // radius, chord, sweep, thickness, paint
      [0.6, 1.4, 0, 0.78, slate], [3.6, 1.7, 0, 0.7, white],
      [7.0, 3.4, -0.74, 0.62, white], [21.8, 1.65, -0.18, 0.38, coral],
      [23.4, 1.46, -0.1, 0.33, white], [24.6, 1.28, 0.1, 0.29, coral],
      [27, 0.5, 0.7, 0.2],
    ]
    for (let b = 0; b < 3; b++) {
      const arm = group(hub)
      arm.rotation.z = b * (2 * PI / 3)
      for (let j = 0; j < profile.length - 1; j++) {
        const g = new T.BoxGeometry(), a = g.attributes.position
        for (let i = 0; i < a.count; i++) {
          const [r, chord, sweep, depth] = profile[j + (a.getY(i) > 0 ? 1 : 0)]
          a.setXYZ(i, sweep + a.getX(i) * chord, r, depth * (a.getZ(i) + a.getX(i) * 0.48))
        }
        g.computeVertexNormals()
        mesh(arm, g, profile[j][4])
      }
    }
    batchGroup(hub)
    const rotor = hub.children[0]
    rotor.userData.windRotor = true
    return rotor
  }
  const rotorMesh = rotorTemplate()
  function windTurbine(x, z, towerH = 44, rotY = 0, farm = null) {
    const baseY = max(farm ? 4 : 10, terrainHeight(x, z))
    const botY = footprintMinY(x, z, 7) - 5.0
    const plinthH = max(8, baseY - botY)
    const root = group(farm || scene, x, baseY, z)
    root.rotation.y = rotY
    // Grounded concrete foundation + tapered mast
    cyl(root, concrete, 0, -plinthH * 0.5 + 1.5, 0, 4.8, plinthH + 3, 6.2, 10)
    cyl(root, ink, 0, 3.1, 0, 5.6, 0.65, 5.6, 10)
    cyl(root, white, 0, towerH * 0.5 + 2.0, 0, 1.35, towerH, 2.9, 10)
    cyl(root, farm ? teal : crimson, 0, towerH * 0.72 + 2.0, 0, 1.85, 3.6, 2.05, 10)
    if (farm) {
      cyl(root, gold, 0, 3.6, 0, 5.65, 0.38, 5.65, 10)
      cyl(root, coral, 0, 7, 0, 2.85, 6.6, 3.15, 10)
      box(root, ink, 0, 5.65, 3.09, 1.45, 3.7, 0.45)
      box(root, cyan, 0, 8.15, 3.02, 1.85, 0.55, 0.6)
    }
    // Nacelle housing
    box(root, slate, 0, towerH + 2.8, -1.2, 3.8, 3.6, 8.8, 0.3)
    box(root, gold, 0, towerH + 4.8, -1.2, 4.0, 0.5, 7.6)
    box(root, cyan, 0, towerH + 2.8, -5.7, 2.2, 1.4, 0.3)
    if (!farm) batchGroup(root)

    const rotor = group(scene, x, baseY + towerH + 2.8, z)
    rotor.rotation.y = rotY
    const hub = add(rotor, rotorMesh.clone(), 0, 0, 3.8)
    turbines.push({ hub, speed: 0.72 + rnd() * 0.32, phase: rnd() * 6.28 })
  }

  function batchGroup(p) {
    p.updateWorldMatrix(true, true)
    const old = p.children.slice()
    const inv = p.matrixWorld.clone().invert()
    for (const mat of mats) {
      const gs = []
      p.traverse(o => {
        if (o.material === mat) {
          const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
          g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
          g.deleteAttribute('uv')
          gs.push(g)
        }
      })
      if (gs.length) {
        const merged = mergeGeometries(gs)
        merged.computeBoundingBox()
        merged.computeBoundingSphere()
        add(p, new T.Mesh(merged, mat))
      }
    }
    old.forEach(o => p.remove(o))
  }

  // ============================================================================
  // HUB 00: MOTHERPORT FLOATING CARRIER "苍穹号" at (0, 44, 175) in South Bay
  // ============================================================================
  const hub = group(scene)
  const hx = 0, hy = 44, hz = 175
  // Armored multi-deck carrier hull with tapered prow
  box(hub, concrete, hx, hy, hz, 48, 2.4, 84)
  box(hub, slate, hx, hy - 3.8, hz, 42, 5.8, 74)
  box(hub, ink, hx, hy - 8.2, hz, 30, 3.6, 60)
  // Tapered armored bow (pointing North toward Canyon!)
  box(hub, steel, hx, hy - 0.8, hz - 47, 34, 4.4, 12)
  box(hub, darkSteel, hx, hy - 1.2, hz - 56, 22, 3.6, 8)
  box(hub, gold, hx, hy + 1.35, hz - 45, 26, 0.25, 4.2) // Catapult launch lip
  // Deck runway markings & catapult launch rail
  box(hub, gold, hx, hy + 1.28, hz - 38, 40, 0.16, 2.8)
  box(hub, gold, hx, hy + 1.28, hz + 38, 40, 0.16, 2.8)
  for (let i = -3; i <= 3; i++) {
    box(hub, i % 2 ? white : gold, hx, hy + 1.28, hz + i * 9.8, 1.4, 0.12, 5.8)
  }
  for (const s of [-1, 1]) {
    box(hub, cyan, hx + s * 14.5, hy + 1.36, hz, 0.65, 0.24, 68)
    railing(hub, hx + s * 23.8, hz - 40, hx + s * 23.8, hz + 40, hy + 1.2)
    for (let k = -3; k <= 3; k++) {
      box(hub, ink, hx + s * 21.6, hy - 3.8, hz + k * 10.5, 1.5, 6.2, 1.7)
    }
    // 4 Giant Vector-Lift Anti-Grav Engine Nacelles
    for (const dz of [-21, 21]) {
      box(hub, slate, hx + s * 28.5, hy - 3.2, hz + dz, 10.4, 5.4, 15.6)
      box(hub, gold, hx + s * 28.5, hy - 0.3, hz + dz, 10.8, 0.55, 16.0)
      box(hub, ink, hx + s * 24.0, hy - 2.2, hz + dz, 5.4, 2.8, 6.6)
      cyl(hub, ink, hx + s * 28.5, hy - 7.6, hz + dz, 4.4, 3.2, 3.3, 14)
      cyl(hub, steel, hx + s * 28.5, hy - 6.8, hz + dz, 4.7, 0.6, 4.7, 14)
      cyl(hub, cyan, hx + s * 28.5, hy - 9.4, hz + dz, 3.2, 0.52, 2.4, 14)
    }
  }
  // Carrier Command Island & Mech Hangar Bay
  louverFacade(hub, hx + 18.0, hy + 7.2, hz + 10, 9.6, 12.2, 26, crimson)
  box(hub, steel, hx + 18.0, hy + 15.0, hz + 12, 7.8, 4.4, 17)
  box(hub, cyan, hx + 14.0, hy + 15.3, hz + 12, 0.4, 2.0, 14.5)
  box(hub, ink, hx + 18.0, hy + 17.5, hz + 12, 8.4, 0.65, 17.6)
  cyl(hub, steel, hx + 18.2, hy + 24.2, hz + 15, 0.65, 13.0, 1.2, 10)
  louverFacade(hub, hx - 16.0, hy + 5.8, hz + 21, 13.0, 9.6, 19, gold)
  box(hub, ink, hx - 16.0, hy + 4.6, hz + 11.2, 9.2, 6.6, 0.6)
  box(hub, cyan, hx - 16.0, hy + 8.1, hz + 11.0, 9.6, 0.45, 0.45)

  // Grounded Harbor Approach Mooring Pylons (reach seabed y=-12!) & Breakwater Gates framing Canyon mouth
  for (const [px, pz] of [[-32, 46], [32, 46], [-42, 96], [42, 96]]) {
    cyl(hub, steel, px, 2.0, pz, 1.9, 28, 3.0, 10)
    cyl(hub, ink, px, 15.2, pz, 3.4, 1.8, 2.4, 10)
    box(hub, gold, px, 16.6, pz, 4.6, 0.6, 4.6)
    cyl(hub, cyan, px, 19.4, pz, 0.55, 4.8, 0.3, 8)
  }
  // Grand South Canyon Sea-Gate Monumental Twin-Pylon Portal (84m wide, 72m clear airspace — ZERO flight obstruction!)
  for (const side of [-1, 1]) {
    box(hub, concrete, side * 44, 1.5, 28, 20, 22, 18)
    box(hub, ink, side * 44, 12.8, 28, 20.8, 0.9, 18.8)
    box(hub, gold, side * 44, 13.4, 28, 18.5, 0.35, 16.5)
    // Towering twin Sea-Gate Portal Pylons framing Canyon Entrance at x = ±42, z = 24 (open sky up to y=72m!)
    box(hub, steel, side * 42, 40, 24, 6.2, 58, 7.2)
    box(hub, crimson, side * 42, 62, 24, 7.0, 4.2, 7.8)
    box(hub, cyan, side * 38.6, 36, 24, 0.85, 42, 1.4)
    cyl(hub, cyan, side * 42, 72.5, 24, 0.85, 7.5, 0.45, 8)
  }
  // High-altitude Sky-Bridge Sign Archway at y = 74m (well above Motherport flight deck y=49m!)
  box(hub, darkSteel, 0, 74.5, 24, 86, 2.8, 3.8)
  box(hub, gold, 0, 72.9, 24, 72, 0.45, 4.4)
  box(hub, cyan, 0, 74.5, 26.1, 56, 0.65, 0.35)

  // Illuminated South Bay Flight-Check Guidance Pylons (wide 46m clear runway from Motherport Bow z=126 -> z=78 -> Canyon Gate!)
  for (const [gz, gy, gw] of [[126, 40, 46], [78, 28, 48]]) {
    for (const s of [-1, 1]) {
      cyl(hub, steel, s * (gw * 0.5), gy * 0.5 - 4, gz, 0.95, gy + 10, 1.45, 8)
      box(hub, cyan, s * (gw * 0.5), gy, gz, 1.1, 8.5, 1.1)
      box(hub, gold, s * (gw * 0.5), gy + 5.2, gz, 2.2, 0.7, 2.2)
    }
  }
  // Channel Marker Buoys lining the calm South Harbor training waters (z = 260 -> 45)
  for (const [bx, bz] of [[-52, 248], [52, 248], [-58, 180], [58, 180], [-46, 118], [46, 118], [-44, 62], [44, 62]]) {
    cyl(hub, crimson, bx, 0.8, bz, 1.4, 2.4, 1.9, 8)
    cyl(hub, white, bx, 2.4, bz, 0.85, 1.4, 1.1, 8)
    cyl(hub, gold, bx, 3.8, bz, 0.38, 1.2, 0.38, 8)
  }

  // Allied Escort Frigate "海燕号" anchored peacefully off Motherport Port Bow (-86, 2, 248)
  const fx = -86, fz = 248
  box(hub, steel, fx, 1.6, fz, 13.5, 5.2, 46)
  box(hub, darkSteel, fx, 1.2, fz - 27, 9.2, 4.6, 11)
  box(hub, white, fx, 6.2, fz + 4, 8.6, 5.4, 16)
  box(hub, cyan, fx, 7.6, fz - 4.2, 7.2, 1.1, 0.4)
  box(hub, crimson, fx, 4.4, fz - 16, 4.2, 1.6, 4.8)
  cyl(hub, ink, fx, 12.2, fz + 6, 0.4, 7.8, 0.7, 8)
  box(hub, gold, fx, 14.8, fz + 6, 5.8, 0.45, 0.6)

  // Southern Harbor Radar Outpost & Drydock Pier expanding South Opening Vista (z = +320..+365)
  const sRadY = max(6, terrainHeight(-158, 332)) + 1.0
  box(hub, concrete, -158, sRadY - 6, 332, 26, 16, 24)
  louverFacade(hub, -158, sRadY + 6.5, 332, 16, 11, 14, steel)
  cyl(hub, white, -158, sRadY + 14.5, 332, 5.2, 4.2, 5.8, 12)
  cyl(hub, cyan, -158, sRadY + 19.2, 332, 0.65, 5.5, 0.35, 8)

  coastalLighthouse(hub, -215, 225)
  coastalLighthouse(hub, 180, 265)
  batchGroup(hub)

  // Animated Carrier Bridge Radar Bar
  const carrierRadar = group(scene, hx + 18.2, hy + 30.8, hz + 15)
  box(carrierRadar, gold, 0, 0, 0, 10.6, 1.4, 0.65)
  box(carrierRadar, ink, 0, 0, -0.35, 10.0, 0.6, 0.4)
  batchGroup(carrierRadar)
  radars.push({ o: carrierRadar, speed: 1.45 })

  // Coastal Sea Stacks & Southern Horizon Islands framing the Expanded South Bay!
  slab(-96, 205, -12, 30, 15, 13, 1, 2)
  slab(108, 222, -12, 34, 17, 14, 1, 2)
  slab(-162, 326, -12, 54, 24, 48, 1, 2)
  slab(158, 342, -12, 46, 20, 42, 1, 2)
  flushRock()

  // ============================================================================
  // CONNECTING ARTERIES: Grounded East Viaduct, West Aqueduct & Highland Outposts
  // ============================================================================
  const arteries = group(scene)
  // East Spillway Viaduct: Anchored into Canyon Cliff (x=28) -> Shipyard Quay (x=252)
  trussSpan(arteries, 28, 16, -96, 118, 16, -110, 3.8, 6.6, true)
  trussSpan(arteries, 138, 16, -113, 254, 11.5, -128, 3.8, 6.6, true) // Anchors right into Shipyard West Quay!
  // Deliberately collapsed central bridge girder tilting cleanly into water (explains jump gap!)
  const collapsed = group(arteries, 127, 8.5, -111.5)
  collapsed.rotation.set(0.06, -0.15, -0.58)
  box(collapsed, concrete, 0, 0, 0, 18, 0.8, 6.2)
  box(collapsed, ink, 0, -1.2, 2.8, 18, 1.6, 0.4)
  box(collapsed, ink, 0, -1.2, -2.8, 18, 1.6, 0.4)
  for (const [px, pz] of [[52, -100], [92, -106], [156, -116], [198, -122], [238, -126]]) {
    // Piers sink all the way to seabed y = -12!
    box(arteries, concrete, px, 1.5, pz, 4.0, 27, 8.0)
    box(arteries, ink, px, 14.2, pz, 4.6, 1.2, 8.6)
    box(arteries, gold, px, 2.2, pz, 4.3, 0.8, 8.3)
  }
  for (const [ax, az] of [[72, -103], [177, -119]]) {
    const ag = group(arteries, ax, 8.2, az); ag.rotation.y = -0.155
    for (let k = -4; k <= 4; k++) {
      const u = k / 4, xPos = u * 18, yArch = 5.4 - u * u * 5.2
      for (const sz of [-2.9, 2.9]) {
        const seg = box(ag, ink, xPos, yArch, sz, 4.6, 0.72, 0.52)
        seg.rotation.z = -u * 0.55
        if (k % 2 === 0) box(ag, steel, xPos, (yArch + 6.4) * 0.5, sz, 0.34, max(0.8, 6.4 - yArch), 0.34)
      }
    }
  }
  // West Ore-Conveyor Aqueduct: Canyon Cliff (-28, 17.5, -116) -> Grounded Quarry Station (-242, 18, -152)
  trussSpan(arteries, -28, 17.5, -116, -242, 18.0, -152, 3.6, 5.6, true)
  for (const [px, pz] of [[-62, -122], [-112, -130], [-162, -138], [-210, -146]]) {
    box(arteries, slate, px, 2.5, pz, 3.8, 29, 7.2)
    box(arteries, ink, px, 16.5, pz, 4.4, 1.2, 7.8)
  }
  // Strictly Grounded Highland Outposts across all mountain ridges
  highlandOutpost(arteries, 152, -252, gold)
  highlandOutpost(arteries, -152, -262, crimson)
  highlandOutpost(arteries, 238, -365, gold)
  highlandOutpost(arteries, -238, -385, cyan)
  highlandOutpost(arteries, 182, -520, crimson)
  highlandOutpost(arteries, -182, -520, gold)
  batchGroup(arteries)

  // ============================================================================
  // SECTOR 02: SUNKEN SHIPYARD COVE (沉没船坞) at (290, 0, -145)
  // ============================================================================
  const shipyard = group(scene)
  const sx = 290, sz = -145
  // Solid Seabed-Anchored Concrete Quays (y=-12 to y=7.5!)
  box(shipyard, concrete, sx, -2.2, sz + 34, 78, 19.5, 16)
  box(shipyard, concrete, sx, -2.2, sz - 42, 78, 19.5, 16)
  box(shipyard, concrete, sx + 38, -1.6, sz - 4, 18, 21.0, 92)
  for (const qz of [sz + 34, sz - 42]) {
    box(shipyard, gold, sx, 7.6, qz + (qz < sz ? 6.8 : -6.8), 76, 0.18, 1.2)
    railing(shipyard, sx - 36, qz + (qz < sz ? -7.2 : 7.2), sx + 36, qz + (qz < sz ? -7.2 : 7.2), 7.5)
    for (let k = -2; k <= 2; k++) {
      box(shipyard, ink, sx + k * 14, 4.2, qz + (qz < sz ? 8.1 : -8.1), 1.5, 6.8, 0.5)
    }
  }
  louverFacade(shipyard, sx + 38, 13.6, sz + 24, 13, 9.6, 18, gold)
  louverFacade(shipyard, sx + 38, 14.6, sz - 24, 15, 11.8, 18, crimson)
  // Dedicated Grounded Relay Control Pedestal Tower on East Quay for relay_shipyard at (328, 27.6, -148)
  box(shipyard, concrete, 328, 15.0, -148, 11.5, 13.5, 11.5)
  box(shipyard, ink, 328, 22.0, -148, 12.2, 0.9, 12.2)
  cyl(shipyard, slate, 328, 24.0, -148, 4.4, 3.2, 5.4, 12)
  cyl(shipyard, gold, 328, 25.7, -148, 3.8, 0.35, 3.8, 12)

  // Detailed Half-Sunk Armored Freighter Hull (tapered prow, hull ribs, cranes, bridge!)
  const freighter = group(shipyard, sx - 6, 3.6, sz - 4)
  freighter.rotation.set(0.05, 0.24, -0.10)
  box(freighter, rust, 0, -1.5, 0, 16, 13.0, 46)
  box(freighter, rust, 0, -1.2, -26, 11, 12.2, 10) // Tapered bow
  box(freighter, rust, 0, -0.8, -32, 6, 11.4, 5)
  box(freighter, ink, 0, 5.2, -2, 16.6, 1.1, 52)
  box(freighter, slate, 0, 5.9, -10, 11.4, 1.5, 20) // Cargo hold hatch
  box(freighter, gold, 0, 6.8, -10, 10.6, 0.35, 1.2)
  box(freighter, white, 0, 9.5, 14, 13.4, 7.8, 13) // Stern bridge superstructure
  box(freighter, cyan, 0, 11.3, 7.4, 10.4, 1.6, 0.35)
  cyl(freighter, crimson, -2.5, 15.2, 17, 1.4, 5.4, 1.6, 10)
  cyl(freighter, ink, -2.5, 18.2, 17, 1.45, 0.9, 1.45, 10)
  cyl(freighter, steel, 2.8, 15.6, 16, 0.35, 9.0, 0.55, 8)
  // Shipping Containers
  const cCols = [crimson, gold, steel, rust, 0x37728c]
  for (let i = 0; i < 14; i++) {
    const cx = sx - 28 + (i % 5) * 12.2, cz = i < 7 ? sz + 34 : sz - 42
    const cy = 9.4 + (i % 3 === 0 ? 3.7 : 0)
    cargoContainer(shipyard, cx, cy, cz, (i % 2) * 0.06, cCols[i % cCols.length])
  }
  // 3 Articulated Lattice Gantry Cranes (clear of Relay Pedestal!)
  gantryCrane(shipyard, sx - 16, 7.5, sz + 34, 0.15)
  gantryCrane(shipyard, sx + 12, 7.5, sz + 34, -0.18)
  gantryCrane(shipyard, sx + 4, 7.5, sz - 42, 2.85)
  // Grounded East Cove Cliff Drainage Waterfall (embedded cleanly into x=395 cliff face!)
  waterfallSheet(shipyard, 390, sz, 32, 16, -PI / 2, 15.5, true)
  batchGroup(shipyard)

  // ============================================================================
  // SECTOR 03: CRYSTAL QUARRY CALDERA (晶簇矿坑) at (-295, 0, -165)
  // ZERO floating cyan neon planks! Grounded facility + rock arch secret vault!
  // ============================================================================
  const quarry = group(scene)
  const qx = -295, qz = -165
  // Stratified inner crystal islands & central relay plateau anchored deeply into lake bed (y=-12!)
  slab(-308, -188, -12, 44, 18, 16, 2, 1) // Central Relay Island (top y=32!)
  slab(-268, -136, -12, 23, 13, 12, 1, 1)
  slab(-326, -175, -12, 25, 14, 13, 1, 1)
  slab(-288, -212, -12, 32, 14, 13, 1, 1)
  slab(-342, -128, -12, 24, 12, 11, 1, 1)
  // Natural Quarry Rock Arch Secret Vault on NW bench (-344, -206)
  stoneArch(-344, -206, 28, 22, 7.5, 0.55, 4)
  flushRock()

  // Grounded Quarry Ore-Processing Station (foundation sinks to seabed y=-12!)
  box(quarry, concrete, -252, 1.5, -158, 18, 27, 16)
  box(quarry, ink, -252, 15.2, -158, 18.8, 0.8, 16.8)
  louverFacade(quarry, -252, 20.6, -158, 14, 10.4, 13, gold)
  // Grounded Relay Concrete Pad atop Central Caldera Island (-308, 32.5, -188)
  cyl(quarry, concrete, -308, 29.0, -188, 7.2, 7.2, 8.6, 12)
  cyl(quarry, gold, -308, 32.6, -188, 6.2, 0.35, 6.2, 12)
  // Truss walkway connecting Ore Station -> Central Relay Island
  trussSpan(quarry, -256, 19.5, -162, -303, 31.8, -186, 2.8, 4.2, true)
  // Grounded Industrial Mining Floodlight Towers seated squarely on the crystal islands
  for (const [fx, fy, fz] of [[-266, 11, -136], [-326, 13, -175], [-288, 20, -212]]) {
    box(quarry, concrete, fx, fy - 1.5, fz, 3.6, 5.0, 3.6)
    cyl(quarry, steel, fx, fy + 6.5, fz, 0.45, 13, 0.72, 8)
    box(quarry, ink, fx, fy + 13.4, fz, 3.8, 1.4, 1.2)
    box(quarry, cyan, fx, fy + 13.4, fz + 0.65, 3.2, 0.9, 0.2)
  }
  // Grounded Quarry Terrace Waterfall (embedded cleanly into real West Caldera terrace at x=-364!)
  waterfallSheet(quarry, -363, -168, 21, 15, PI / 2, 14.0, true)
  batchGroup(quarry)

  // ============================================================================
  // SECTOR 04: WINDSPIRE ALPINE RIDGE (凌风古脊 · 100% Grounded Suspension Sky-Bridge!)
  // Replaces ALL floating islands & floating Lego arches with a jaw-dropping alpine bridge + wind farm!
  // ============================================================================
  const skyline = group(scene)
  const wz = -372, wy = 104
  // Twin Massive Concrete Bridge Anchor Bastions sunk 28m deep into the twin 102m mountain peaks!
  for (const side of [-1, 1]) {
    const px = side * 140
    box(skyline, concrete, px, wy - 13, wz, 28, 30, 26)
    box(skyline, ink, px, wy + 2.2, wz, 29, 1.1, 27)
    box(skyline, gold, px, wy + 2.8, wz, 26, 0.35, 24)
    louverFacade(skyline, px + side * 6, wy + 7.5, wz - 6, 11, 9.6, 11, cyan)
    // Towering Suspension Bridge H-Pylons at x = ±82 (deep rock foundations reaching canyon walls!)
    const tx = side * 82
    const tGround = max(-10, terrainHeight(tx, wz)) - 12
    const colH = (wy + 42) - tGround
    for (const tz of [-6.5, 6.5]) {
      box(skyline, concrete, tx, tGround + colH * 0.5, wz + tz, 5.2, colH, 4.6)
      box(skyline, ink, tx, wy + 22, wz + tz, 5.8, 1.6, 5.2)
      box(skyline, crimson, tx, wy + 40, wz + tz, 5.8, 4.2, 5.2)
    }
    // Cross-bracing portal beams between H-pylon legs
    box(skyline, slate, tx, wy + 36, wz, 4.2, 3.4, 15)
    box(skyline, gold, tx, wy + 20, wz, 3.6, 2.2, 14)
    box(skyline, slate, tx, wy - 14, wz, 4.2, 3.0, 15)
  }
  // Monumental 280m High-Altitude Steel Truss Sky-Bridge Deck spanning the entire canyon!
  trussSpan(skyline, -138, wy - 1.2, wz, 138, wy - 1.2, wz, 4.6, 11.2, true)
  // Central Observation Relay Platform on the Sky-Bridge (hosts relay_skyline at (0, 111.8, -372)!)
  cyl(skyline, concrete, 0, wy + 2.4, wz, 15.5, 3.6, 13.5, 16)
  cyl(skyline, ink, 0, wy + 4.4, wz, 14.0, 0.8, 14.0, 16)
  cyl(skyline, gold, 0, wy + 5.0, wz, 9.5, 0.4, 9.5, 16)
  box(skyline, slate, 0, wy + 7.4, wz, 7.6, 4.8, 7.6)
  box(skyline, cyan, 0, wy + 9.8, wz, 6.0, 0.35, 6.0)
  // Sweeping Catenary Suspension Cables & Vertical Suspender Hangers (continuous grounded engineering!)
  const cableSegs = 24
  for (const sz of [-6.2, 6.2]) {
    for (let i = 0; i < cableSegs; i++) {
      const u0 = i / cableSegs, u1 = (i + 1) / cableSegs
      const x0 = -82 + u0 * 164, x1 = -82 + u1 * 164
      const n0 = (u0 - 0.5) * 2, n1 = (u1 - 0.5) * 2
      const y0 = wy + 8.5 + n0 * n0 * 32, y1 = wy + 8.5 + n1 * n1 * 32
      const segLen = hypot(x1 - x0, y1 - y0)
      const cSeg = box(skyline, ink, (x0 + x1) * 0.5, (y0 + y1) * 0.5, wz + sz, segLen + 0.4, 0.68, 0.68)
      cSeg.rotation.z = atan2(y1 - y0, x1 - x0)
      if (i > 0 && i % 2 === 0) {
        const dropH = y0 - (wy + 1.5)
        box(skyline, steel, x0, wy + 1.5 + dropH * 0.5, wz + sz, 0.24, dropH, 0.24)
      }
    }
    // Backstay anchor cables from H-Pylons (±82) down to Peak Anchor Bastions (±140)
    for (const side of [-1, 1]) {
      const ax0 = side * 82, ay0 = wy + 40.5, ax1 = side * 140, ay1 = wy + 2.5
      const bLen = hypot(ax1 - ax0, ay1 - ay0)
      const bCab = box(skyline, ink, (ax0 + ax1) * 0.5, (ay0 + ay1) * 0.5, wz + sz, bLen, 0.72, 0.72)
      bCab.rotation.z = atan2(ay1 - ay0, ax1 - ax0)
    }
  }
  batchGroup(skyline)

  // 4 Giant Animated Spinning Wind Turbines anchored solidly on the Alpine Ridges!
  windTurbine(-172, -346, 42, 0.35)
  windTurbine(172, -346, 42, -0.35)
  windTurbine(-162, -418, 46, 0.18)
  windTurbine(162, -418, 46, -0.18)

  // ============================================================================
  // SECTOR 05: CRIMSON ARCH REEF (绯红峡礁 · NEW Southeast Sea-Arch Archipelago!)
  // ============================================================================
  const reef = group(scene)
  // 3 Dramatic Grounded Natural Stone Sea-Arches rising out of the turquoise bay!
  stoneArch(235, 140, 34, 18, 7.2, 0.38, -12)
  stoneArch(290, 172, 36, 20, 7.6, -0.52, -12)
  stoneArch(332, 118, 32, 18, 6.8, 0.92, -12)
  // Rocky shoal holding the sunken destroyer wreck + karst sea pillars
  slab(278, 198, -12, 15, 22, 14, 1, 1)
  slab(210, 192, -12, 24, 11, 10, 1, 2)
  slab(348, 168, -12, 28, 12, 11, 1, 2)
  flushRock()

  // Sunken Naval Destroyer Wreck stranded dramatically on the rocky reef shoal (278, 198)!
  const wreck = group(reef, 278, 4.2, 198)
  wreck.rotation.set(-0.08, -0.62, 0.18)
  box(wreck, slate, 0, -1.8, 0, 13, 10, 56)
  box(wreck, darkSteel, 0, -1.2, -33, 8.5, 9.2, 14) // Sharp destroyer bow
  box(wreck, darkSteel, 0, -0.8, -42, 4.2, 8.6, 8)
  box(wreck, ink, 0, 3.6, -4, 13.6, 0.9, 60)
  box(wreck, rust, 0, 4.4, -22, 4.6, 2.8, 5.2) // Forward naval gun turret
  cyl(wreck, ink, 0, 5.0, -28, 0.32, 9.5, 0.42, 8).rotation.x = PI / 2 - 0.18
  box(wreck, white, 0, 8.2, 6, 9.8, 8.4, 14) // Armored command bridge
  box(wreck, crimson, 0, 10.2, 1.2, 8.6, 1.4, 0.4)
  cyl(wreck, steel, 0, 16.5, 8, 0.45, 11, 0.85, 8) // Broken radar mast
  box(wreck, gold, 0, 19.5, 8, 6.2, 0.9, 0.45).rotation.z = 0.25

  // Grounded Coastal Radar Fort on SE Headland (375, 195)
  const reefFortY = highlandOutpost(reef, 375, 195, crimson)
  batchGroup(reef)

  // ============================================================================
  // SECTOR 06: TWIN-FALLS HIGHLAND BASIN (幽谷瀑布群 · NEW Southwest Alpine Lake & Ruins!)
  // ============================================================================
  const highland = group(scene)
  // Elevated Shimmering Mountain Lake Surface Mesh at y = 38.5m (tightly nested inside natural bowl!)
  const lakeGeo = new T.CircleGeometry(43, 28)
  lakeGeo.rotateX(-PI / 2)
  const lakeMat = new T.ShaderMaterial({
    uniforms: { t: time },
    vertexShader: `varying vec3 vWp; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWp = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform float t; varying vec3 vWp;
      void main(){
        float w1 = sin(vWp.x * 0.45 + t * 1.8) * cos(vWp.z * 0.42 - t * 1.4);
        float w2 = sin((vWp.x - vWp.z) * 0.9 + t * 2.5);
        float spec = smoothstep(0.62, 0.95, 0.5 + 0.35 * w1 + 0.25 * w2);
        vec3 col = mix(vec3(0.06, 0.48, 0.56), vec3(0.16, 0.78, 0.76), 0.5 + 0.5 * w1);
        col += vec3(0.95, 0.86, 0.65) * spec * 0.55;
        float rim = smoothstep(34.0, 42.5, length(vWp.xz - vec2(-252.0, 135.0)));
        col = mix(col, vec3(0.84, 0.98, 0.96), rim * 0.65);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const highLake = add(scene, new T.Mesh(lakeGeo, lakeMat), -252, 38.5, 135)
  highLake.layers.set(1)

  // Central Sanctuary Islet rising cleanly from the Highland Lake bed (y=32 -> y=40.5)
  slab(-252, 135, 31, 9.5, 14, 13, 1, 1)
  flushRock()

  // Ancient Grounded Hydro-Sanctuary Ruins around the Highland Lake
  for (let k = 0; k < 6; k++) {
    const a = k * PI / 3 + 0.2
    const rx = -252 + cos(a) * 10.2, rz = 135 + sin(a) * 10.2
    box(highland, concrete, rx, 44.5, rz, 2.2, 11, 2.2)
    box(highland, gold, rx, 50.2, rz, 2.7, 0.8, 2.7)
    if (k % 2 === 0) box(highland, cyan, rx, 48.0, rz, 2.35, 1.1, 2.35)
  }
  highlandOutpost(highland, -292, 138, cyan)
  // Twin Roaring Waterfalls pouring directly from the 38.5m Highland Lake rim down into South Bay!
  waterfallSheet(highland, -174, 118, 38.5, 14, PI / 2, 15.0, true)
  waterfallSheet(highland, -174, 152, 38.5, 14, PI / 2, 15.0, true)
  batchGroup(highland)

  // ============================================================================
  // SECTOR 07: ORBITAL CITADEL GRAND DAM (北境巨坝要塞) at (0, 0, -645)
  // 100% Grounded Curved Hydroelectric Fortress + Elevated Reservoir + Flush Spillways!
  // ============================================================================
  const citadel = group(scene)
  const cz = -645
  // Elevated Northern Alpine Reservoir Lake held cleanly behind the curved Grand Dam (y = 26.2m!)
  const resGeo = new T.PlaneGeometry(216, 194)
  resGeo.rotateX(-PI / 2)
  const resLake = add(scene, new T.Mesh(resGeo, lakeMat), 0, 26.2, -768)
  resLake.layers.set(1)

  // 7-Segment Curved Brutalist Concrete Arc Dam (all segments deeply rooted to y=-12, zero buried!)
  const arcR = 230, arcCenterZ = cz + arcR - 14
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.145
    const dx = sin(a) * arcR, dz = arcCenterZ - cos(a) * arcR
    const seg = group(citadel, dx, 0, dz)
    seg.rotation.y = -a
    // Solid dam monolith reaching y = -12 to y = 32!
    box(seg, concrete, 0, 10.0, 0, 36.2, 44, 28)
    box(seg, ink, 0, 32.4, 0, 36.8, 1.4, 29)
    box(seg, gold, 0, 33.3, 13.2, 35.0, 0.5, 1.8)
    railing(seg, -17, 13.8, 17, 13.8, 33.3)
    const pier = box(seg, slate, 0, 9.5, 16.0, 7.6, 44, 13.5)
    pier.rotation.x = 0.22
    box(seg, ink, 0, 30.8, 20.0, 8.2, 2.0, 11.8)
    // Recessed Spillway Sluice Gate Hoods on segments -1 and +1!
    if (i === -1 || i === 1) {
      box(seg, darkSteel, 0, 27.6, 14.8, 18.5, 4.6, 4.2)
      box(seg, gold, 0, 30.2, 16.2, 19.2, 0.8, 1.6)
    }
    if (i === -3 || i === 3) {
      // Flanking Dam Fortress Watchtowers cleanly exposed above mountain shoulders
      louverFacade(seg, i < 0 ? -8 : 8, 43, -2, 16, 20, 16, crimson)
      cyl(seg, steel, i < 0 ? -8 : 8, 58, -2, 0.8, 14, 1.3, 8)
      box(seg, gold, i < 0 ? -8 : 8, 63, -2, 8.5, 1.4, 0.7)
    }
  }
  // Twin Roaring Dam Spillway Waterfalls — FLUSH inside the Dam's recessed sluice gates!
  waterfallSheet(citadel, -34, cz - 1, 26.2, 15, 0.14, 12.5, false)
  waterfallSheet(citadel,  34, cz - 1, 26.2, 15, -0.14, 12.5, false)

  // Grounded Central Reactor Dais (massive concrete foundation shaft reaching down to y=-10!)
  cyl(citadel, concrete, 0, 11.0, cz - 26, 36, 44, 42, 16)
  cyl(citadel, slate, 0, 34.4, cz - 26, 34, 4.2, 38, 16)
  cyl(citadel, ink, 0, 36.8, cz - 26, 27, 1.4, 29, 16)
  cyl(citadel, gold, 0, 37.7, cz - 26, 18, 0.55, 18, 16)
  cyl(citadel, cyan, 0, 38.1, cz - 26, 7.5, 0.55, 7.5, 12)

  // Twin Colossal 88m Angled Orbital Railgun Accelerator Towers — solidly rooted on heavy concrete pedestals!
  for (const s of [-1, 1]) {
    box(citadel, concrete, s * 28, 16, cz - 38, 20, 38, 22)
    box(citadel, ink, s * 28, 35.5, cz - 38, 21, 1.4, 23)
    const tower = group(citadel, s * 28, 75, cz - 38)
    tower.rotation.set(0.24, 0, -s * 0.12)
    box(tower, slate, 0, 0, 0, 11.0, 86, 13.4)
    box(tower, ink, 0, 0, 7.0, 6.8, 84, 1.4)
    box(tower, crimson, s * 5.7, 10, 0, 1.5, 50, 9.0)
    box(tower, cyan, -s * 5.6, 5, 0, 1.0, 68, 2.6)
    for (let k = -3; k <= 3; k++) {
      box(tower, gold, 0, k * 11.5, 0, 13.2, 2.1, 15.6)
      box(tower, ink, 0, k * 11.5 + 5.7, 0, 11.8, 0.85, 14.2)
    }
    // Flanking Powerhouse Generator Bastions seated squarely on the dam promenade!
    louverFacade(citadel, s * 62, 41.5, cz - 8, 15, 16, 15, crimson)
  }
  batchGroup(citadel)

  // ============================================================================
  // COMPLEX ORGANIC & MULTI-TIERED WATERSHED MEGASTRUCTURES
  // (Spiral Observation Spire, Tilted Megastructure Ring-Tunnels, Curved Aqueduct
  //  Viaduct, North Gorge Double-Decker Fly-Through Tunnel & 18 Karst Sea-Stacks!)
  // ============================================================================
  const complexArch = group(scene)
  const rockDark = 0x4b424e, rockWarm = 0x7c5c52, rockMoss = 0x3f5e48

  // 1) Colossal 118m Helical Spiral Observation Spire ("苍穹螺旋塔") at East Canyon Rim (112, -232)
  {
    const sx = 112, sz = -232
    const sBase = max(6, terrainHeight(sx, sz))
    const sBot = min(sBase, footprintMinY(sx, sz, 18)) - 12
    const spineH = 98
    // Central foundation shaft + glowing cyan vertical lift core
    cyl(complexArch, concrete, sx, sBot + (sBase - sBot + spineH) * 0.5, sz, 6.2, (sBase - sBot) + spineH, 9.5, 10)
    cyl(complexArch, cyan, sx, sBase + spineH * 0.5, sz, 2.4, spineH - 4, 2.4, 8)
    // 4 Sweeping Diagonal Buttress Legs anchored deep below terrain!
    for (let k = 0; k < 4; k++) {
      const a = k * PI * 0.5 + 0.42
      const leg = group(complexArch, sx + cos(a) * 14, sBase + 12, sz + sin(a) * 14)
      leg.rotation.set(0, -a, 0.34)
      box(leg, slate, 0, 0, 0, 4.4, 56, 5.2)
      box(leg, gold, 0, 12, 2.8, 1.4, 26, 0.9)
    }
    // True 3D Helical Spiral Sky-Ramp coiling 420° up the tower!
    const steps = 28
    for (let i = 0; i < steps; i++) {
      const u = i / steps
      const ang = u * PI * 2.35
      const rad = 14.5 - u * 3.5
      const ry = sBase + 14 + u * (spineH - 18)
      const seg = group(complexArch, sx + cos(ang) * rad, ry, sz + sin(ang) * rad)
      seg.rotation.y = -ang
      box(seg, concrete, 0, 0, 0, 5.4, 1.2, 6.8)
      box(seg, i % 4 === 0 ? gold : ink, 2.6, 0.85, 0, 0.55, 1.1, 6.6)
      if (i % 3 === 0) box(seg, slate, -rad * 0.48, -0.6, 0, rad * 0.88, 1.1, 1.6)
    }
    // 3 Offset Cantilevered Circular Observation Rings + Rotating Radar Crown
    for (const [ry, rr, col] of [[sBase + 38, 19, slate], [sBase + 66, 16, darkSteel], [sBase + spineH, 21, concrete]]) {
      cyl(complexArch, col, sx, ry, sz, rr, 2.4, rr * 0.92, 14)
      cyl(complexArch, gold, sx, ry + 1.4, sz, rr * 1.02, 0.45, rr * 1.02, 14)
    }
    const spireRad = group(scene, sx, sBase + spineH + 6, sz)
    cyl(spireRad, slate, 0, 0, 0, 1.4, 10, 1.8, 8)
    box(spireRad, white, 0, 5.5, 0, 20, 2.8, 1.2)
    box(spireRad, crimson, 0, 5.5, 0.8, 18, 0.9, 0.5)
    radars.push({ o: spireRad, speed: 0.72 })
  }

  // 2) Giant Tilted Shattered Megastructure Ring-Tunnels & Diagonal Ribs spanning key flight corridors!
  function buildMegastructureArch(cx, cz, radius, yawAng, tiltZ, archY, accentHex = gold) {
    const g = group(complexArch, cx, archY, cz)
    g.rotation.set(0, yawAng, tiltZ)
    const segs = 14
    for (let i = 0; i <= segs; i++) {
      const a = -0.22 + (i / segs) * (PI + 0.44) // extends deeply below water/cliff on both ends!
      const px = cos(a) * radius, py = sin(a) * radius
      const rib = group(g, px, py, 0)
      rib.rotation.z = a - PI * 0.5
      box(rib, slate, 0, 0, 0, 10.5, 4.6, 8.8)
      box(rib, ink, 0, 2.4, 0, 9.6, 0.9, 9.2)
      if (i % 2 === 0) box(rib, accentHex, 0, -2.4, 0, 8.2, 0.7, 9.4)
      if (i >= 4 && i <= 10) box(rib, cyan, 0, -2.5, 4.5, 5.2, 0.45, 0.55)
    }
    // Suspended catwalk truss beneath crown
    box(g, darkSteel, 0, radius - 5.2, 0, radius * 0.72, 1.2, 4.2)
  }
  buildMegastructureArch(0, -124, 42, 0.28, 0.14, 4, gold)       // Central Canyon Diagonal Megastructure Rib 1
  buildMegastructureArch(0, -278, 46, -0.34, -0.12, 6, crimson)  // Central Canyon Diagonal Megastructure Rib 2
  buildMegastructureArch(142, -104, 38, 1.38, 0.16, 4, gold)     // East Fjord Sweeping Conduit Arch
  buildMegastructureArch(-142, -138, 38, -1.32, -0.15, 5, cyan)  // West Gorge Sweeping Conduit Arch

  // 3) North Gorge Double-Decker Armored Fly-Through Tunnel Portal ("巨坝前哨穿山隧道") at z = -518!
  {
    const tx = 0, tz = -518
    // Massive left/right angled concrete bastion abutments rooted deep into canyon walls
    for (const s of [-1, 1]) {
      box(complexArch, concrete, s * 46, 18, tz, 46, 58, 34)
      box(complexArch, slate, s * 25, 20, tz, 10, 52, 36)
      box(complexArch, gold, s * 20.2, 16, tz + 17.5, 1.4, 24, 1.2)
      box(complexArch, cyan, s * 20.2, 16, tz - 17.5, 1.4, 24, 1.2)
      // Sloped upper fort towers flanking the fly-through bore
      louverFacade(complexArch, s * 36, 52, tz, 18, 18, 22, crimson)
    }
    // Huge double-decker tunnel roof & upper highway viaduct (leaves a wide 40m × 28m fly-through bore!)
    box(complexArch, concrete, 0, 34, tz, 96, 10, 34)
    box(complexArch, ink, 0, 39.6, tz, 98, 1.4, 35)
    box(complexArch, gold, 0, 29.2, tz + 17.2, 42, 1.4, 1.4)
    box(complexArch, cyan, 0, 29.2, tz - 17.2, 42, 1.4, 1.4)
    // Diagonal steel overhead truss frame atop tunnel highway
    for (const dx of [-26, 0, 26]) {
      const arch = group(complexArch, dx, 48, tz)
      box(arch, darkSteel, 0, 6, 0, 3.2, 2.8, 34)
      box(arch, slate, 0, 0, 15.5, 3.0, 14, 3.0)
      box(arch, slate, 0, 0, -15.5, 3.0, 14, 3.0)
    }
  }

  // 4) Curved 7-Arch Ancient Hydro-Aqueduct Viaduct spanning the West Tributary Gorge!
  {
    const aCount = 7
    for (let i = 0; i < aCount; i++) {
      const u = i / (aCount - 1)
      const ax = -92 - u * 116
      const az = -92 - u * 64 + sin(u * PI) * 26
      const nextU = (i + 1) / (aCount - 1)
      const nx = -92 - nextU * 116
      const nz = -92 - nextU * 64 + sin(nextU * PI) * 26
      const ang = atan2(nx - ax, nz - az)
      const topY = 44
      const g = group(complexArch, ax, 0, az)
      g.rotation.y = ang
      // Tapered stone-concrete aqueduct pier anchored deep below water/bedrock
      box(g, concrete, 0, topY * 0.5 - 6, 0, 6.2, topY + 12, 7.2)
      box(g, slate, 0, topY - 4, 0, 7.4, 3.5, 8.2)
      if (i < aCount - 1) {
        const span = hypot(nx - ax, nz - az)
        box(g, concrete, 0, topY, span * 0.5, 6.8, 4.6, span + 2.5)
        box(g, cyan, 0, topY + 2.5, span * 0.5, 3.2, 0.7, span + 1.5) // glowing elevated aqueduct water channel!
        box(g, ink, -3.5, topY + 2.6, span * 0.5, 0.8, 1.5, span + 1.5)
        box(g, ink,  3.5, topY + 2.6, span * 0.5, 0.8, 1.5, span + 1.5)
      }
    }
  }

  // 5) 18 Organic Natural Karst Sea-Stacks & Tilted Basalt Spires (breaking every flat horizon & boxy canyon!)
  const karstSpecs = [
    [-68, 88, 12, 42, 0.12], [78, 96, 14, 48, -0.14], [-96, 212, 16, 56, 0.16], [108, 224, 15, 52, -0.12],
    [-46, -54, 9, 34, 0.18], [48, -172, 10, 38, -0.16], [-48, -304, 11, 44, 0.14], [52, -430, 12, 48, -0.15],
    [186, -78, 11, 40, 0.14], [228, -188, 13, 46, -0.18], [352, -96, 14, 52, 0.12],
    [-188, -172, 11, 42, -0.15], [-238, -94, 12, 46, 0.16], [-348, -112, 14, 50, -0.12],
    [172, 168, 10, 36, 0.18], [346, 174, 13, 46, -0.14], [-68, -568, 14, 54, 0.15], [72, -578, 15, 58, -0.16],
  ]
  for (let i = 0; i < karstSpecs.length; i++) {
    const [kx, kz, r, h, tilt] = karstSpecs[i]
    const base = min(-10, terrainHeight(kx, kz) - 8)
    const totalH = h - base
    const spire = group(complexArch, kx, base + totalH * 0.5, kz)
    spire.rotation.set(tilt * 0.6, i * 1.15, tilt)
    cyl(spire, i % 2 ? rockWarm : rockDark, 0, 0, 0, r * 0.42, totalH, r * 1.15, 7)
    // Secondary shoulder outcrop + mossy crown cap for organic silhouette!
    cyl(spire, rockDark, r * 0.48, -totalH * 0.18, r * 0.25, r * 0.24, totalH * 0.58, r * 0.72, 6)
    cyl(spire, rockMoss, 0, totalH * 0.49, 0, r * 0.46, 2.2, r * 0.48, 7)
  }

  batchGroup(complexArch)

  // ============================================================================
  // GROUNDED THERMAL UPDRAFT VENT CHIMNEYS & ANIMATED WIND-STREAM COLUMNS
  // (Replaces floating cyan donuts with physical grounded exhaust vent towers!)
  // ============================================================================
  const updraftBaseGroup = group(scene)
  const updraftMeshes = []
  const windColMat = new T.ShaderMaterial({
    uniforms: { t: time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float t; varying vec2 vUv;
      void main(){
        float spiral = sin(vUv.x * 37.699 + vUv.y * 10.0 - t * 6.5);
        float streak = smoothstep(0.45, 0.92, spiral) * (0.55 + 0.45 * sin(vUv.y * 18.0 - t * 9.0));
        float env = sin(vUv.y * 3.14159) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        vec3 col = mix(vec3(0.28, 0.92, 1.0), vec3(1.0, 0.86, 0.52), vUv.y * 0.55);
        gl_FragColor = vec4(col, (streak * 0.48 + 0.08) * env);
      }
    `,
  })

  for (const u of UPDRAFT_VENTS) {
    const rawH = terrainHeight(u.x, u.z)
    const baseY = max(0.5, rawH)
    const botY = min(rawH, footprintMinY(u.x, u.z, 7)) - 5.0
    const plinthH = max(6, baseY - botY)
    // Grounded Industrial Hydro-Thermal Vent Tower
    cyl(updraftBaseGroup, concrete, u.x, baseY - plinthH * 0.5 + 1.5, u.z, 5.2, plinthH + 3, 6.8, 10)
    cyl(updraftBaseGroup, slate, u.x, baseY + 3.2, u.z, 4.4, 3.6, 5.2, 10)
    cyl(updraftBaseGroup, gold, u.x, baseY + 5.1, u.z, 4.8, 0.5, 4.8, 10)
    cyl(updraftBaseGroup, cyan, u.x, baseY + 5.2, u.z, 3.4, 0.4, 3.4, 10)

    const colH = max(36, u.topBoost - baseY)
    const colGeo = new T.CylinderGeometry(u.r * 0.62, 4.0, colH, 16, 1, true)
    colGeo.translate(0, colH * 0.5, 0)
    const colMesh = add(scene, new T.Mesh(colGeo, windColMat), u.x, baseY + 5.0, u.z)
    colMesh.layers.set(1)
    updraftMeshes.push({
      mesh: colMesh,
      x: u.x,
      z: u.z,
      minY: baseY + 3,
      maxY: baseY + colH + 8,
      r: u.r,
      boostY: u.boostY,
      cool: 0,
    })
  }
  batchGroup(updraftBaseGroup)

  // ============================================================================
  // 3 ASYMMETRIC OUTER FRONTIER LANDMARKS (2.4km Open World Set-Pieces!)
  // ============================================================================
  const frontierGroup = group(scene)
  // A. SECTOR 08 (East Archipelago 720, -260): 140m Tilted Orbital Dreadnought Wreck jutting from the sea!
  const dreadWreck = group(frontierGroup, 725, -4, -255)
  dreadWreck.rotation.set(0.32, -0.58, 0.24)
  box(dreadWreck, 0x263244, 0, 12, 0, 26, 22, 138, 0.45)
  box(dreadWreck, 0x3b4d63, 0, 25, -18, 18, 12, 74, 0.35)
  box(dreadWreck, 0x1d2736, 0, 38, -28, 12, 22, 24, 0.3) // Bridge superstructure
  for (const s of [-1, 1]) {
    box(dreadWreck, 0x2b394c, s * 16, 10, 8, 10, 14, 86, 0.3)
    box(dreadWreck, 0xff5a28, s * 14, 18, -32, 3.2, 3.2, 16, 0.15)
  }
  const wreckCore = add(dreadWreck, new T.Mesh(new T.CylinderGeometry(4.2, 4.2, 26, 12), new T.MeshBasicMaterial({ color: 0xff5e2a })), 0, 26, 22)
  wreckCore.layers.set(1)
  // Crimson beacon atop the leaning bow
  const wreckBeacon = add(dreadWreck, new T.Mesh(new T.SphereGeometry(2.6, 10, 8), new T.MeshBasicMaterial({ color: 0xff2b4a })), 0, 52, -28)
  wreckBeacon.layers.set(1)

  // B. SECTOR 09 (West Obsidian Badlands -690, -480): Deep-Space Radar Array & 3 Monolith Relay Pylons!
  const mesaCoords = [[-640, -345], [-790, -560], [-520, -645]]
  for (const [mx, mz] of mesaCoords) {
    const my = footprintMinY(mx, mz, 14) - 4
    box(frontierGroup, 0x222836, mx, my + 24, mz, 18, 48, 18, 0.35)
    box(frontierGroup, 0x384459, mx, my + 52, mz, 11, 20, 11, 0.25)
    const pylonCore = add(frontierGroup, new T.Mesh(new T.OctahedronGeometry(4.2, 0), new T.MeshBasicMaterial({ color: 0xff942e })), mx, my + 67, mz)
    pylonCore.layers.set(1)
    // Rotating radar dish atop mesa tower
    const rDish = group(frontierGroup, mx, my + 62, mz)
    box(rDish, 0xd8e2ec, 0, 0, 0, 18, 4.5, 2.2, 0.2)
    radars.push({ o: rDish, speed: 0.55 })
  }

  // Extra Archipelago Density (Sector 08 + East Strait Corridor): 3 Fly-Through Sea-Arches, Lighthouse, 2 Outposts, Cranes, Containers & 4 Wind Turbines!
  stoneArch(475, -185, 58, 34, 9.5, 0.35, -12)
  stoneArch(670, -110, 62, 38, 10.5, -0.45, -12)
  stoneArch(840, -195, 54, 32, 9.0, 0.72, -12)
  slab(690, -295, -10, 44, 18, 15, 1, 2)
  slab(768, -210, -10, 38, 15, 14, 1, 2)
  coastalLighthouse(frontierGroup, 635, -185)
  highlandOutpost(frontierGroup, 795, -345, cyan)
  for (const [cx, cz, rot] of [[625, -172, 0.4], [782, -332, -0.6], [608, -482, 1.1]]) {
    const cy = max(2, terrainHeight(cx, cz))
    gantryCrane(frontierGroup, cx, cy, cz, rot)
    cargoContainer(frontierGroup, cx + 10, cy + 1.8, cz + 6, rot, coral)
    cargoContainer(frontierGroup, cx - 9, cy + 1.8, cz - 5, rot + 0.3, teal)
  }
  for (const [wx, wz, wh] of [[585, -155, 54], [615, -490, 58], [890, -75, 52], [965, -235, 62]]) {
    windTurbine(wx, wz, wh, 0.45)
  }

  // Extra Obsidian Badlands Density (Sector 09 + Quarry Corridor): 2 Canyon Truss Bridges, 3 Megastructure Arches, 2 Fortified Outposts & 4 Ridge Turbines!
  buildMegastructureArch(-455, -285, 68, 0.75, 0.14, 24, coral)
  buildMegastructureArch(-585, -410, 74, 0.78, -0.12, 28, gold)
  buildMegastructureArch(-715, -535, 78, 0.72, 0.10, 30, coral)
  const br1Y = max(72, terrainHeight(-620, -355) - 6)
  trussSpan(frontierGroup, -625, br1Y, -355, -515, br1Y - 4, -445, 4.4, 7.2, true)
  const br2Y = max(86, terrainHeight(-770, -545) - 8)
  trussSpan(frontierGroup, -775, br2Y, -545, -665, br2Y - 6, -495, 4.4, 7.2, true)
  highlandOutpost(frontierGroup, -645, -350, coral)
  highlandOutpost(frontierGroup, -795, -565, gold)
  louverFacade(frontierGroup, -525, max(82, terrainHeight(-525, -640)) + 10, -640, 26, 22, 18, coral)
  slab(-695, -415, 16, 46, 16, 14, 1, 1)
  slab(-565, -515, 18, 52, 18, 16, 1, 1)
  for (const [wx, wz, wh] of [[-495, -315, 52], [-665, -320, 56], [-845, -230, 58], [-555, -675, 54]]) {
    windTurbine(wx, wz, wh, -0.65)
  }

  // C. SECTOR 10 (North-East Orbital Ring Crash Trench 340, -1160): 3-Ring Space-Elevator Trench Run, Glacial Bastion, Cranes & Catwalk!
  const ringWreck = group(frontierGroup, 355, 26, -1165)
  ringWreck.rotation.set(0.18, 0.62, -0.34)
  const ringArch = add(ringWreck, new T.Mesh(new T.TorusGeometry(92, 9.5, 10, 28, PI * 0.78), new T.MeshToonMaterial({ color: 0x2c3b4f })), 0, 0, 0)
  const ringGlow = add(ringWreck, new T.Mesh(new T.TorusGeometry(92, 2.4, 8, 28, PI * 0.76), new T.MeshBasicMaterial({ color: 0x42e8ff })), 0, 0, 7.5)
  ringGlow.layers.set(1)
  // Grounded anchor pylons locking ring ends into the glacial cliffs
  box(ringWreck, 0x1e2838, -88, -14, 0, 24, 68, 28, 0.4)
  box(ringWreck, 0x1e2838, 74, 24, 0, 24, 64, 28, 0.4)
  // Flanking shattered orbital ring segments forming an iconic northern trench run!
  buildMegastructureArch(185, -945, 76, -0.58, 0.22, 22, cyan)
  buildMegastructureArch(455, -1285, 82, -0.52, -0.18, 24, cyan)
  highlandOutpost(frontierGroup, 245, -1020, cyan)
  const tCatY = max(36, terrainHeight(220, -990) + 12)
  trussSpan(frontierGroup, 165, tCatY, -1010, 275, tCatY + 4, -965, 4.0, 6.4, true)
  for (const [cx, cz, rot] of [[255, -1032, -0.5], [395, -1215, 0.8]]) {
    const cy = max(18, terrainHeight(cx, cz))
    gantryCrane(frontierGroup, cx, cy, cz, rot)
    cargoContainer(frontierGroup, cx + 11, cy + 1.8, cz - 4, rot, cyan)
  }
  slab(135, -895, 10, 56, 18, 16, 1, 2)
  slab(295, -1105, 10, 62, 20, 17, 1, 2)
  slab(430, -1225, 10, 58, 19, 16, 1, 2)

  // D. ZERO-EMPTY-SPACE CORRIDOR STORYTELLING PROPS (Sea-Lane Buoys, Crashed Wrecks, Pipeline Bridges & Relay Towers — 100% Batched = 0 FPS Cost!)
  // Grounded fortified pedestals for the 3 Outer-Frontier Relays
  for (const rs of RELAY_SITES) {
    if (!rs.useTerrain) continue
    const gy = max(4, terrainHeight(rs.x, rs.z))
    const bot = min(gy, footprintMinY(rs.x, rs.z, 9)) - 6
    const ph = max(14, gy + (rs.yOff || 14.5) - bot)
    cyl(frontierGroup, concrete, rs.x, bot + ph * 0.5, rs.z, 8.2, ph, 10.4, 8)
    cyl(frontierGroup, slate, rs.x, gy + (rs.yOff || 14.5) - 1.2, rs.z, 9.2, 2.2, 9.6, 8)
    cyl(frontierGroup, gold, rs.x, gy + (rs.yOff || 14.5) - 0.1, rs.z, 6.4, 0.5, 6.4, 8)
  }
  // Illuminated Maritime Sea-Lane Buoys guiding players from South Bay -> Reef -> East Strait -> Archipelago Dreadnought!
  const buoyCoords = [[172, 65], [225, 18], [395, -155], [535, -205], [610, -245], [785, -145], [460, -85]]
  for (const [bx, bz] of buoyCoords) {
    cyl(frontierGroup, slate, bx, 0.8, bz, 3.6, 3.4, 4.4, 8)
    cyl(frontierGroup, coral, bx, 4.2, bz, 1.4, 4.2, 2.2, 8)
    box(frontierGroup, cyan, bx, 6.8, bz, 1.5, 1.8, 1.5, 0.1)
  }
  // Crashed Salvage Hulls & Watch-Pylons populating connecting mountain passes (West Rift & North Ice Approach)
  const corridorPylons = [[-395, -245, coral], [-505, -345, gold], [-635, -465, coral], [75, -785, cyan], [155, -885, cyan], [285, -1085, gold]]
  for (const [px, pz, acc] of corridorPylons) {
    const py = max(2, terrainHeight(px, pz))
    box(frontierGroup, slate, px, py + 9, pz, 5.5, 22, 5.5, 0.2)
    box(frontierGroup, acc, px, py + 20.5, pz, 6.4, 1.6, 6.4, 0.15)
    box(frontierGroup, darkSteel, px, py + 15, pz, 14, 1.4, 2.2, 0.1)
  }
  // Half-Submerged Escort Frigate Wrecks flanking East Archipelago Dreadnought
  for (const [wx, wz, yawW, rollW] of [[655, -285, 0.9, 0.28], [785, -205, -1.1, -0.24]]) {
    const fw = group(frontierGroup, wx, -2, wz)
    fw.rotation.set(0.18, yawW, rollW)
    box(fw, slate, 0, 5, 0, 12, 10, 48, 0.3)
    box(fw, darkSteel, 0, 12, -8, 7, 8, 14, 0.2)
    box(fw, coral, 0, 10, 12, 5, 2, 12, 0.1)
  }

  flushRock()
  batchGroup(frontierGroup)

  // SECTOR 11 · 潮鸣风场. One local batch for the stationary infrastructure.
  // The eight spinning rotors stay independent of the bridge and its piers.
  const farm = group(scene)
  for (const turbine of [
    [648, 289, 36, 0.30], [757, 300, 38, -0.24],
    [618, 230, 44, 0.22], [865, 295, 52, -0.18],
    [652, 119, 39, 0.25], [812, 99, 44, -0.28],
    [632, 27, 36, 0.17], [776, 29, 35, -0.25],
  ]) windTurbine(...turbine, farm)
  highlandOutpost(farm, 809, 265, coral)

  // Cable-stayed power viaduct. Both ends terminate in substations on
  // the headlands. The underside sits 25 m above the high gate.
  const span = group(farm, 748, 0, 174)
  box(span, darkSteel, 0, 58, 0, 216, 2.8, 8.6)
  box(span, concrete, 0, 59.6, 0, 216, 0.6, 9.4)
  for (const side of [-1, 1]) {
    const foot = 108 * side, pier = 55 * side
    const bottom = footprintMinY(748 + foot, 174, 11) - 5
    box(span, concrete, foot, (bottom + 60) / 2, 0, 20, 60 - bottom, 21)
    louverFacade(span, foot, 64, 0, 17, 8, 15, teal)
    box(span, coral, 0, 58.8, side * 4.4, 215, 1.25, 0.45)
    box(span, gold, 0, 59.94, side * 3.5, 214, 0.1, 0.28)
    cyl(span, concrete, pier, 0, 0, 7, 26, 9, 8)
    cyl(span, ink, pier, 13, 0, 7.4, 1.8, 7.4, 8)
    box(span, slate, pier, 35, 0, 8, 44, 10)
    box(span, white, pier, 35, 5, 5.8, 43, 0.65)
    for (let i = 0; i < 3; i++) {
      box(span, coral, pier, 21 + i * 6, 5.4, 5.9, 2.25, 0.4).rotation.z = -side * 0.42
    }
    // Outward rake at the pylon tips, with a fan of stays on each face.
    for (const face of [-1, 1]) {
      const pylon = group(span, pier, 58, face * 4.3)
      pylon.rotation.z = -side * 0.23
      box(pylon, white, 0, 19, 0, 3.9, 41, 2.6)
      box(pylon, coral, 0, 38.5, 0, 4, 5.6, 2.7)
      box(pylon, cyan, 0, 41.4, 0, 1.75, 0.55, 1.55)
      for (let i = 1; i <= 5; i++) {
        const h = 16 + i * 4
        for (const sign of [-1, 1]) {
          const start = side * h * sin(0.23), end = sign * i * 9.4
          const dy = h * cos(0.23) - 1.5
          const stay = box(span, ink, pier + (start + end) / 2, 59.5 + dy / 2, face * 4.3,
            hypot(end - start, dy), 0.36, 0.36)
          stay.rotation.z = atan2(-dy, end - start)
        }
      }
    }
  }

  // Rough skerries and paired port/starboard daymarks flank the two bends.
  for (const [x, z, h, r] of [
    [650, 332, 9, 11], [639, 320, 17, 14], [752, 252, 7, 9],
    [687, 141, 19, 10], [673, 139, 28, 10], [682, 125, 12, 7],
    [779, 85, 16, 11], [788, 71, 24, 9], [767, 74, 7, 7],
    [655, 13, 15, 8], [643, -1, 10, 13],
  ]) slab(x, z, -12, h + 12, r, r * 0.87, 1, h > 12 ? 2 : 1)
  flushRock()
  for (const [x, z] of [[700, 336], [740, 127], [715, -12]]) {
    for (const sign of [-1, 1]) {
      const marker = group(farm, x + sign * 31, 0, z)
      const signal = sign < 0 ? coral : teal
      cyl(marker, slate, 0, -5, 0, 3.1, 15, 4.4, 8)
      cyl(marker, signal, 0, 5.5, 0, 1.25, 6.5, 2.3, 8)
      cyl(marker, white, 0, 6.2, 0, 1.65, 1.75, 1.94, 8)
      cyl(marker, ink, 0, 9, 0, 2.1, 0.75, 2.1, 8)
      cyl(marker, sign < 0 ? gold : cyan, 0, 10, 0, 0.82, 1.6, 1.24, 8)
    }
  }
  batchGroup(farm)

  // ============================================================================
  // CINEMA GLSL HEXAGONAL ENERGY SHIELD DOME over Orbital Citadel Dam
  // ============================================================================
  const domeGeo = new T.SphereGeometry(68, 32, 18, 0, PI * 2, 0, PI * 0.56)
  const domeMat = createHexShieldMaterial(time)
  const citadelDome = add(scene, new T.Mesh(domeGeo, domeMat), 0, 31, cz - 24)
  citadelDome.layers.set(1)

  // Resolve terrain-relative turret & outer relay heights accurately
  const resolvedTurrets = TURRET_SITES.map(ts => ({
    ...ts,
    y: ts.useTerrain ? max(4, terrainHeight(ts.x, ts.z)) + 1.8 + (ts.yOff || 10.6) : ts.y,
  }))
  const resolvedRelays = RELAY_SITES.map(rs => ({
    ...rs,
    y: rs.useTerrain ? max(4, terrainHeight(rs.x, rs.z)) + (rs.yOff || 14.5) : rs.y,
  }))

  return {
    motherportPos: V(hx, hy + 4, hz),
    updrafts: updraftMeshes,
    citadelDome,
    turbines,
    radars,
    searchlights,
    turrets: resolvedTurrets,
    relays: resolvedRelays,
    sites: worldSites,
    reefFortY,
  }
}
