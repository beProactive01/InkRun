import * as T from 'three'
import * as tunnel from './sector-archive.js'
import * as factory from './sector-forge.js'
import * as peak from './sector-pass.js'
import { TRAILS } from './wild-routes.js'
import { FIELD } from './wild-story.js'
import { fieldMission } from './wild-mission.js'
import { animateCreature, counterDamage } from './creature-combat.js'
import { advanceSquid } from './squid-combat.js'
import { advanceScorpion, avoidShell, interruptSting, liveTip } from './scorpion-combat.js'
import { buildWilderness } from './wild-world.js'
import { sectorMission } from './sector-mission.js'
import { SECTORS } from './sector-content.js'
import { STAGE_COUNT, OPERATIONS } from './instance-content.js'
import { STORY_ARC, getNextOperationId } from './story-arc.js'
import { buildArchive } from './instance-archive.js'
import { buildPass } from './instance-pass.js'
import { passMission, gunship } from './pass-mission.js'
import { buildForge } from './instance-forge.js'
import { bindWorld, followCamera, moveSuit, sample } from './collision.js'
import { boatRescue, trainRescue } from './operation-rescue.js'
import { shotDamage, secondaryHits, applyPull, creatureInSight } from './operation-weapons.js'
import { sightLock, cutTow, leaveShaft, coverDistance } from './shaft-rescue.js'
import { operationArt } from './operation-art.js'
import { cinematicCamera } from './operation-camera.js'
import { operationHud } from './operation-hud.js'
import { operationLight, atmosphere } from './ink.js'
import { quickReloadReady } from './combat.js'
import { getStats } from './progression.js'
import { ROLL, SWING } from './motion.js'

const V = (...p) => new T.Vector3(...p)
const { min, max, cos, sin, PI, exp, abs } = Math
const clamp = T.MathUtils.clamp
const up = V(0,1,0)
const front = V(0,0,-1)

function disposeMap(scene) {
  const resources = new Set()
  scene.traverse(o => {
    if (o.geometry) resources.add(o.geometry)
    for (const m of [o.material].flat()) if (m) {
      resources.add(m)
      for (const texture of Object.values(m)) if (texture?.isTexture) resources.add(texture)
    }
  })
  for (const resource of resources) resource.dispose()
  scene.clear()
}

function loadLevel(build) {
  const scene = new T.Scene()
  const map = build(scene)
  const materials = new Set()
  map.solids.traverse(o => { if (o.isMesh) materials.add(o.material) })
  const world = bindWorld(map.solids, [...materials])
  return { scene, map, world, follow:followCamera(world), dispose(){
    map.dispose?.()
    disposeMap(scene)
    world.tree.geometry.dispose()
  } }
}

// Only the articulated pilot and the rendering context cross the airlock.
// Overworld simulation, projectiles, collision, mission timers and AI stay put.
export function enterOperation(def, { rig, motion, arsenal, body, props, pipeline, fx, ctx,
  state, sfx, gamepad, onWin, onLeave, onNext, checkpoint, onCheckpoint }) {
  const hot = def.id === 'forge'
  const snow = def.id === 'pass'
  const sector = snow ? peak : hot ? factory : tunnel
  const story = SECTORS[def.id]
  const base = loadLevel(snow ? buildPass : hot ? buildForge : buildArchive)
  let {scene, map, world, follow} = base
  const trails=TRAILS[def.id],field=FIELD[def.id]
  const itinerary=sector.routes.map((route,index)=>({route,index,field:false}))
  itinerary.splice(3,0,...trails.map((route,index)=>({route,index,field:true})))
  let extension, wilderness, leg=-1, district=null
  const actors = new T.Group()
  scene.add(actors)
  const cam = new T.PerspectiveCamera(61,1,.12,1700)
  const art = operationArt(actors, props, hot, snow)
  // Reuse the pilot's original enamel material. Preserve the exact overworld
  // lighting, including any weather blend that was in flight upon entry.
  const previous = Object.entries(atmosphere).map(([name,u])=>[name,u.value])
  operationLight.value = snow ? 3 : hot ? 2 : 1
  const palette = snow ? {
    uSunDir:V(.14,.4,-1).normalize(), uSkyTop:V(.045,.109,.27),uSkyMid:V(.28,.53,.83),
    uSkyLow:V(.45,.72,.84),uSunCol:V(.86,.96,1.16),uAmbCol:V(.335,.38,.62),
    uFogAir:V(.13,.31,.54),uFogMist:V(.46,.61,.77),
  } : hot ? {
    uSunDir:V(.36,.46,-1).normalize(), uSkyTop:V(.26,.13,.23), uSkyMid:V(.93,.34,.17),
    uSkyLow:V(1,.45,.19),uSunCol:V(1.16,.75,.44),uAmbCol:V(.38,.21,.35),
    uFogAir:V(.72,.24,.14),uFogMist:V(.93,.40,.21),
  } : {
    uSunDir:V(-.48,.89,.28).normalize(),uSkyTop:V(.08,.34,.51),uSkyMid:V(.22,.77,.89),
    uSkyLow:V(.06,.44,.55),uSunCol:V(.74,1.06,1.14),uAmbCol:V(.21,.29,.48),
    uFogAir:V(.025,.20,.28),uFogMist:V(.05,.33,.42),
  }
  for(const [name,value] of Object.entries({...palette,uNight:0,uRain:0,uLightning:0}))atmosphere[name].value=value
  const home = rig.parent, origin = rig.position.clone(), orientation = rig.quaternion.clone()
  scene.add(rig)
  const pos = rig.position, vel = V(), aim = V()
  const keys = new Set(), units = [], bolts = []
  const player = {}
  const guns = [getStats(state), getStats(state, state.secondary === 'blade' ? state.primary : state.secondary)]
  let stats = guns[0], blade = false, slot = 0, mags = []
  let t=0, elapsed=0, duration=0, playTime=0, stage=0, stageTime=0, capture=0
  let yaw=0, pitch=0, hit=0, hurt=0, shake=0, stageCount=0, boss=null, target=null, targetTip=null, targetLock=null
  let reel='', phase='', panel='', warning='', task='', message='', messageT=0, reward=null
  let pulse=null, attackDelay=0, wave=0, closed=false
  let rescue=null, ship=null, outcome={}
  const step=()=>leg>=0?leg+2:stage>=2?stage+itinerary.length:stage
  const radio=[], transcript=[]
  const menu = document.createElement('div')
  menu.id='op-menu';menu.hidden=true
  menu.style.setProperty('--accent',def.color)
  document.body.appendChild(menu)
  document.body.classList.add('in-operation')

  function score(next) {
    phase=next
    sfx.setInstanceScore(def.id,next)
  }
  function subtitle(line,seconds=5,interrupt=false) {
    if(interrupt)messageT=0
    if(transcript.at(-1)!==line)transcript.push(line)
    if(messageT>0)radio.push({line,seconds})
    else {message=line;messageT=seconds}
  }
  function stageScore() {
    if(district)return district.field?'journey':['explore','combat','journey','explore','combat'][district.index]
    return stage===3?'boss':stage===2?'rescue':stage===1||hot?'combat':'explore'
  }
  function brief() {
    if(leg>=0)return rescue.brief()
    if(snow) {
      subtitle(['林岚　先打掉连着蓝线的护航机，再打炸弹。',def.contact,
        '林岚　靠近吊篮就能救老周。也可以先去开闸，救援队会接手。',
        '影隼　躲开红线，打坏发动机，给驾驶员留条活路！'][stage],4.8)
      return
    }
    if(stage===1)subtitle(def.contact,4)
    if(stage===2)subtitle(hot?'艇长　靠近我。护盾接上后松开方向键，我带你飞！':'林岚　蓝圈进车厢，黄圈上车顶。',4)
    if(stage===3)subtitle(hot?'影隼　小心热浪！往上飞，别碰到红线！':'林岚　钟一响就往旁边飞，躲开红圈！')
  }
  function lines(){
    if(reel==='transfer')return story.transfer
    if(reel==='wild')return field.intro
    if(reel==='back')return field.back
    return snow && reel==='outro' && !outcome.worker ? def.alternate : def[reel]
  }
  function playReel(name) {
    elapsed=0; duration=name==='climax'?5.8:7.2; reel=name
    score(name==='outro'?'victory':name==='intro'?'intro':stageScore())
    rig.visible=false
    actors.visible=name!=='transfer' && name!=='back'
    if(name==='wild')for(const u of units)u.o.visible=false
    keys.clear()
    sfx.updateEngine(0,false,false,0,0,false)
  }
  function cut() {
    if(reel==='outro') { reel='';openPanel('victory');return }
    if(!reel)return
    if(reel==='wild'){art.finishFlyby();for(const u of units)u.o.visible=true}
    reel='';keys.clear();rig.visible=true;actors.visible=true
    score(stageScore())
    if(!snow && stage===0 && !state.operations?.[def.id]?.clears)subtitle(hot?'林岚　沿着工厂外圈飞，绕开中间的高塔。':'影隼　小雨是我的小名。那是我妈的声音。',4)
    brief()
    follow(cam,rig,1)
  }
  function leave(callLeave = true) {
    if(closed)return
    closed=true
    if(!reward)onCheckpoint?.(step(),playTime,outcome)
    if(document.pointerLockElement)document.exitPointerLock()
    operationLight.value=0
    for(const [name,value] of previous)atmosphere[name].value=value
    sfx.setInstanceScore(null)
    menu.remove();document.body.classList.remove('in-operation')
    home.add(rig);rig.position.copy(origin);rig.quaternion.copy(orientation);rig.visible=true
    rig.updateMatrixWorld(true);sample(body);sample(body)
    art.dispose()
    actors.removeFromParent()
    base.dispose()
    extension?.dispose()
    wilderness?.dispose()
    if(callLeave !== false)onLeave()
  }
  function openPanel(type) {
    if(closed||panel)return
    if(type==='pause' && reel==='outro'){cut();return}
    panel=type;keys.clear()
    if(document.pointerLockElement)document.exitPointerLock()
    const won=type==='victory', lost=type==='defeat'
    if(!won)sfx.setInstanceScore(def.id,lost?'defeat':'pause')
    sfx.updateEngine(0,false,false,0,0,false)
    menu.hidden=false
    const boatLost=lost && rescue?.boat?.hp<=0
    const title=won?'行动完成':lost?(boatLost?'救生艇被击毁':'机甲被击毁'):'行动暂停'
    const info=won?(reward.first?'首次通关':'再次通关')+'　'+Math.floor(reward.time/60)+' 分 '+(reward.time%60).toFixed(1)+' 秒<br>+'+reward.alloy+' 合金　+'+reward.xp+' 经验'+(reward.cores?'　+'+reward.cores+' 晶核':'')+
        '<br>'+(snow?(outcome.worker?'救出老周，十二名乘客平安过桥':'客车已过桥，救援队接应老周'):hot?'救生艇耐久 '+Math.floor(outcome.health*100)+'%':outcome.route==='inside'?'从车厢救出两人':'从车顶救出两人')+
        (reward.challenge?'<br>'+reward.challenge+' · 含额外 1 晶核':'')
      : lost?'第 '+(step()+1)+' / '+STAGE_COUNT+' 段　'+task+'<br>'+(boatLost?'贴近救生艇，先打掉追着它的拦截机。':'从本阶段重新出击，恢复机体和弹药。')
      :'WASD 飞行　空格 / C 升降　Shift 加速<br>鼠标或方向键转向　左键攻击　右键瞄准<br>1 / 2 换装　E 导弹　Q 闪避　R 换弹，黄区再按一次可加快<br>点击画面锁定鼠标。撤离后可从已保存的段落继续。'
    const tip=type==='pause' && leg>=0 ? '<br>'+rescue.name+'　·　第 '+(step()+1)+' / '+STAGE_COUNT+' 段<br>'+(district.field?field.hint+'<br>闪过扑击后，趁它身上泛金光时反击，伤害提高 30%。':'穿过发光圈补给，按住加速穿圈可强化这一弹匣。') : type==='pause' && rescue?.boat ? '<br>离船 22 米内能挡住六成伤害，松开方向键自动跟随。<br>在距敌机 22 米内击毁它，可修复 8% 船体。' : ''
    const arcAct = STORY_ARC.acts.find(a => a.id === def.id)
    const nextOpId = won ? getNextOperationId(def.id) : null
    const nextOpDef = nextOpId ? OPERATIONS[nextOpId] : null
    const clueHtml = won && arcAct ? '<div class="op-clue-box"><b>◈ 本章物证已归档 · 七号线档案更新</b>' + arcAct.evidence + '<br><span style="color:#7ef2ff">▸ 下一步线索：' + arcAct.nextLead + '</span></div>' : ''
    menu.innerHTML='<section><small>第 '+def.number+' 章　/　'+def.title+'</small><h2>'+title+'</h2><p>'+info+tip+'</p>'+clueHtml+
      (nextOpDef && onNext ? '<button class="ts-btn story" id="op-next"><span>✦ 直奔下一章：第 '+nextOpDef.number+' 章 · '+nextOpDef.title+'</span><span>NEXT</span></button>' : '')+
      '<button class="ts-btn main" id="op-continue">'+(won?'返回副本选择':lost?'从本阶段重试':'继续行动')+'<span>ENTER</span></button>'+
      (type==='pause' && !reel?'<button class="ts-btn ghost" id="op-retry">重试本段</button>':'')+
      (won?'':'<button class="ts-btn ghost" id="op-abort">撤离至机库</button>')+'</section>'
    if(!won && !lost && transcript.length) {
      const details=document.createElement('details')
      const summary=document.createElement('summary')
      summary.textContent='回看本次通话'
      details.append(summary)
      for(const line of transcript) {
        const row=document.createElement('div')
        row.textContent=line
        details.append(row)
      }
      menu.querySelector('p').after(details)
    }
    const nextBtn = menu.querySelector('#op-next')
    if (nextBtn && onNext) nextBtn.onclick = () => { const nid = getNextOperationId(def.id); leave(false); if (nid) onNext(OPERATIONS[nid]) }
    menu.querySelector('#op-continue').onclick=resume
    const restart=menu.querySelector('#op-retry')
    if(restart)restart.onclick=()=>{panel='defeat';resume()}
    const back=menu.querySelector('#op-abort')
    if(back)back.onclick=leave
  }
  function resume() {
    if(panel==='victory') {leave();return}
    const retry=panel==='defeat'
    panel='';menu.hidden=true
    if(retry)startStage(stage,true,leg)
    else sfx.setInstanceScore(def.id,phase)
    fx.requestPointerLock?.()?.catch(()=>{})
  }
  function spawn(kind,where,hp,name='',objective=false) {
    const p=V(...where)
    const asset=art.unit(kind,p)
    const device=['record','recorder','link','route','switch','capsule','boat','reader','conduit','lift','handle','case','medkit','probe','guide','beacon','scout'].includes(kind)
    const anchor=['seal','pump','echo','mine','engine','relay','charge','clamp'].includes(kind)
    const maxHp=hp*(device?1:stats.enemyHpMul*(1+.18*(state.threatLevel-1)))
    const u={...asset,kind,name,objective,device,anchor,home:p,base:units.length,
      hp:maxHp,max:maxHp,radius:asset.animal?(asset.large?5.8:3.22):kind==='engine'?3.4:device||anchor?4:kind==='boss'?(snow?6:9):kind==='captain'?4.6:kind==='guard'||kind==='tug'?3.8:2.7,
      warn:0,cd:1.8+units.length*.31,immune:false,raised:false}
    units.push(u)
    return u
  }
  function switchGun(i,reset=false) {
    if(reset)mags=guns.map(g=>({mag:g.magSize,charged:false}))
    else {
      if(slot===i)return
      mags[slot]={mag:player.mag,charged:player.charged}
    }
    slot=i;stats=guns[slot]
    blade=i===1 && (!state.secondary||state.secondary==='blade')
    arsenal.setMode(blade?'blade':'gun')
    if(!blade)arsenal.setWeapon(stats.weapon.id)
    player.mag=mags[i].mag
    player.charged=mags[i].charged
    player.reload=0;player.slash=0;player.reloadFailed=false
  }
  function supply(gate,bonus=false) {
    player.shield=stats.maxShield
    player.hp=min(stats.maxHp,player.hp+stats.maxHp*(gate?.11:.14))
    player.en=stats.maxEn
    if(gate&&!blade){
      const unused=player.charged&&player.mag===stats.magSize
      player.mag=stats.magSize;player.reload=0;player.reloadFailed=false
      player.charged=unused||player.boost||bonus
    }else if(gate&&bonus){
      // A pilot carrying the blade still gets the promised rifle magazine.
      mags[0]={mag:guns[0].magSize,charged:true}
    }
  }
  function advance(){
    if(stage===1 && leg+1<itinerary.length)startStage(1,false,leg+1)
    else startStage(stage+1,false)
  }
  function startStage(n,retry=false,nextLeg=-1) {
    const last=district
    const delivery=!retry&&rescue?.done&&rescue.delivery
    leg=nextLeg
    district=itinerary[leg]
    const travel=last?.field!==district?.field
    if(travel){
      if(district?.field)wilderness??=loadLevel(s=>buildWilderness(s,def.id))
      else if(district)extension??=loadLevel(sector.buildSector)
      const level=district?.field?wilderness:district?extension:base
      scene=level.scene;map=level.map;world=level.world;follow=level.follow
      scene.add(rig,actors)
      keys.clear()
    }
    stage=n;stageTime=0;capture=0;stageCount=0;wave=0
    if(n!==2 && rescue)map.escort?.hide()
    rescue=ship=null;radio.length=0
    targetLock=targetTip=target=boss=pulse=null; attackDelay=4.4
    art.clear();units.length=bolts.length=0
    warning=message=task='';messageT=hit=hurt=shake=0
    if(retry||n===0||travel){
      pos.set(...(district?district.route.path[0]:def.checkpoints[n]))
      yaw=hot&&n===1?.1:0
      pitch=0
      vel.set(0,0,0)
      switchGun(0,true)
      Object.assign(player,{hp:stats.maxHp,shield:stats.maxShield,en:stats.maxEn,
        dodge:0,roll:0,exhausted:false,salvo:0,cd:0,reload:0,since:0,slash:0,aim:0,heat:0})
    } else {
      player.shield=stats.maxShield
      player.hp=stats.maxHp
      player.en=stats.maxEn
    }
    if(leg>=0){
      const mission=district.field?fieldMission:sectorMission
      rescue=mission(def.id,district.index,district.route,{pos,spawn,art,sfx,subtitle,hurtPilot,supply,score,world})
      task=rescue.task
      vel.set(0,0,0)
      const look=rescue.aimAt.clone().sub(pos).normalize()
      yaw=Math.atan2(-look.x,-look.z);pitch=Math.asin(look.y)
    } else if(snow && n<3) {
      rescue=passMission(n,{pos,spawn,art,sfx,subtitle})
      task=rescue.task
      vel.set(0,0,0)
      const look=rescue.aimAt.clone().sub(pos).normalize()
      yaw=Math.atan2(-look.x,-look.z);pitch=Math.asin(look.y)
    } else if (n===0 && !hot) {
      spawn('record',def.recordPos,1,'记录仪',true)
      spawn('drone',[-21,24,-43],13);spawn('drone',[22,18,-51],13)
    } else if (n===0) {
      for (const [i,p] of def.pumpPositions.entries()) {
        spawn('pump',p,32,'泵站 '+(i+1),true)
        spawn('drone',[p[0]*1.13,p[1]+10,p[2]],16)
      }
    } else if (n===1 && !hot) {
      spawn('seal',def.sealPositions[0],26,'西侧锁',true)
      spawn('seal',def.sealPositions[1],26,'东侧锁',true)
      spawn('guard',[8,31,-86],24)
      spawn('drone',[-18,18,-110],16)
    } else if(n===1) {
      spawn('link',def.linkPos,1,'控制台',true)
      spawn('guard',[82,50,2],25);spawn('drone',[68,71,55],14)
    } else if (n===2) {
      rescue=(hot?boatRescue:trainRescue)({ pos, spawn, art, sfx, subtitle, map, hurtPilot })
      task=rescue.task
      vel.set(0,0,0)
      const destination=hot?V(36,49,52):V(17,22,-120)
      const look=destination.sub(pos).normalize()
      yaw=Math.atan2(-look.x,-look.z);pitch=Math.asin(look.y)
    } else {
      boss=spawn('boss',def.bossPos,snow?268:hot?228:174,def.boss,true)
      if(snow)ship=gunship({boss,pos,spawn,art,sfx,subtitle,hurtPilot,worker:outcome.worker})
      vel.set(0,0,0)
      const look=boss.home.clone().sub(pos).normalize()
      yaw=Math.atan2(-look.x,-look.z);pitch=Math.asin(look.y)
    }
    rig.rotation.set(pitch,yaw,0,'YXZ');rig.updateMatrixWorld(true);sample(body);sample(body)
    follow(cam,rig,1)
    if(step()>0)onCheckpoint?.(step(),playTime,outcome)
    if(n===1&&leg<0&&!retry)art.flash(pos.clone().addScaledVector(front.clone().applyQuaternion(rig.quaternion),18),art.color,1.8)
    if(n===0&&!retry)playReel('intro')
    else if(leg===0&&!retry)playReel('transfer')
    else if(district && travel&&!retry)playReel(district.field?'wild':'back')
    else if(n===2&&!retry)playReel('rescue')
    else if(n===3&&!retry){sfx.subBossAlert();playReel('climax')}
    else {
      rig.visible=true
      score(stageScore())
      if(delivery)subtitle(delivery,3.6)
      brief()
    }
  }
  function win() {
    if(reward)return
    reward=onWin(playTime,outcome)
    stage=4;art.clear();units.length=bolts.length=0
    playReel('outro')
  }

  function hurtPilot(dmg) {
    if (player.roll>0||player.hp<=0)return
    const hit=dmg*stats.enemyDmgMul*(1+.1*(state.threatLevel-1))*(1-stats.dmgResist)
    const absorbed=min(player.shield,hit)
    player.shield-=absorbed;player.hp-=hit-absorbed
    player.since=0;hurt=.32;shake=.18
    motion.recoil(.8,1);gamepad.rumble(.45,.3,90)
    if(absorbed===hit)sfx.shieldHit();else sfx.playerHit()
  }
  function wound(u,amount,point) {
    if(u.immune||u.hp<=0||u.device)return
    if(u.animal)amount=counterDamage(u,amount)
    if(u.pull)amount*=1.2
    if(u.kind==='boss'&&!u.raised && u.hp-amount<=u.max*.5) {
      amount=u.hp-u.max*.5
      u.raised=true
      if(ship)ship.raise()
      else if(!hot){
        u.immune=true;u.objective=false
        spawn('echo',[-20,32,-190],18,'左侧护盾节点',true)
        spawn('echo',[20,21,-190],18,'右侧护盾节点',true)
        sfx.shieldRecharge()
        subtitle('诺亚　左右各有一个护盾节点，都打掉！')
      }else{
        attackDelay=1.7
        subtitle('影隼　又开了一道阀！快飞到八十米以上！')
      }
    }
    if(u.command && !u.raised)amount=min(amount,max(0,u.hp-u.max*.5))
    if(u.tug)u.recoil=1
    u.hp=max(0,u.hp-amount)
    hit=.12
    if(u.animal){
      if(u.pose)u.pose.hurt=.62
      if(u.hp>0){art.flash(point,art.color,.43);sfx.hitEnemy('creature');return}
      if(u.kind==='squid')sfx.squid('fall')
      else if(u.kind==='scorpion')sfx.scorpion('fall')
      else sfx.creature(def.id,u.large,'fall')
    }else{
      art.flash(point,u.hp>0?art.color:0xff9b44,u.hp>0?.55:u.radius*.8)
      if(u.hp>0){sfx.hitEnemy('armor');return}
      if(!u.tug)u.o.visible=false
      sfx.explode(u===boss?1.9:.8,'normal')
    }
    if(u.huntsBoat)rescue.salvage(u)
    if(u.anchor)stageCount++
    if(stageCount===1 && !u.door && (u.kind==='seal'||u.kind==='pump'))subtitle(def.discovery,4)
    if(u.kind==='echo' && stageCount===2) {
      boss.immune=false;boss.objective=true
      sfx.shieldBreak()
    }
    player.hp=min(stats.maxHp,player.hp+stats.killHpGain)
    player.en=min(stats.maxEn,player.en+stats.killEnGain)
  }
  function sight() {
    let best=null, score=Infinity
    targetTip=targetLock=null
    const fwd=front.clone().applyQuaternion(cam.quaternion)
    for(const u of units){
      if(!u.hp||u.device||u.immune)continue
      if(u.tug){
        const lock=sightLock(u,world,cam.position,pos,fwd,state.settings?.aimAssist!==false)
        if(lock){
          targetLock=lock
          return u
        }
      }
      // A raised stinger can peek above the rock even if the body is hidden.
      if(u.kind==='scorpion'){
        const tip=liveTip(u)
        if(tip){
          const ray=tip.clone().sub(cam.position)
          const z=ray.dot(fwd)
          const r=1.55+(state.settings?.aimAssist===false?0:z*.014)
          if(z>0 && z<=172 && ray.addScaledVector(fwd,-z).lengthSq()<r*r &&
            creatureInSight(world,cam.position,pos,fwd,tip)){
            targetTip=tip
            return u
          }
        }
      }
      const v=u.o.position.clone().sub(cam.position)
      const along=v.dot(fwd)
      if(along<=0||along>172)continue
      const deviation=v.addScaledVector(fwd,-along).length()
      const assist=state.settings?.aimAssist===false?0:along*(player.aim>.5?.037:.064)
      if(deviation>u.radius+assist)continue
      const delta=u.o.position.clone().sub(pos)
      const dist=delta.length()
      if(u.animal){
        if(!creatureInSight(world,cam.position,pos,fwd,u.o.position))continue
      }else if(world.distance(pos,delta.normalize(),dist)<dist-u.radius)continue
      const scoreNow=deviation/(u.radius+assist)+along*.0018
      if(scoreNow<score){best=u;score=scoreNow}
    }
    return best
  }
  function load() {
    if(blade||player.mag===stats.magSize||player.reloadFailed)return
    if(player.reload>0) {
      const ok=quickReloadReady(1-player.reload/stats.reloadTime)
      if(ok) {
        player.mag=stats.magSize;player.reload=0;player.charged=true
      } else {
        player.reloadFailed=true;player.reload+=.28
      }
      sfx.activeReload(ok)
      return
    }
    player.charged=false;player.reload=stats.reloadTime;sfx.reloadStart()
  }
  function attack(dt,pad) {
    const p=player
    target=sight()
    const muzzle=blade?V(.8,.12,-2.4).applyQuaternion(rig.quaternion).add(pos):arsenal.getMuzzleWorld()
    if((keys.delete('missileTap')||keys.has('KeyE')||pad?.missileHold) && p.salvo<=0 && target){
      const n=stats.missileCount
      sfx.missileLaunch(n);arsenal.triggerMissileKick();p.salvo=stats.missileCd
      for(let i=0;i<n;i++) {
        const start=V(i%2?-1.3:1.3,1+i*.32,0).applyQuaternion(rig.quaternion).add(pos)
        art.missile(i,start,targetLock||targetTip||target.o.position,rig.quaternion)
      }
      if(targetLock)cutTow(target,targetLock,art,sfx)
      else if(targetTip)interruptSting(target,targetTip,habitat)
      else wound(target,5.6*n*stats.skillDmgMul,target.o.position)
      if(targetTip||!target.hp||target.immune)target=sight()
    }
    const distance=target?pos.distanceTo(targetLock||target.o.position):Infinity
    if(p.reload>0){
      p.reload=max(0,p.reload-dt)
      if(!p.reload){p.mag=stats.magSize;p.reloadFailed=false;sfx.reload()}
    }
    if(!(keys.has(0)||keys.delete('tap')||pad?.fire)||p.cd>0||p.reload>0)return
    keys.delete('tap')
    if(blade){
      p.cd=.54;p.slash=SWING
      sfx.bladeSlash()
      if(target&&distance<stats.lungeRange){
        art.line(muzzle,targetLock||targetTip||target.o.position,art.color,.26,.19)
        if(targetLock)cutTow(target,targetLock,art,sfx)
        else if(targetTip)interruptSting(target,targetTip,habitat)
        else wound(target,stats.bladeDmg*(distance<17?1.8:1),target.o.position)
      }
      return
    }
    if(!p.mag){load();return}
    p.mag--;p.cd+=stats.weapon.fireRate
    motion.shoot();arsenal.triggerRecoil(1);sfx.shoot(stats.weapon.id)
    const forward=front.clone().applyQuaternion(rig.quaternion)
    const end=targetLock||targetTip||(target?target.o.position.clone().addScaledVector(forward,-target.radius*.55)
      :muzzle.clone().addScaledVector(forward,world.distance(muzzle,forward,178)))
    const proj=stats.weapon
    art.line(muzzle,end,proj.color,proj.id==='railgun'?.21:.09)
    if(targetLock||targetTip){
      if(targetLock)cutTow(target,targetLock,art,sfx)
      else interruptSting(target,targetTip,habitat)
      hit=.12
    }else if(target){
      const damage=shotDamage(proj,stats.weaponDmg,distance)*(p.charged?1.25:1)
      secondaryHits(proj,pos,target,units,world,art,wound,damage)
      if(proj.vortex)sfx.vortexImplode()
      wound(target,damage,end)
    }
    if(!p.mag)load()
  }

  function enemyFire(u,dt) {
    const isBoss=u===boss||u.kind==='captain'
    const ally=u.huntsBoat && rescue?.boat
    const aimAt=ally?ally.o.position:pos
    const muzzle=u.tug?u.tug.muzzle.clone().applyQuaternion(u.o.quaternion).add(u.o.position):u.o.position
    const delta=aimAt.clone().sub(muzzle), dist=delta.length()
    if(u.immune||dist>162||dist<.01)return
    delta.normalize()
    if(world.distance(muzzle,delta,dist)<dist-1)return
    u.cd-=dt/stats.enemyRateMul
    if(u.cd>0)return
    if(u.warn<=0){
      u.warn=isBoss?.82:u.tug?.88:.55
      u.aim=aimAt.clone().addScaledVector(vel,.18)
    }
    u.warn-=dt
    // Raiders lead the moving rescue boat. A pilot can body-block a shot.
    if(ally)u.aim.copy(aimAt).addScaledVector(rescue.velocity,dist/76)
    const d=u.aim.clone().sub(muzzle).normalize()
    if(u.warn>0){
      art.line(muzzle,u.aim,0xff5239,.045,.065)
      return
    }
    u.cd=ally?2.4:isBoss?(u.raised?1.45:2.05):2.75
    const count=ally?0:isBoss?2:u.kind==='guard'?1:0
    for(let i=-count;i<=count;i++){
      const dir=d.clone().applyAxisAngle(up,i*.105)
      if(i===0)art.flash(muzzle,isBoss?0xff9a3a:0xff4b5c,isBoss?.5:.3,false)
      bolts.push({o:art.bolt(muzzle,isBoss,dir),dir,speed:ally?135:isBoss?128:112,
        damage:ally?(u.kind==='guard'?66:50):isBoss?115:(u.shotDamage??77),life:3.1,ally})
    }
  }
  const habitat={id:def.id,pos,vel,sfx,art,hurtPilot,get world(){return world}, get roll(){return player.roll},
    emitCinder(p,dir,speed,damage){
      bolts.push({o:art.cinder(p,dir),dir,speed,damage,life:2.4,cinder:true})
    },
    emit(p,dir,speed,damage){
      bolts.push({o:art.ice(p,dir),dir,speed,damage,life:2.4})
    }}
  function updateUnits(dt) {
    for (const u of units){
      if(u.kind==='squid'){advanceSquid(u,dt,t,habitat);continue}
      if(u.kind==='scorpion'){if(!u.retired)advanceScorpion(u,dt,t,habitat);continue}
      if(u.tug&&!u.hp){leaveShaft(u,t,dt,art);continue}
      if(u.animal){if(!u.retired)animateCreature(u,dt,t,habitat);continue}
      if(!u.hp||u.kind==='engine')continue
      const at=u.o.position
      u.halo.rotation.z=t*(u===boss?(hot?.41:-.27):.8)
      if(u.device){
        if(u.kind==='record'||u.kind==='link')u.o.rotation.y=t*.75
        if(u.kind==='boat')u.halo.rotation.x=PI/2
        if(u.kind==='lift'||u.kind==='handle'||u.kind==='reader'){
          u.halo.visible=!reel && pos.distanceToSquared(at)>100
          if(u.kind!=='lift')u.halo.quaternion.copy(cam.quaternion)
        }
        continue
      }
      if(!u.anchor&&!u.huntsBoat){
        const a=t*.79+u.base*1.7
        at.x=u.home.x+sin(a)*(u.patrol || (u===boss?8:9))
        at.y=u.home.y+cos(a*1.7)*(u===boss?3:4)
        at.z=u.home.z+cos(a)*5
      }
      if(u.pull)applyPull(u,dt,world)
      const look=reel?cam.position:u.huntsBoat?rescue.boat.o.position:pos
      if(u.tug){
        u.o.rotation.y=Math.atan2(look.x-at.x,look.z-at.z)
        u.recoil=max(0,(u.recoil||0)-dt*6)
        u.tug.animate(t,dt,{warn:u.warn>0?1-u.warn/.88:0,hurt:u.recoil})
      }else u.o.lookAt(look)
      if(ship && u===boss) {
        u.o.rotateZ(.13*sin(t*1.6))
        ship.sync()
      }
      if(u.kind==='pump')u.o.rotation.set(0,Math.atan2(look.x-at.x,look.z-at.z),0)
      if(!reel&&!u.anchor)enemyFire(u,dt)
    }
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i], prev=b.o.position.clone(), distance=b.speed*dt
      b.o.position.addScaledVector(b.dir,distance)
      if(b.cinder)b.o.rotateZ(9*dt)
      b.life-=dt
      const wall=world.distance(prev,b.dir,distance)
      const hitDistance=(center,radiusSq)=>{
        const rel=center.clone().sub(prev)
        const offset=clamp(rel.dot(b.dir),0,distance)
        return rel.addScaledVector(b.dir,-offset).lengthSq() < radiusSq ? offset : Infinity
      }
      const pilotHit=hitDistance(pos,5.4)
      const boatHit=b.ally?hitDistance(b.ally.o.position,15):Infinity
      if(rescue?.boxes){
        const shield=coverDistance(rescue.boxes,prev,b.dir,min(wall,pilotHit))
        if(shield<=distance){
          art.flash(prev.addScaledVector(b.dir,shield),0x73faff,.65)
          b.o.removeFromParent();bolts.splice(i,1)
          continue
        }
      }
      const impact=min(pilotHit,boatHit)<=wall
      if(b.life<=0||wall<distance||impact) {
        if(b.cinder&&wall<distance&&!impact)art.flash(prev.addScaledVector(b.dir,wall),0xff8f28,.9)
        if(impact) {
          if(pilotHit<=boatHit)hurtPilot(b.damage)
          else rescue.hit(b.damage*stats.enemyDmgMul)
        }
        b.o.removeFromParent();bolts.splice(i,1)
      }
    }
  }
  function bossAttack(dt) {
    if(boss.immune){warning='先打掉两个护盾节点';pulse=null;attackDelay=2.4;return}
    if(!pulse && (attackDelay-=dt)<=0) {
      pulse={anchor:pos.clone(),left:2.65,level:boss.raised?80:66}
      sfx.sniperWarn()
    }
    if(!pulse)return
    const a=pulse.anchor,level=pulse.level
    pulse.left-=dt
    if(hot) {
      warning='热浪  '+max(0,pulse.left).toFixed(1)+'s　升到 '+level+'m 以上　当前 '+Math.round(pos.y)+'m'
    } else {
      art.line(boss.o.position,a,0xff373e,.17,.065)
      warning='钟声锁定  '+max(0,pulse.left).toFixed(1)+'s　飞出 16m　已移动 '+Math.round(pos.distanceTo(a))+'m'
    }
    if(pulse.left<=0){
      if(hot?pos.y<level:pos.distanceTo(a)<16)hurtPilot(hot?430:350)
      art.flash(hot?V(0,level,0):a,hot?0xff6122:0x87ffff,hot?22:8)
      sfx.bossLaser()
      attackDelay=boss.raised?4.0:5.2
      pulse=null
    }
  }
  function objectives(dt) {
    warning=''
    if(rescue){
      task=rescue.task;warning=rescue.warning;capture=rescue.capture
      if(rescue.done){
        if(stage===2)outcome=rescue.result()
        advance()
      }
      return
    }
    if(stage===3) {
      if(boss.hp<=0){win();return}
      if(ship){
        warning=ship.update(dt)
        task=boss.immune?'打掉机翼上的电机　'+ship.wings.filter(w=>w.hp).length:'击落巡逻炮艇'
        return
      }
      task=boss.immune?'护盾节点　'+stageCount+' / 2':'击毁'+def.boss.split(' · ')[0]
      bossAttack(dt)
      return
    }
    if((stage===0&&!hot)||(stage===1&&hot)) {
      const r=hot?30:16, near=pos.distanceTo(units[0].o.position)<r
      if(near)capture=min(1,capture+dt/(hot?16:3))
      task=near?(hot?'守住控制台':'读取记录仪')+'　'+Math.floor(capture*100)+'%':(hot?'靠近控制台':'靠近记录仪')+'　'+r+'m 内'
      if(hot && wave<2 && capture>=(wave+1)*.33){
        subtitle(def.waves[wave],4.5)
        wave++;spawn('drone',[38,58,77],15);spawn('drone',[92,43,36],16)
        sfx.subBossAlert()
      }
      if(capture>=1){sfx.relayClear();advance()}
    } else {
      const need=hot?3:2
      task=(hot?'击毁泵站':'打掉门锁')+'　'+stageCount+' / '+need
      if(stageCount>=need)advance()
    }
  }

  function move(dt,pad) {
    const p=player
    // Carry the unused fraction of a frame only during sustained fire.
    p.cd=p.cd>0?p.cd-dt:0
    for(const timer of ['salvo','dodge','roll','slash'])p[timer]=max(0,p[timer]-dt)
    const pressed=k=>Number(keys.has(k))
    const drive=clamp(pressed('KeyW')-pressed('KeyS')-(pad?.moveY||0),-1,1)
    const side=clamp(pressed('KeyD')-pressed('KeyA')+(pad?.moveX||0),-1,1)
    const lift=clamp(pressed('Space')-max(pressed('KeyC'),pressed('ControlLeft'))+(pad?.ascend?1:0)-(pad?.descend?1:0),-1,1)
    const zoom=(!blade&&(keys.has(2)||pad?.ads))?1:0
    p.aim+=(zoom-p.aim)*(1-exp(-12*dt))
    yaw+=(pressed('ArrowLeft')-pressed('ArrowRight')-(pad?.lookX||0)*1.4)*dt*1.86
    pitch=clamp(pitch+(pressed('ArrowUp')-pressed('ArrowDown')-(pad?.lookY||0)*1.3)*dt*1.32,-1.38,1.38)
    rig.rotation.set(pitch,yaw,0,'YXZ')
    aim.copy(front).applyQuaternion(rig.quaternion)
    const right=V(cos(yaw),0,-sin(yaw))
    const boost=(keys.has('ShiftLeft')||!!pad?.boost)&&!p.exhausted
    if((keys.delete('dodgeTap')||pad?.dodgeEdge)&&p.dodge<=0){
      p.dodge=1.65;p.roll=ROLL
      vel.copy(right).multiplyScalar((side||1)*70)
      sfx.dodge()
    }
    p.en=clamp(p.en+dt*(boost?-stats.enDrain:stats.enRegen),0,stats.maxEn)
    p.boost=boost
    if(p.en<1)p.exhausted=true
    else if(p.en>stats.maxEn*.22)p.exhausted=false
    const wanted=aim.clone().multiplyScalar(boost?1:drive).addScaledVector(right,side*.85)
    wanted.y+=lift*.95
    wanted.clampLength(0,1).multiplyScalar(boost?stats.boostSpeed:stats.cruiseSpeed)
    // In formation, free up both hands for aiming. Any movement input or
    // dodge overrides the tow, and the suit still collides with the world.
    rescue?.follow?.(wanted, wanted.lengthSq()>=.01 || p.roll>0)
    vel.lerp(wanted,1-exp((p.roll>.26?-2.1:-7)*dt))
    if(pad?.executeEdge)load()
    if(pad?.swapWeaponEdge||pad?.bladeToggleEdge)switchGun(1-slot)
    motion.animate({dt,t,yaw,vel,drive,side,lift,boost,roll:p.roll,slash:p.slash,loading:p.reload,
      reloadTime:stats.reloadTime,firing:keys.has(0)||!!pad?.fire,aim:p.aim,mode:blade?'blade':'gun',arsenal})
    arsenal.update(dt,p.reload,stats.reloadTime)
    rig.updateMatrixWorld(true);sample(body)
    if(rescue?.scorpion||rescue?.squid)avoidShell(rescue.scorpion||rescue.squid,pos,vel,dt)
    const event=moveSuit(world,body,pos,vel,dt)
    if(event.speed>32) {shake=.12;sfx.impact(false,.6)}
    if(leg>=0){
      if(district.field && hot && pos.y<17 && (p.heat-=dt)<=0){hurtPilot(110);p.heat=.75}
      pos.x=clamp(pos.x,-1090,1090);pos.y=clamp(pos.y,4,270);pos.z=clamp(pos.z,-1460,540)
    }else if(snow){
      pos.x=clamp(pos.x,-132,132);pos.y=clamp(pos.y,-5,135);pos.z=clamp(pos.z,-216,164)
    }else if(hot){
      const r=Math.hypot(pos.x,pos.z)
      if(r>142){pos.x*=142/r;pos.z*=142/r}
      pos.y=min(pos.y,128)
      p.heat-=dt
      if(pos.y<5&&p.heat<=0){hurtPilot(180);p.heat=.6}
    }
    rig.updateMatrixWorld(true)
    p.since+=dt
    if(p.since>stats.shieldDelay)p.shield=min(stats.maxShield,p.shield+stats.shieldRegenRate*dt)
    p.hp=min(stats.maxHp,p.hp+stats.hpRegen*dt)
    cam.fov=61+(boost?8:0)-p.aim*17
    cam.updateProjectionMatrix()
    rig.visible=follow(cam,rig,dt,p.aim)>.9
    if(shake>0) {
      cam.position.x+=sin(t*80)*shake;cam.position.y+=cos(t*62)*shake
      cam.updateMatrixWorld()
    }
    sfx.updateEngine(vel.length(),boost,true,0,0,stage===3)
  }

  function frame(dt,width,height,render=true) {
    const pad=gamepad.poll()
    if(pad?.pauseEdge){if(panel)resume();else openPanel('pause');return}
    if(panel){
      if(pad?.executeEdge)resume()
      else if(pad?.hangarEdge)leave()
      return
    }
    if(reel&&pad?.executeEdge){cut();return}
    cam.aspect=width/height
    t+=dt
    if(reel) {
      const before=elapsed
      elapsed+=dt
      if(!before)transcript.push(lines()[0])
      if(snow && reel==='outro' && before<.86 && elapsed>=.86)sfx.bridgeSignal('whistle')
      if(before<duration*.5 && elapsed>=duration*.5)transcript.push(lines()[1])
      cinematicCamera(cam,def,reel,elapsed,duration,reel==='wild'?trails:sector.routes)
      if(reel==='wild'){
        if(before<duration*.62 && elapsed>=duration*.62)sfx.creature(def.id,true,'call')
        if(render)art.flyby(cam,elapsed,duration,t,dt)
      }
      updateUnits(dt)
    }else{
      stageTime+=dt;playTime+=dt
      hit=max(0,hit-dt);hurt=max(0,hurt-dt);shake=max(0,shake-dt)
      if((messageT-=dt)<=0){const next=radio.shift();message=next?.line||'';messageT=next?.seconds||0}
      move(dt,pad)
      rescue?.update(dt,t)
      updateUnits(dt)
      if(player.hp<=0||rescue?.boat?.hp<=0){openPanel('defeat');return}
      attack(dt,pad)
      objectives(dt)
      if(reel)cinematicCamera(cam,def,reel,0,duration,reel==='wild'?trails:sector.routes)
      if(player.hp<=0){openPanel('defeat');return}
    }
    if(render){
      const progress=rescue?rescue.progress:stage===4?min(1,elapsed/duration):boss?1-boss.hp/boss.max:stageCount?stageCount/(hot?3:2):capture
      art.telegraph(reel || boss?.immune ? null : rescue?.pulse || pulse,t,ship?.wings)
      if(leg>=0)map.update(t,district.index,progress)
      else map.update(t,snow?stage:stage>=2?stage-1:stage,rescue && hot?1:progress,rescue?.route)
      rescue?.draw?.(t)
      if(snow && reel==='outro')art.landing(progress,t,dt)
      pipeline.render(scene,cam,performance.now(),def.id)
      operationHud(ctx,width,height,{def,cam,units,reel,lines:lines(),elapsed,duration,stage:step(),district:rescue?.name,transferTitle:reel==='wild'?field.title:reel==='back'?district.route.name:story.title,pilot:player,stats,blade,targetLock,
        task,warning:hot&&(leg<0&&pos.y<5||district?.field&&pos.y<17)?'高温灼伤，快向上飞！':warning,capture,pos,message,target,hit,hurt,yaw,vel,slot,rescue,primary:guns[0].weapon.zh,
        secondary:state.secondary && state.secondary!=='blade'?guns[1].weapon.zh:'光刃',progress})
    }
    art.update(dt,cam)
    if(reel && elapsed>=duration)cut()
  }

  function down(e) {
    if(e.repeat)return
    const key=e.code
    if(key==='KeyM'){sfx.toggleMute();return}
    if(key==='KeyN'){sfx.toggleBgm();return}
    if(key==='Enter'||key==='NumpadEnter'){
      if(panel && e.target?.closest?.('#op-menu button, #op-menu summary'))return
      e.preventDefault()
      if(panel)resume()
      else if(reel)cut()
      return
    }
    if(key==='Escape'||key==='KeyG'){
      if(!panel)openPanel('pause')
      else if(panel==='pause')resume()
      else leave()
      return
    }
    if(panel||reel)return
    if(key==='Digit1'||key==='Digit2')switchGun(key==='Digit1'?0:1)
    if(key==='KeyR')load()
    if(key==='KeyE')keys.add('missileTap')
    keys.add(key==='KeyQ'?'dodgeTap':key)
  }
  function pointer(e) {
    if(panel)return
    if(!document.pointerLockElement)fx.requestPointerLock?.()?.catch(()=>{})
    if(reel)return
    keys.add(e.button)
    if(!e.button)keys.add('tap')
  }
  function look(e){
    if(panel||reel||(!document.pointerLockElement&&!keys.has(0)&&!keys.has(2)))return
    const sens=.0023*(state.settings?.mouseSens||1)*(1-.42*player.aim)
    yaw-=e.movementX*sens;pitch=clamp(pitch-e.movementY*sens,-1.38,1.38)
  }
  if(checkpoint){
    playTime=checkpoint.time
    const saved=checkpoint.step
    if(saved===STAGE_COUNT-1)outcome={...checkpoint.outcome}
    if(saved>=2 && saved<STAGE_COUNT-2)startStage(1,true,saved-2)
    else startStage(saved>=STAGE_COUNT-2?saved-itinerary.length:saved,true)
  }else startStage(0)
  fx.requestPointerLock?.()?.catch(()=>{})
  return {
    frame,down,pointer,look,up:key=>keys.delete(key),blur:()=>openPanel('pause'),
  }
}
