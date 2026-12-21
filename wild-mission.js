import { Vector3 } from 'three'
import { species } from './creature-combat.js'
import { FIELD } from './wild-story.js'
import { startSquid } from './squid-combat.js'
import { startScorpion } from './scorpion-combat.js'

const V=(...p)=>new Vector3(...p)
const retire=u=>{ u.hp=0;u.o.visible=false }
const alive=u=>u.hp>0

export function fieldMission(id,index,route,{pos,spawn,art,sfx,subtitle,supply,score}){
  const path=route.path.map(p=>V(...p))
  const story=FIELD[id], [mission,events,start,middle,ending]=story.beats[index]
  const sea=id==='archive',hot=id==='forge'
  const nav=sea?'航标':hot?'引路灯':'山路灯'
  let site=0,waypoint,mark,phase,mode,at,right,forward,age,units,loot,pinned,leader,links,total
  let escort,previous,call,incident,action,incidentIndex,chargedGate=false,cradle
  const run={name:route.name,aimAt:path[1],brief:()=>subtitle(start,6),task:'',progress:0,capture:0,warning:'',done:false,update}
  const close=(p,r)=>p.distanceToSquared(pos)<r*r
  const place=(x,y,z=0)=>at.clone().addScaledVector(right,x).addScaledVector(forward,z).add(V(0,y,0))
  function device(where,name,kind='probe'){
    const u=spawn(kind,where.toArray(),1,name,true)
    u.o.lookAt(pos)
    return u
  }
  function approach(){
    const i=site*2+1
    mode=events[site];phase='approach';age=0
    at=path[i+1]
    forward=at.clone().sub(path[i]).normalize()
    right=forward.clone().cross(V(0,1,0)).normalize()
    previous=path[i-1]
    waypoint=device(path[i],mode==='chase'?'追上侦察机':nav,mode==='chase'?'scout':'beacon')
    if(mode==='chase'){
      waypoint.o.position.lerp(previous,.54)
      waypoint.o.lookAt(path[i])
    }
    if(mode==='drift'){
      // Two supply pods. Either one opens the trail, but the high one
      // grants a charged magazine without spending boost energy.
      waypoint.o.position.addScaledVector(right,18)
      call=device(path[i].clone().addScaledVector(right,-18).add(V(0,15,0)),'强化弹药','case')
      run.task='选一处补给　高处可强化弹药'
    }else run.task=mode==='chase'?'追到侦察机 16 米内':mission+'　'+(site+1)+'/5'
    run.progress=site/5
    run.capture=0
    if(id==='pass' && index===3 && site===2)sfx.bridgeSignal('whistle')
    if(site===2)subtitle(middle,6)
    if(site===4)subtitle(ending,6)
  }
  function fighter(kind,x,y,hp,name,z=0){
    const u=spawn(kind,place(x,y,z).toArray(),hp,name,true)
    u.patrol=4;u.cd=1.9+units.length*.83
    units.push(u)
    return u
  }
  function beast(big,x,y,z=0,hp=big?138:48){
    const u=fighter(big?'beast':'hunter',x,y,hp,species(id,big),z)
    u.o.lookAt(pos)
    return u
  }
  function shield(){
    links=[-1,1].map(s=>fighter('relay',21*s,-7*s,31,sea?'声呐器':hot?'点火器':'驱鸟器'))
    leader.immune=true;leader.objective=false;leader.attack=null
    run.task='打掉两侧的'+links[0].name
  }
  function begin(){
    retire(mark)
    phase='battle';units=[];loot=[];links=[];leader=pinned=null;age=0
    const side=site%2?1:-1
    switch(mode){
      case 'flock':
        for(const i of [-1,0,1])beast(false,i*19,i?7:-9,i?7:-7)
        run.task='击退成群的'+species(id,false)
        break
      case 'raid':
        beast(false,17,10);beast(false,-17,-6)
        fighter('guard',0,0,49,'偷猎船')
        run.task='击落偷猎船和追兵'
        break
      case 'net':
      case 'cage':
        // Free the animal by severing the links. Neither lock can be
        // opened by shooting the captive. It leaves under its own power.
        const messenger=id==='pass'&&index===4&&mode==='cage'
        pinned=messenger?fighter('messenger',0,0,48,'十七号'):beast(mode==='net',0,0)
        pinned.immune=true;pinned.objective=false
        for(const s of [-1,1])links.push(fighter('clamp',s*21,s*6,38,mode==='net'?'电网开关':'笼锁'))
        fighter('guard',0,18,46,'看守机')
        run.task=messenger?'打断两把锁，放走十七号':mode==='net'?'切断电网，放走'+pinned.name:'打断两把锁，打开笼子'
        break
      case 'drift':
        fighter('guard',-side*14,8,42,'巡逻机')
        beast(false,side*12,-5,4,54)
        run.task='保护补给点'
        break
      case 'brute':
        leader=beast(true,0,3)
        run.task='击退'+leader.name
        break
      case 'scorpion':
        leader=startScorpion(route.path,spawn)
        run.scorpion=leader
        units.push(leader)
        subtitle('老赵　它背上绑着电击器！打中发亮的尾刺，就有机会救它！',5,true)
        break
      case 'wreck':
        for(const s of [-1,1])fighter('relay',s*15,-6,40,'遥控炸弹')
        fighter('guard',side*13,13,36,'巡逻机')
        fighter('drone',-side*13,13,24,'拦截机')
        run.task='拆掉炸弹，清除看守'
        break
      case 'relay':
        leader=fighter('captain',0,3,87,'指挥机')
        shield()
        break
      case 'squid':
        leader=run.squid=startSquid(route.path,spawn)
        units.push(leader)
        subtitle('林岚　触手要伸过来了！快躲到黄黑相间的桅杆后面！',4.2,true)
        break
      case 'pair':
        beast(true,-side*13,-3,5,110)
        beast(false,side*16,11,-3,47)
        run.task='躲开夹击，击退两只猛兽'
        break
      case 'salvage':
        for(const s of [-1,1]){
          const u=fighter('guard',s*18,s*8,45,'运货机')
          u.box=true
        }
        beast(false,0,11)
        run.task='抢回两个货箱'
        break
      case 'chase':
        fighter('captain',0,3,86,'侦察机')
        beast(false,side*17,-7)
        run.task='拦下侦察机，击退追兵'
        break
      case 'echo':
        // The true source follows the wing of the circling animal.
        for(const s of [-1,0,1]){
          const u=fighter('relay',s*18,s?7:-12,41,'干扰器')
          if(s===(index+site)%3-1){leader=u;u.transmitting=true}
          else u.fake=true
        }
        for(const s of [-1,1])beast(false,s*14,-3,7,43)
        run.task='先打发黄光的干扰器'
        break
      case 'rescue':
        for(const s of [-1,1])beast(false,s*19,s*9)
        fighter('guard',0,1,36,'拦截机')
        run.task='击退追兵，接回救生舱'
        break
      case 'chief':
        leader=beast(true,0,4,0,203)
        leader.elite=true;leader.command=true
        leader.o.scale.setScalar(1.45);leader.radius*=1.4
        run.task='击退'+leader.name+'首领'
        break
    }
    if(mode==='squid')score('wreck')
    else if(mode==='scorpion')score('quarry')
    else if(leader?.animal)score(leader.elite?'boss':'combat')
    else if(mode==='raid'||mode==='flock')score('combat')
    total=units.filter(u=>u!==pinned&&!u.fake).reduce((sum,u)=>sum+u.max,0)
  }
  // Each district has a single reversal. Resolve it without a countdown.
  // The follow-up happens inside the cleared airspace of this encounter.
  const twists={
    archive:[
      [1,'short','诺亚　水里还有电！把电线两头的电池都拆掉！'],
      [4,'escape','搜救队　有东西顺着血腥味游过来了。快拿上潜水包！'],
      [2,'hunt','影隼　那盏灯根本不是船灯。它在用灯引我们过去！'],
      [4,'cover','看守　他们跟上来了！我来关门，你挡住他们！'],
      [1,'jaws','林岚　鱼群绕到灯塔背后了。两面都有，注意身后！'],
    ],
    forge:[
      [2,'escape','林岚　火蝠冲出笼子了，拆了那几架放火的无人机！'],
      [4,'cover','矿工　有人要炸工棚！别让他们封住出口！'],
      [1,'short','影隼　两边的刹车都烧死了。把卡住的地方打断！'],
      [3,'hunt','艇长　小心，矿车下面藏着一条龙！'],
      [0,'jaws','影隼　有人跟着小龙找过来了。先打那群偷蛋的！'],
    ],
    pass:[
      [2,'short','老周　林子里还有两根网线。上面也有鸟，别伤着它们。'],
      [4,'hunt','林岚　是雪鸮！它一直守着冰上的洞，别靠得太近。'],
      [4,'cover','守林员　是那伙人！他们回来找录音了！'],
      [3,'escape','司机　桥上的探照灯照过来了，快打掉那几架灯！'],
      [2,'jaws','影隼　十七号在往上飞。下面那群东西追得好紧！'],
    ],
  }
  function surprise(){
    const [when,kind,line]=twists[id][index]
    if(site!==when || incidentIndex===site)return false
    incidentIndex=site;incident=kind;action=0
    subtitle(line,6,true)
    supply(false);score('combat')
    run.progress=(site+.55)/5;run.capture=0
    phase='incident';age=0
    if(kind==='short'){
      run.task=sea?'断开两侧电源':hot?'打断卡住的刹车':'打开两侧捕鸟网'
      for(const s of [-1,1])fighter('clamp',s*29,s*16,39,'保险锁')
      fighter('guard',0,11,47,'巡逻机')
    }else if(kind==='hunt'){
      leader=beast(true,sideSign()*25,8,-5,152)
      leader.cd=.76
      run.task='避开突袭，击退'+leader.name
    }else if(kind==='cover'){
      run.task='护送救生舱冲出包围'
      // The pod moves along the open axis perpendicular to the approach.
      // A pilot can shield it by flying near the lit cradle.
      escortPod=device(place(-34,-6),'救生舱','capsule')
      escortPod.objective=false
      for(const s of [-1,1])fighter('guard',s*23,12,51,'拦截机')
      fighter('captain',0,-12,68,'领队')
    }else if(kind==='jaws'){
      for(const s of [-1,1])beast(false,s*26,-9,0,52)
      fighter('guard',0,18,54,hot?'偷猎船':'追踪机')
      run.task='击退两边的追兵'
    }else{
      run.task=sea?'拦住鱼群':'拦截无人机'
      for(const s of [-1,1]){
        if(sea)beast(false,s*22,8,5,57)
        else fighter('guard',s*23,5,53,hot?'纵火机':'探照灯')
      }
      fighter('drone',0,-17,29,'拦截机')
    }
    return true
  }
  function sideSign(){return site%2?1:-1}
  let escortPod
  function counterattack(){
    const threats=units.filter(u=>u!==pinned&&u.hp>0)
    if(escortPod){
      const p=escortPod.o.position
      p.copy(place(-34+68*Math.min(1,age/12),-6+3*Math.sin(age*.5)))
      escortPod.o.lookAt(pos)
      if(close(p,24)){
        art.line(p,pos,0x69faff,.12,.12)
        for(const u of threats)u.cd=Math.max(u.cd,.46)
        run.task='护盾已连上　击退追兵'
        escortPod.objective=false
      }else{
        run.task='靠近救生舱 24 米内可挡住攻击'
        escortPod.objective=true
      }
    }
    if(incident==='short' && !threats.some(u=>u.kind==='clamp') && !action){
      action=1;run.task='取回两侧的保险栓'
      for(const s of [-1,1])loot.push(device(place(s*29,s*16),'保险栓','case'))
    }
    if(threats.length)return
    if(escortPod){
      escortPod.name='接回救生舱';escortPod.objective=true
      loot.push(escortPod);escortPod=null
    }
    score('journey')
    secure()
  }
  function secure(){
    run.pulse=null
    if(incidentIndex===site&&incident==='short')run.task='取回两侧的保险栓'
    else if(mode==='squid'){
      loot.push(device(leader.wreck.point(0,-35,9),'船长的录音机','recorder'))
      subtitle('影隼　甲板上那盏红灯还亮着……是录音机！',3.4,true)
    }
    else if(mode==='rescue'&&!loot.length)loot.push(device(at,'接回救生舱','capsule'))
    else if(mode==='wreck')loot.push(device(at,'查找线索','case'))
    else if(mode!=='salvage'&&!loot.length)loot.push(device(at,site===4?'出口':'接通信号',site===4?'beacon':'probe'))
    if(incidentIndex!==site||incident!=='short')run.task=mode==='rescue'?'飞近救生舱接人':mode==='salvage'?'取回货箱':mode==='wreck'?'靠近箱子找线索':site===4?'前往出口':'飞近信号灯'
    if(mode==='squid')run.task='下潜到甲板，取回录音机'
    phase='secure';run.progress=(site+.89)/5
    if(leader?.animal||mode==='raid'||mode==='flock')score('journey')
  }
  function quarry(){
    run.capture=1-leader.hp/total
    run.progress=(site+.27+.61*run.capture)/5
    if(leader.hp && !leader.stopped){
      run.task='击退它，或打中尾刺'
      return
    }
    if(leader.hp){
      run.task='飞近 14 米拆电击器'
      if(!close(leader.o.position,14))return
      leader.freed=true;leader.immune=true;leader.objective=false
      leader.attack=null
      sfx.shieldBreak()
      art.flash(leader.o.position,0x77ffff,1.4,true)
      subtitle('老赵　它认得我！你看，电击器上有厂里的编号。带上我的弹药！',5,true)
      chargedGate=true
    }else{
      subtitle('老赵　我看见装电击器的人了，他拿着厂里的钥匙。快带我出去！',5,true)
    }
    loot.push(device(leader.den.clone().add(V(0,4,4)),'接回老赵','capsule'))
    run.task='到矿洞口接回老赵'
    phase='secure';run.capture=1;run.progress=(site+.89)/5
    score('journey')
  }
  function battle(){
    if(mode==='scorpion')return quarry()
    if(mode==='squid'){
      if(leader.snarled&&!leader.called){
        leader.called=true
        subtitle('林岚　缠住了！绕到侧面打！',2.4,true)
      }
      run.task=leader.hold>0?'触手缠住了，快反击！':leader.cloud?'避开墨雾，击退乌贼':'击退巨型乌贼'
    }
    if(mode==='echo'){
      for(const u of units)if(u.hp){
        if(u.fake&&!leader.hp)retire(u)
        if(u.animal && leader.hp)art.line(leader.o.position,u.o.position,0xffbb28,.11,.09)
      }
      if(leader.hp){
        const p=leader.o.position
        art.line(p,p.clone().add(V(0,17,0)),0xffc42c,.2,.09)
      }else run.task='击退'+species(id,false)
    }
    if(mode==='salvage')for(const u of units)if(u.box&&!u.hp){
      u.box=false;loot.push(device(u.home,'货箱','case'))
    }
    if(leader?.elite&&!leader.raised&&leader.hp<=leader.max*.5+.001){
      leader.raised=true
      shield()
      total+=links[0].max*2
      sfx.shieldRecharge()
    }
    if(links.length){
      const subject=pinned||leader
      for(const u of links)if(u.hp)
        art.line(subject.o.position,u.o.position,0x66f3ff,.132,.08)
      if(!links.some(alive)){
        sfx.shieldBreak()
        if(pinned){
          pinned.freed=true;pinned.device=true;pinned.depart=1.75
          escort=pinned
          run.task='击退剩余的看守'
        }else{
          leader.immune=false;leader.objective=true
          run.task='击退'+leader.name
        }
        links=[]
      }
    }
    const left=units.reduce((n,u)=>n+(u===pinned||u.fake?0:u.hp),0)
    run.capture=Math.max(0,1-left/total)
    run.progress=(site+.27+.61*run.capture)/5
    if(!left && !surprise())secure()
  }
  function update(dt){
    if(run.done)return
    age+=dt
    if(escort && (escort.depart-=dt)<=0){retire(escort);escort.retired=true;escort.animal.busy=false;escort.o.removeFromParent();escort=null}
    if(phase==='approach'){
      if(mode==='chase'){
        const d=previous.distanceTo(waypoint.home)
        waypoint.o.position.lerpVectors(previous,waypoint.home,Math.min(1,.46+age*14/d))
      }
      const bonus=call && close(call.o.position,15)
      if(!bonus&&!close(waypoint.o.position,16))return
      if(call)retire(call)
      call=null;retire(waypoint);supply(true,!!bonus||chargedGate)
      chargedGate=false
      sfx.shieldRecharge()
      mark=device(at,site===4?'目的地':mission)
      run.task=mission
      phase='approachSite'
      run.progress=(site+.14)/5
    }
    if(phase==='approachSite'){
      if(!close(at,83))return
      begin()
    }
    if(phase==='battle')battle()
    if(phase==='incident')counterattack()
    if(phase==='secure'){
      if(cradle){
        const pod=cradle.o.position
        pod.lerp(pos.clone().add(V(0,-7,0)),1-Math.exp(-dt*6))
        pod.y=Math.max(cradle.home.y,pod.y)
        art.line(pod,pos,0x8bffeb,.052,.055)
      }
      for(const u of loot)if(u.hp&&close(u.o.position,15)){
        if(mode==='squid'){
          subtitle('船长的录音　孩子们都上岸了。要是有人来问，就说我跟船一起沉了。',5.5,true)
          run.squid=null
        }
        if(mode==='scorpion'&&u.kind==='capsule'){
          // The next ridge is behind the mine roof. Hoist the survivor
          // clear of the beams before pointing the pilot down the valley.
          cradle=u;u.objective=false;u.halo.visible=false
          loot=[device(at,'撤离点','beacon')]
          run.task='带老赵升到井口上方'
          sfx.relayClear()
          return
        }
        retire(u);sfx.relayClear();art.flash(u.o.position,art.color,1.6,true)
      }
      if(!loot.some(alive)){
        if(cradle){
          retire(cradle);cradle=null;run.scorpion=null
          subtitle(chargedGate?'老赵　我安全了。下个补给点有一匣穿甲弹，留给你了。':'老赵　我安全了。快去工棚，那个人把钥匙带走了。',4)
        }
        supply(false)
        if(++site===5)run.done=true
        else approach()
      }
    }
  }
  approach()
  return run
}
