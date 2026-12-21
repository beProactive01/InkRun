import { Vector3 } from 'three'
import { SECTORS } from './sector-content.js'
import { lowerBox } from './shaft-rescue.js'

const V = (...p) => new Vector3(...p)
const retire = u => { u.hp = 0; u.o.visible = false }
const live = u => u.hp > 0
const clamp = n => Math.max(0,Math.min(1,n))

// All offsets are in the local flight frame. A site can face any direction,
// including back towards a previous district or down an elevator shaft.
export function sectorMission(id, index, route, {pos, spawn, art, sfx, subtitle, hurtPilot, supply, world}) {
  const path = route.path.map(p => V(...p))
  const sites = SECTORS[id].sites[index]
  const hot = id === 'forge', snow = id === 'pass'
  const shaft=hot&&index===1
  const run = { name:route.name, aimAt:path[1], task:'', warning:'', capture:0, progress:0,
    approach:true, done:false, update, brief:() => subtitle(sites[0][3],5) }
  let site = 0, gate, end, at, across, mode, action, foes, links, pickups, primary, traps
  let shielded, alarm, total, finale, decoys
  const near = (u,r) => pos.distanceToSquared(u.o.position) < r*r
  const offset = (x,y) => at.clone().addScaledVector(across,x).add(V(0,y,0)).toArray()
  function beacon(kind,where,label) {
    const node = spawn(kind,where,1,label,true)
    node.o.lookAt(pos)
    return node
  }
  function approach(){
    const i=site*2+1
    const [name,label,rule,line]=sites[site]
    at=path[i+1]
    across=at.clone().sub(path[i]).cross(V(0,1,0)).normalize()
    action=label;mode=rule
    gate=beacon('guide',path[i].toArray(),name)
    gate.o.lookAt(path[i-1])
    run.task='穿过'+name+'光圈　'+(site+1)+'/3'
    run.approach=true
    run.progress=site/3
    run.capture=0
    if(site)subtitle(line,5)
  }
  function fight(kind,x,y,hp,name,goal=true){
    const u=spawn(kind,offset(x,y),hp,name,goal)
    u.patrol=2.5
    u.cd=1.4+foes.length*.68
    foes.push(u)
    return u
  }
  function lock(units){
    links=units
    shielded=primary.immune=true
    primary.objective=false
    primary.shield.visible=true
  }
  function unlock(){
    shielded=primary.immune=false
    primary.shield.visible=false
    primary.objective=true
    sfx.shieldBreak()
    art.flash(primary.o.position,0x52faff,2,true)
  }
  function begin(){
    run.approach=false
    end.o.visible=end.objective=false
    foes=[];links=[];pickups=[];traps=[];decoys=[]
    shielded=finale=false;primary=null;alarm=3.8
    const side=(site+index)%2?1:-1
    // All contacts at a site have to be resolved before the switch is safe.
    switch(mode){
      case 'salvage':
        for(const sign of [-1,1]){
          const carrier=fight(shaft?'tug':'guard',sign*12,sign*6,47,'运输机')
          carrier.cargo=true
          // The paired haulers in the trench keep firing during retrieval.
          if(id==='archive'&&index===1)carrier.shotDamage=42
        }
        fight('drone',0,10,31,'拦截机')
        run.task='击落运输机，收回两件物品'
        if(shaft){
          run.boxes=pickups
          run.task='打黄锁或击落运输机，收回药箱'
          subtitle('艇长　打断机腹下的黄锁！药箱的护盾能帮你挡子弹。',4,true)
        }
        break
      case 'mine':
        for(const sign of [-1,1])fight('guard',sign*10,6,41,'布雷机')
        for(let i=-1;i<=1;i++)traps.push(fight('charge',i*13,-7+Math.abs(i)*4,20,'追踪雷'))
        run.task='击毁布雷机和追踪雷'
        break
      case 'decoy':
        for(const sign of [-1,0,1]){
          const u=fight('relay',sign*14,sign?6:-9,48,'发报机')
          if(sign===(index*2+site)%3-1)primary=u
          else decoys.push(u)
        }
        for(const sign of [-1,1])fight('guard',sign*9,-3,39,'巡逻机')
        primary.transmitting=true
        run.task='打掉连着黄线的发报机'
        break
      case 'vent':
        primary=fight('relay',0,4,55,'排气阀')
        lock([-1,1].map(s=>fight('clamp',s*11,-4,25,'铁箍')))
        fight('guard',side*12,8,38,'焊接机')
        run.task='打断两道铁箍，关掉排气阀'
        break
      case 'cross':
        for(const sign of [-1,1])fight('relay',sign*7,sign*13,43,'天线')
        fight('guard',12,-5,36,'巡逻机')
        fight('drone',-12,5,28,'拦截机')
        run.task='打掉上下两根天线和巡逻队'
        break
      case 'sonar':
      case 'cool':
        primary=fight('relay',0,0,69,hot?'冷却开关':'水下开关')
        lock([beacon('probe',offset(14*side,-6),hot?'冷却水':'探测器')])
        fight('guard',-side*10,8,46,'巡逻机')
        fight('drone',-side*11,-6,27,'拦截机')
        run.task=hot?'取冷却水，浇灭火焰':'靠近探测器，解除干扰'
        break
      case 'link':
        primary=fight('captain',0,0,59,'指挥机')
        lock([-1,1].map(s=>fight('guard',s*12,s*6,40,'护航机')))
        run.task='先打两侧的护航机'
        break
      case 'warden':
        primary=fight('captain',0,0,117,hot?'拆船机':snow?'跟踪机':'封锁船')
        primary.command=true
        primary.o.scale.setScalar(1.24)
        primary.radius=5.5
        finale=true
        sfx.subBossAlert()
        run.task='击毁'+primary.name
        break
    }
    total=foes.filter(u=>!decoys.includes(u)).reduce((n,u)=>n+u.max,0)+(finale?2*35*primary.max/117:0)
  }

  // Water charges follow the suit, so an early dodge doesn't consume them.
  // Once armed, their blast location is fixed. They can still be shot.
  function mines(dt){
    let nearest=Infinity
    for(const u of traps){
      if(!u.hp)continue
      const p=u.o.position,d=p.distanceTo(pos)
      if(u.fuse==null && d>8){
        const target=p.clone().lerp(pos,Math.min(1,dt*5.6/d))
        if(target.distanceToSquared(at)<27*27 && world.distance(p,target.clone().sub(p).normalize(),3)>=3)p.copy(target)
        continue
      }
      u.fuse=(u.fuse??(1.65+.45*traps.indexOf(u)))-dt
      nearest=Math.min(nearest,u.fuse)
      if(u.fuse<0){
        if(d<12 && world.distance(p,pos.clone().sub(p).normalize(),d)>=d-.05)hurtPilot(120)
        art.flash(p,0xff5335,5)
        sfx.explode(.9,'normal')
        retire(u)
      }
    }
    if(nearest<Infinity){
      const u=traps.find(u=>u.hp&&u.fuse===nearest)
      if(u)run.pulse={anchor:u.o.position,radius:12,left:nearest}
      run.warning='追踪雷　飞出红圈或闪避　'+Math.max(0,nearest).toFixed(1)+'s'
    }else run.pulse=null
  }
  function danger(dt) {
    if(!finale && !['vent','cross','sonar','cool'].includes(mode))return
    if(!run.pulse && (alarm-=dt)<=0){
      run.pulse={anchor:pos.clone(),left:2.35,radius:13,level:pos.y+4,local:true}
      sfx.sniperWarn()
    }
    const pulse=run.pulse
    if(!pulse)return
    const d=pos.distanceTo(pulse.anchor)
    const inRange=hot ? Math.abs(pos.y-pulse.anchor.y)<6 && d<32 : d<13
    const warn=hot?'蒸汽喷出　上升或下降 6 米':snow?'炮击　离开红圈':'水下爆破　离开红圈'
    pulse.left-=dt
    run.warning=inRange?warn+'　'+Math.max(0,pulse.left).toFixed(1)+'s':'已离开危险区'
    if(pulse.left<=0){
      if(inRange)hurtPilot(190)
      art.flash(pulse.anchor,hot?0xff7434:0x77dfff,6)
      sfx.bossLaser()
      run.pulse=null;alarm=finale?3:5
    }
  }
  function battle(dt,t) {
    if(mode==='mine')mines(dt)
    if(mode==='decoy'){
      if(primary.hp){
        for(const u of foes)if(u.kind==='guard' && u.hp)
          art.line(primary.o.position,u.o.position,0xffbd32,.10,.07)
        // An independent uplink remains visible when both escorts are gone.
        const p=primary.o.position
        art.line(p,p.clone().add(V(0,12+3*Math.sin(t*5),0)),0xffc031,.16,.07)
        for(const u of decoys)if(!u.hp && !u.tripped){
          u.tripped=true
          run.warning='打中了假目标'
          const drone=fight('drone',u.home.clone().sub(at).dot(across),6,19,'增援机')
          total+=drone.max
          sfx.subBossAlert()
        }
      }else{
        for(const u of decoys)retire(u)
        run.task='清除剩余敌机'
      }
    }
    if(mode==='salvage'){
      for(const carrier of foes)if(carrier.cargo && !carrier.hp){
        carrier.cargo=false
        if(shaft){
          const p=carrier.o.position.clone()
          p.y-=9
          const box=beacon('medkit',p.toArray(),'药箱')
          box.heading=carrier.o.rotation.y
          box.secured=!!carrier.released
          pickups.push(box)
          if(box.secured)sfx.tug('drop')
        }else pickups.push(beacon('case',carrier.home.toArray(),'回收箱'))
      }
      if(shaft)for(const box of pickups)if(box.hp)lowerBox(box,t,dt)
      for(const u of pickups)if(u.hp && near(u,shaft?6:10)){
        retire(u)
        supply(false)
        if(shaft)sfx.tug('caught')
        art.flash(u.o.position,art.color,1.2,true)
        if(!shaft)sfx.relayClear()
      }
      if(!foes.some(live))run.task=(shaft?'飞到药箱 6 米内　':'靠近回收箱　')+pickups.filter(u=>!u.hp).length+' / 2'
      else if(shaft&&pickups.length===2)run.task='击退拦截机'
    }
    if(finale && !primary.raised && primary.hp>0 && primary.hp<=primary.max*.55){
      primary.raised=true
      lock([-1,1].map(s=>fight('relay',s*13,-s*6,35,hot?'散热器':snow?'天线':'电池')))
      run.task='打掉两侧的'+links[0].name
      sfx.shieldRecharge()
    }
    if(shielded){
      for(const u of links)if(u.hp){
        art.line(u.o.position,primary.o.position,0x60edff,.099,.075)
        if(u.device && near(u,10)){
          retire(u);supply(false)
        }
      }
      if(!links.some(live)){
        unlock()
        run.task='打掉'+primary.name
      }
    }
    if(primary && !primary.hp && foes.some(live))run.task='击退剩余敌机'
    if(!foes.some(live)){
      run.pulse=null
      if(pickups.some(live))return
      end.o.visible=end.objective=true
      run.task='靠近'+end.name+'，'+action
      run.progress=(site+.88)/3
      run.capture=1
      if(mode==='salvage'||near(end,12)){
        retire(end)
        art.flash(end.o.position,art.color,1.4,true)
        sfx.relayClear()
        // Grant the magazine after the last hostile and both crates. The
        // debrief must survive the immediate switch to the next district.
        if(shaft&&mode==='salvage'){
          const rescued=pickups.filter(b=>b.secured).length
          run.delivery=rescued===2?'艇长　两箱药都保住了！穿甲弹已经装好了。':
            rescued===1?'艇长　只剩一箱药能用。先送去救孩子。':'艇长　药瓶都碎了。把那副小手套留给我吧。'
          if(rescued===2)sfx.tug('reverse')
          supply(rescued===2,rescued===2)
        }else supply(false)
        if(++site===3)run.done=true
        else approach()
      }
      return
    }
    danger(dt)
    const left=foes.reduce((sum,u)=>sum+(decoys.includes(u)?0:u.hp),0)
    const future=finale&&!primary.raised?70*primary.max/117:0
    run.capture=clamp(1-(left+future)/total)
    run.progress=(site+.25+.6*run.capture)/3
  }
  function update(dt,t){
    run.warning=''
    if(run.done)return
    if(run.approach){
      if(gate.hp){
        if(!near(gate,10))return
        retire(gate)
        supply(true)
        sfx.shieldRecharge()
        art.flash(gate.o.position,art.color,1,true)
        end=beacon('probe',at.toArray(),hot?'控制箱':snow?'接收器':'信号灯')
        run.task=action
        run.progress=(site+.15)/3
      }
      if(!near(end,48))return
      begin()
    }
    battle(dt,t)
  }
  approach()
  return run
}
