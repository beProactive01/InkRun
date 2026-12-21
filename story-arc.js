import { OPERATIONS, operationCheckpoint } from './instance-content.js'
import { CHAPTERS, getCurrentChapter } from './progression.js'

// 《七号线档案 · 北岸 317》
// Pure InkRun (破空) standalone non-formulaic 3-chapter mystery arc connecting
// 海底车站 -> 火山工厂 -> 雪山大桥 through interlocking physical evidence,
// cleanly separated from the Freezone (断谷自由域) open-world campaign.
export const STORY_ARC = {
  title: '七号线档案 · 北岸 317',
  tagline: '十七年前报称「空车沉海」的 317 号末班车、漏墨的右手假签名、红脚环雪鹰带回的录音——三章独立战役层层反查，揭开基地内部的封口黑手。',
  acts: [
    {
      id: 'freezone',
      code: '自由域',
      title: '断谷自由域',
      subtitle: '独立主线 / 新手热身',
      color: '#ffcf54',
      kind: 'freezone',
      place: '断谷外海 · 苍穹号',
      hook: '苍穹号迫降断谷外海，防空网封锁了整片空域。先在这里熟悉飞行、武器切换与中继塔攻防，追查失踪王牌陆烬的独立主线。',
      evidence: '断谷自由域拥有独立 8 章开放世界主线、遗迹探索、悬赏与无尽守卫战，与北岸三章剧情战役各自成篇、互不冲突。',
      nextLead: '熟悉操控后，可随时从主菜单或机库「剧情副本」开启北岸三章独立战役《七号线档案》。',
    },
    {
      id: 'archive',
      code: '第 01 章',
      title: '海底车站',
      subtitle: '末班车',
      color: '#68eeff',
      kind: 'operation',
      place: '七号线 · 北岸站',
      hook: '十七年前卖了 317 张票的末班车沉海，官方报告却写「车上没人」。昨晚断电的站台突然再次报站，叫僚机影隼（小雨）回家。',
      evidence: '在沉船缝里找到写有小雨名字的旧车票，守闸人证实当年是被持枪逼迫开闸——母亲把 317 名乘客提前送下了车，并在夹层留下了钥匙。',
      nextLead: '列车长留在最后的录音指明去向：追兵盯着名单，等风声过了，去北岸火山工厂接他们。',
    },
    {
      id: 'forge',
      code: '第 02 章',
      title: '火山工厂',
      subtitle: '最后一班岗',
      color: '#ffb354',
      kind: 'operation',
      place: '北岸 · 旧造船厂',
      hook: '追着录音赶到旧造船厂，地底 317 个休眠舱只剩 316 个心跳，空舱里只有一件列车长制服，铁水正顺着管道灌向休眠区。',
      evidence: '矿工记起冒充列车长签字、往冷却水箱灌休眠麻药的人「右手写字、钢笔漏墨」——可影隼的母亲从来只用左手。有人拿着内部档案在暗中灭口。',
      nextLead: '第一批醒来的 12 名幸存者刚乘救生艇脱险、换上过桥客车，雪山大桥的灯突然全灭了。',
    },
    {
      id: 'pass',
      code: '第 03 章',
      title: '雪山大桥',
      subtitle: '谁关了灯',
      color: '#84ffce',
      kind: 'operation',
      place: '雪山口 · 南站',
      hook: '十二名乘客刚上客车，全桥瞬间熄灯。修桥的老周剪断电线逃进桥下吊篮，一架巡逻炮艇正从山后逼近桥面。',
      evidence: '找回编号 17 的红脚环雪鹰并读取存储卡后真相大白：老周的飞行员女儿被劫上遥控炮艇，她按下桥灯提醒别打驾驶舱，并喊出幕后黑手——开炮的是你们基地的人。',
      nextLead: '北岸三章暗线闭合：从十七年前伪造空车报告，到火山厂冒名投药，再到雪山桥遥控炮艇拦截，背后是基地内部同一条封口链。',
    },
  ],
  clues: [
    {
      id: 'clue_ticket',
      code: '物证 01',
      title: '317 张旧票与空车报告',
      source: '第 01 章 · 海底车站',
      unlock: s => !!s.operations?.archive?.clears || !!operationCheckpoint(s, 'archive'),
      lockedHint: '开启「第 01 章 · 海底车站」调查七号线北岸站后解锁。',
      text: '七号线末班车明明售出 317 张车票，官方报告却称「空车沉海」。写有小雨名字的旧票与守闸人被持枪逼迫开闸的证词，证明当年就有人蓄意连车带人一起沉掉。',
    },
    {
      id: 'clue_pen',
      code: '物证 02',
      title: '漏墨的右手假签名与第 317 号空舱',
      source: '第 02 章 · 火山工厂',
      unlock: s => !!s.operations?.forge?.clears || !!operationCheckpoint(s, 'forge'),
      lockedHint: '开启「第 02 章 · 火山工厂」追查冷却水管与矿洞线索后解锁。',
      text: '317 个休眠舱里空出的那一间只剩列车长制服，而昨夜穿着制服签字、往水箱灌注休眠麻药的人用右手签字且钢笔漏墨——小雨的母亲是左撇子，灭口者能直接调出内部档案与制服。',
    },
    {
      id: 'clue_eagle',
      code: '物证 03',
      title: '17 号红脚环雪鹰与存储卡录音',
      source: '第 03 章 · 雪山大桥',
      unlock: s => !!s.operations?.pass?.clears || !!operationCheckpoint(s, 'pass'),
      lockedHint: '开启「第 03 章 · 雪山大桥」追踪雪鹰脚环信号后解锁。',
      text: '老周剪断桥灯线卡在桥下吊篮，是为了配合女儿发出的预警。17 号红脚环雪鹰带回的存储卡证实：飞行员女儿被按在遥控炮艇里，无法控制飞机，只能在桥上闪灯提醒你别打驾驶舱。',
    },
    {
      id: 'clue_truth',
      code: '真相拼图',
      title: '基地内部的封口指挥链',
      source: '通关北岸全三章解锁',
      unlock: s => !!s.operations?.archive?.clears && !!s.operations?.forge?.clears && !!s.operations?.pass?.clears,
      lockedHint: '通关海底车站、火山工厂、雪山大桥全部三章后拼合最终真相。',
      text: '十七年前的假事故报告、火山工厂里的冒名投药与铁水改道、雪山大桥上被基地远程接管的巡逻炮艇——三起事件首尾相扣，直指基地内部有人企图永久抹掉 317 号末班车的全部幸存者。',
    },
  ],
}

export const OPERATION_ORDER = ['archive', 'forge', 'pass']

export function getNextOperationId(currentId) {
  const idx = OPERATION_ORDER.indexOf(currentId)
  return idx >= 0 && idx + 1 < OPERATION_ORDER.length ? OPERATION_ORDER[idx + 1] : null
}

export function getActStatus(state, actId) {
  if (actId === 'freezone') {
    const ch = getCurrentChapter(state)
    const cleared = (state.relaysCleared || []).length
    if (ch.id > CHAPTERS.length) return { status: 'done', badge: '主线已通', detail: '自由探索已全面开放' }
    if (cleared > 0 || (state.totalKills || 0) > 0) return { status: 'active', badge: `第 ${ch.id}/${CHAPTERS.length} 节`, detail: `${ch.zh} · ${ch.code}` }
    return { status: 'ready', badge: '新手推荐', detail: '熟悉飞行与战斗，开启断谷主线' }
  }
  const rec = state.operations?.[actId]
  const cp = operationCheckpoint(state, actId)
  if (cp) return { status: 'active', badge: `断点 第 ${cp.step + 1}/14 段`, detail: '自动存档就绪，可随时继续' }
  if (rec?.clears) return { status: 'done', badge: `已通关 ×${rec.clears}`, detail: `最佳 ${Math.floor(rec.best / 60)}分${(rec.best % 60).toFixed(0)}秒` }
  return { status: 'ready', badge: '未出击', detail: OPERATIONS[actId]?.area || '' }
}

// Smart onboarding & next-step recommender for the Title Screen & Hangar
export function getGuidedNextStep(state) {
  // 1. If any operation has an active mid-chapter checkpoint, prioritize resuming it!
  for (const id of OPERATION_ORDER) {
    const cp = operationCheckpoint(state, id)
    if (cp) {
      const def = OPERATIONS[id]
      const act = STORY_ARC.acts.find(a => a.id === id)
      return {
        mode: 'operation',
        opId: id,
        checkpoint: cp,
        eyebrow: `继续北岸战役断点 · ${act.code}`,
        title: `继续「${def.title}」第 ${cp.step + 1} / 14 段`,
        desc: act.hook,
        cta: `继续 ${def.title} (第 ${cp.step + 1} 段)`,
      }
    }
  }
  const hasPlayed = (state.totalKills || 0) > 0 || (state.relaysCleared?.length || 0) > 0 || !!state.tutorialDone
  const firstUnclearedOp = OPERATION_ORDER.find(id => !state.operations?.[id]?.clears)

  // 2. Brand-new pilot: guide them clearly on both independent modes
  if (!hasPlayed && firstUnclearedOp === 'archive') {
    return {
      mode: 'freezone',
      opId: 'archive',
      checkpoint: null,
      eyebrow: '新机师启航指引 · FIRST SORTIE',
      title: '先在断谷飞 2 分钟熟悉操控，或直接开启北岸三章战役',
      desc: '点下方金色按钮进入断谷自由域上手飞行与战斗；想直接体验三章连贯剧情，点青色按钮进入《第 01 章 · 海底车站》。',
      cta: '开始北岸第 01 章 · 海底车站',
    }
  }

  // 3. Returning pilot with an uncleared story chapter
  if (firstUnclearedOp) {
    const def = OPERATIONS[firstUnclearedOp]
    const act = STORY_ARC.acts.find(a => a.id === firstUnclearedOp)
    const prevIdx = OPERATION_ORDER.indexOf(firstUnclearedOp) - 1
    const prevAct = prevIdx >= 0 ? STORY_ARC.acts.find(a => a.id === OPERATION_ORDER[prevIdx]) : null
    return {
      mode: 'operation',
      opId: firstUnclearedOp,
      checkpoint: null,
      eyebrow: `推荐下一步 · ${act.code}「${def.subtitle}」`,
      title: `前往 ${def.title}（${def.area}）`,
      desc: prevAct?.nextLead || act.hook,
      cta: `出击 ${act.code} · ${def.title}`,
    }
  }

  // 4. All 3 story operations cleared!
  const ch = getCurrentChapter(state)
  return {
    mode: 'freezone',
    opId: 'pass',
    checkpoint: null,
    eyebrow: '北岸三章已通关 · 自由征战',
    title: ch.id <= CHAPTERS.length ? `推进断谷自由域：${ch.code} · ${ch.zh}` : '全剧情已通关 · 挑战极难 / 无尽守卫战 / 全路线晶核',
    desc: '《七号线档案》三章物证已全部拼合。你可以在自由域扫荡重型战舰（[J] 截击舰队），或重玩剧情章拿齐隐藏晶核。',
    cta: '重温北岸第 03 章 · 雪山大桥',
  }
}

export function getStoryClues(state) {
  return STORY_ARC.clues.map(c => ({
    ...c,
    unlocked: c.unlock(state),
  }))
}
