import { DIFFICULTIES } from './progression.js'
import { ARCHIVE_RESCUE } from './archive-route.js'

// The direction of travel and the position of each story beat are part of
// the level design. Each map must have independent geometry and spawn tables.
export const OPERATIONS = {
  archive: {
    id: 'archive', number: '01', title: '海底车站', subtitle: '末班车', area: '七号线 · 北岸站',
    description: '十七年前，末班车沉进海里。昨晚，早已断电的北岸站又响起了报站声。有人在广播里叫你的僚机回家。',
    route: '约 15 分钟　·　隧道　›　深海灯塔　›　列车救援　›　车站守卫',
    boss: '车站守卫', color: '#68eeff', alloy: 1180, cores: 6, xp: 780,
    checkpoints: [[0,19,52], [0,21,-35], ARCHIVE_RESCUE.entry, [0,26,-167]],
    recordPos: [0,20,-24],
    sealPositions: [[-22,23,-89], [22,23,-112]],
    bossPos: [0,26,-205],
    intro: ['林岚　听，十七年前沉没的末班车又在报站了。', '车站广播　小雨，别在站台等妈妈了。快回家。'],
    contact: '诺亚　卖了317张票，事故报告却说车上没人。',
    discovery: '影隼　我妈是那晚的列车长。她从没回来过。',
    rescue: ['搜救队　有人吗？今早进站的两个人都困在抢修车上了！', '林岚　进车厢恢复供电，或上车顶打掉门锁。你来选。'],
    rescueTitle: '车里还有人', rescuePlace: '东站台 · 抢修列车',
    climax: ['车站广播　按列车长命令，销毁乘客名单。', '影隼　妈，为什么是你下的令？零号，保住名单！'],
    outro: ['列车长的录音　追兵盯着名单。我让大家提前下了车。', '列车长的录音　小雨，等追兵走了，来火山工厂接我们。'],
  },
  forge: {
    id: 'forge', number: '02', title: '火山工厂', subtitle: '最后一班岗', area: '北岸 · 旧造船厂',
    description: '追着一段录音，你们来到北岸的旧工厂。地底刚传出求救声，一股铁水就直奔休眠舱而去。',
    route: '约 15 分钟　·　地下厂区　›　火山口　›　护送救生艇　›　工厂守卫',
    boss: '工厂守卫', color: '#ffb354', alloy: 1370, cores: 7, xp: 880,
    checkpoints: [[0,32,118], [53,52,63], [52,54,33], [0,76,-107]],
    pumpPositions: [[-71,26,48], [-65,43,-58], [67,56,-42]],
    linkPos: [50,52,33],
    bossPos: [0,80,0],
    intro: ['影隼　妈，我是小雨。我来接你们了，听得见吗？', '诺亚　铁水正在往休眠舱里灌！快打掉三座泵站！'],
    contact: '林岚　铁水停了。守住控制台，我来开舱门。',
    discovery: '诺亚　317个舱，只有316个有心跳。',
    waves: ['影隼　少的那个人……把最后一间舱调出来。', '诺亚　空舱里只有一件列车长的制服。'],
    rescue: ['艇长　最先醒来的十二个人都在我船上。北边能走吗？', '影隼　走西边，贴着炉子绕过去。我和零号送你们。'],
    rescueTitle: '第一艘救生艇', rescuePlace: '旧造船厂 · 西侧航道',
    climax: ['艇长　我们到了！守卫瞄准了后面几艘船！', '影隼　妈，对不起，得让你再等一会儿。零号，开火！'],
    outro: ['值班室　小雨？怎么才来啊，妈都替你站了十七年岗了。', '影隼　妈，你下班了。咱们回家。'],
  },
  pass: {
    id: 'pass', number: '03', title: '雪山大桥', subtitle: '谁关了灯', area: '雪山口 · 南站',
    description: '救生艇上的十二人刚换上客车，桥灯就全灭了。司机认出一个人提着工具箱逃向桥下。是修桥的老周。',
    route: '约 15 分钟　·　雷达站　›　鹰巢山　›　客车过桥　›　击落炮艇',
    boss: '巡逻炮艇', color: '#84ffce', alloy: 1560, cores: 8, xp: 980,
    checkpoints: [[0,52,142],[0,46,47],[64,42,-42],[0,48,-102]],
    bossPos: [0,58,-164],
    intro: ['林岚　头一批十二个人上车了。等等，桥怎么黑了？', '司机　桥上有炸弹！刚才有人剪了电线，往桥下跑了！'],
    contact: '林岚　走桥下给检修线送电。穿过供电环，每段别超过八秒。',
    rescue: ['司机　老周，说好的备用线呢？你怎么没上来？', '老周　剪断了。可吊篮卡住了！别等我，快让车过桥！'],
    rescueTitle: '桥下的人', rescuePlace: '东侧桥塔 · 抢修吊篮',
    climax: ['林岚　客车过去了。桥灯却在闪，两短一长……', '影隼　她还醒着！只打发动机，别碰驾驶舱！'],
    outro: ['老周　闺女，听见哨子了没？跟着十七号，爸来接你了。', '驾驶员　爸，我看见你了。桥灯是我按的，开炮的是你们基地的人！'],
    alternate: ['司机　老周还在吊篮里。谁在吹哨？十七号追着降落伞去了！', '驾驶员　是我。让它带救援队去找我爸。还有，炮艇是你们基地在遥控！'],
  },
}

// Only compare times for identical courses. A player's first clear and all
// route bonuses belong to the chapter and survive layout changes.
export const COURSE_VERSION = 3
export const STAGE_COUNT = 14

export function operationCheckpoint(state, id) {
  const c = state.operationCheckpoints?.[id]
  if (!c || c.version !== COURSE_VERSION || !Number.isInteger(c.step) ||
      c.step < 1 || c.step >= STAGE_COUNT || !Number.isFinite(c.time) || c.time < 0) return null
  if (!Object.hasOwn(DIFFICULTIES,c.difficulty) || !Number.isInteger(c.threatLevel) || c.threatLevel < 1) return null
  if (c.step === STAGE_COUNT-1) {
    if (id === 'forge' && !(Number.isFinite(c.outcome?.health) && c.outcome.health > 0 && c.outcome.health <= 1)) return null
    if (id === 'archive' && !['inside','outside'].includes(c.outcome?.route)) return null
    if (id === 'pass' && typeof c.outcome?.worker !== 'boolean') return null
  }
  return c
}

export function recordCheckpoint(state, id, step, time, outcome, rules=state) {
  // Trying the opening again should not discard a later save until the
  // pilot actually reaches that checkpoint on their new run.
  if (step < 1 || step >= STAGE_COUNT || operationCheckpoint(state,id)?.step > step) return false
  state.operationCheckpoints ??= {}
  const {difficulty='standard',threatLevel=1}=rules
  state.operationCheckpoints[id] = { version:COURSE_VERSION, step, time, difficulty, threatLevel, outcome:{...outcome} }
  return true
}

export const REPLAY_SHARE = .35

export function operationPayout(def,first,difficulty) {
  const percent = first ? 100 : Math.round(REPLAY_SHARE * 100)
  const bonus = DIFFICULTIES[difficulty]?.rewardMul ?? 1
  return { alloy: Math.round(def.alloy * percent * bonus / 100), xp: Math.round(def.xp * percent / 100) }
}

export function settleOperation(state, def, seconds, result = {}, difficulty=state.difficulty) {
  const log = state.operations ??= {}
  const prev = log[def.id]
  const first = !prev?.clears
  const time = +seconds.toFixed(2)
  const comparable = prev?.version === COURSE_VERSION
  const record = { ...prev, version: COURSE_VERSION, clears: (prev?.clears || 0) + 1,
    best: comparable ? Math.min(prev.best ?? Infinity, time) : time }
  if (!comparable && prev?.best) record.previousBest = prev.best
  let challenge = ''
  if (def.id === 'archive' && ['inside', 'outside'].includes(result.route)) {
    const routes = record.routes = { ...prev?.routes, [result.route]: true }
    if (routes.inside && routes.outside && !(prev?.routes?.inside && prev?.routes?.outside)) {
      challenge = '车厢和车顶两条路线都已完成'
    }
  }
  if (def.id === 'forge' && Number.isFinite(result.health)) {
    const health = Math.floor(Math.max(0, Math.min(1, result.health)) * 100)
    record.boatBest = Math.max(prev?.boatBest || 0, health)
    if (health >= 75 && !(prev?.boatBest >= 75)) challenge = '救生艇抵达时耐久至少 75%'
  }
  if (def.id === 'pass' && result.worker === true) {
    if (!prev?.workerSaved) challenge = '救出老周并让客车过桥'
    record.workerSaved = true
  }
  log[def.id] = record
  if (state.operationCheckpoints) delete state.operationCheckpoints[def.id]
  const {alloy, xp} = operationPayout(def,first,difficulty)
  const cores = (first ? def.cores : 0) + Number(!!challenge)
  state.alloy += alloy
  state.cores += cores
  const career = state.career ??= {}
  career.totalAlloyEarned = (career.totalAlloyEarned || 0) + alloy
  return { first, alloy, cores, xp, time, challenge }
}
