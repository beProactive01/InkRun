import { Vector3 } from 'three'

// Mountain pass. Fly north along the deck, carry starter current under
// the bridge, then choose whether to detour for the stranded line worker.
export const PASS = {
  mines: [[0,50,100],[-6,47,68],[1,46,47]],
  circuit: [[-65,40,32],[-65,6,0],[-29,6,0],[17,6,0],[65,6,0],[64,42,-42]],
  worker: [61,35,-81], lever: [0,44,-102],
}
const remove = u => { u.hp=0;u.o.visible=false }
const close = (pos,u,r) => pos.distanceToSquared(u.o.position)<=r*r

export function passMission(stage,{pos,spawn,art,sfx,subtitle}){
  const run={progress:0,capture:0,task:'',warning:'',done:false,update,worker:false,
    result:()=>({worker:run.worker})}
  let index=0,goal,cover,lever,worker,remaining=0,reinforced=false
  const gates=[]
  let returnTime=0
  const here=new Vector3(),normal=new Vector3(),prev=pos.clone()
  const hint=new Vector3()
  if(stage===0){
    layMine()
  } else if(stage===1){
    run.task='飞进第一个供电环'
    for(const [i,p] of PASS.circuit.entries()){
      const gate=spawn('conduit',p,1,'供电环 '+(i+1),i===0)
      gate.o.visible=i<=1
      gate.o.lookAt(hint.fromArray(i?PASS.circuit[i-1]:[0,46,47]))
      gate.o.scale.setScalar(i?.69:1)
      gates.push(gate)
    }
    goal=gates[0]
  } else {
    worker=spawn('lift',PASS.worker,1,'老周',true)
    lever=spawn('handle',PASS.lever,1,'通车开关',true)
    run.task='先救老周或直接通车'
    spawn('guard',[30,63,-88],33)
    spawn('drone',[39,48,-104],20)
    goal=worker
  }
  run.aimAt=goal.o.position
  function layMine(){
    run.task='先打护航机　'+index+' / 3'
    const [x,y,z]=PASS.mines[index]
    goal=spawn('mine',[x,y,z],24,'悬浮炸弹',false)
    goal.immune=true
    const side=index===1?1:-1
    cover=spawn('guard',[x+side*(index===0?8:13),y+9,z-3],24,'护航机',true)
    cover.patrol=3
    if(index===1)spawn('drone',[-6,66,32],14)
    if(index===2)spawn('drone',[6,59,8],16).patrol=5
  }
  function mines(){
    if(cover.hp){
      art.line(cover.o.position,goal.o.position,0x74eaff,.105,.065)
      return
    }
    if(goal.immune){
      goal.immune=false;goal.objective=true
      sfx.shieldBreak()
      run.task='打掉炸弹　'+index+' / 3'
    }
    if(!goal.hp){
      index++
      if(index===1)subtitle('司机　那人穿着抢修队的衣服，是老周！我认识他。',4)
      if(index===2)subtitle('老周　别开灯！他们用桥灯给炮艇指路！',4)
      if(index===3) {
        goal=spawn('reader',PASS.mines[2],1,'桥上配电箱',true)
        run.task='靠近配电箱　12 米内'
        sfx.relayClear()
      } else layMine()
    }
    run.progress=index/4
    if(index===3 && close(pos,goal,12))run.done=true
  }
  function circuit(dt){
    const at=goal.o.position
    // Swept segment check prevents a boost from skipping a ring on a slow frame.
    goal.o.getWorldDirection(normal)
    const d0=hint.subVectors(prev,at).dot(normal),d1=hint.subVectors(pos,at).dot(normal)
    here.copy(pos)
    if(d0*d1<0)here.lerpVectors(prev,pos,d0/(d0-d1))
    prev.copy(pos)
    if((d0*d1<=0 || Math.abs(d1)<.45) && here.distanceToSquared(at)<=7**2){
      remove(goal)
      if(index<gates.length-1)sfx.bridgeSignal(index)
      art.flash(at,0x8afadc,1.6,true)
      index++;run.progress=index/gates.length
      run.warning=''
      if(index===gates.length){run.done=true;sfx.bridgeSignal();return}
      if(index===1)subtitle('老周　桥下有备用电线。顺着灯飞，把电送到对岸。',4)
      goal=gates[index];goal.objective=true;goal.o.scale.setScalar(1)
      if(gates[index+1])gates[index+1].o.visible=true
      remaining=8
    }
    if(remaining<=0)return
    remaining-=dt
    if(remaining<=0){
      // A break in the circuit only loses one span, never the whole crossing.
      goal.objective=false;goal.o.scale.setScalar(.69)
      if(gates[index+1])gates[index+1].o.visible=false
      goal=gates[--index];goal.hp=1;goal.objective=goal.o.visible=true
      goal.o.scale.setScalar(1)
      run.progress=index/gates.length;remaining=0
      run.task='飞回第 '+(index+1)+' 个环接电'
      run.warning=''
      subtitle('林岚　断电了！退回上个环接上电。',3,true)
      sfx.shieldBreak()
      return
    }
    run.task=index?'供电环　'+index+' / 6　'+remaining.toFixed(1)+'s':'飞进第一个供电环'
    run.warning=index && remaining<3?'快穿过下一个环':''
  }
  function crossing(dt){
    const lifting=worker.hp && close(pos,worker,14)
    const opening=close(pos,lever,12)
    if(run.worker){
      returnTime=Math.min(1,returnTime+dt/4.6)
      worker.o.position.x=PASS.worker[0]+44*returnTime*returnTime*(3-2*returnTime)
    }
    if(lifting){
      run.lift=Math.min(1,(run.lift||0)+dt/8)
      worker.o.position.y=PASS.worker[1]+9*run.lift
      art.line(pos,worker.o.position,0x72f3fa,.085,.08)
      if(run.lift>=1){
        worker.hp=0;worker.objective=false;run.worker=true
        if(worker.halo)worker.halo.visible=false
        sfx.relayClear()
        subtitle('老周　谢了！炮艇的左翼接着我的电缆，我能断它的电。',5,true)
      }
    }
    worker.o.userData?.winch?.()
    if(opening) {
      run.progress=Math.min(1,run.progress+dt/10)
      if(!reinforced){
        reinforced=true
        spawn('drone',[-33,44,-118],22)
        spawn('guard',[34,61,-120],26)
        subtitle(run.worker?'司机　老周上车了！我开过去，你守住开关！':'司机　救援队去接老周。你守住开关，我开车！',4,true)
      }
      if(run.progress>=1){run.done=true;sfx.bridgeSignal()}
    }
    run.capture=lifting?run.lift:run.progress
    const pct=Math.floor(run.capture*100)+'%'
    run.task=lifting?'拉起吊篮　'+pct:opening?'守住开关　'+pct
      :run.progress?'返回开关　'+pct:run.worker?'靠近开关　12 米内':'先救老周或直接通车'
  }
  function update(dt){
    if(run.done||dt<=0)return
    if(stage===0)mines()
    else if(stage===1)circuit(dt)
    else crossing(dt)
  }
  return run
}

// Twin wing generators track the gunship. Sweeping fire is locked to the
// pilot's altitude at the warning, so climbing and diving both work.
export function gunship({boss,pos,spawn,art,sfx,subtitle,hurtPilot,worker}){
  const wings=[]
  let timer=3.8,sweep=null,assisted=false
  const center=new Vector3(),left=new Vector3(),right=new Vector3()
  function raise(){
    boss.immune=true;boss.objective=false
    for(const sign of [-1,1]){
      const wing=spawn('engine',boss.o.position.toArray(),36,sign<0?'左翼电机':'右翼电机',true)
      wing.sign=sign;wings.push(wing)
    }
    sfx.shieldRecharge()
    subtitle(worker?'老周　左边交给我！你打右边！':'林岚　炮艇开盾了！打掉两翼的电机！',4,true)
    sync()
  }
  function sync(){
    for(const u of wings){
      u.o.position.set(13*u.sign,1.1,1.5).applyQuaternion(boss.o.quaternion).add(boss.o.position)
      u.o.quaternion.copy(boss.o.quaternion)
    }
  }
  function update(dt){
    if(boss.immune){
      if(worker&&!assisted){
        assisted=true
        const port=wings[0]
        remove(port);art.flash(port.o.position,0x60fffc,4);sfx.bridgeSignal()
      }
      if(wings.every(u=>!u.hp)){
        boss.immune=false;boss.objective=true
        sfx.shieldBreak();timer=1.5
      }
    }
    if(!sweep && (timer-=dt)<=0){
      sweep={height:pos.y,left:boss.raised?1.95:2.5}
      sfx.sniperWarn()
    }
    if(!sweep)return ''
    sweep.left-=dt
    const h=sweep.height
    center.set(0,h,pos.z)
    for(const side of [-1,1]){
      left.set(-140,h+side*7,pos.z-10)
      right.set(140,h+side*7,pos.z-10)
      art.line(left,right,0xff3146,.095,.065)
      art.line(boss.o.position,side<0?left:right,0xff733e,.08,.08)
    }
    const exposed=Math.abs(h-pos.y)<7
    if(sweep.left<=0){
      if(exposed)hurtPilot(290)
      for(let i=-3;i<=3;i++){
        left.set(-140,h+i*1.9,pos.z)
        right.set(140,h+i*1.9,pos.z)
        art.line(left,right,0xff563e,.52,.32)
      }
      art.flash(center,0xff8b42,2.8);sfx.bossLaser()
      timer=boss.raised?3.4:4.6;sweep=null
      return ''
    }
    return exposed?'炮艇扫射　向上或向下飞出红线　'+sweep.left.toFixed(1)+'s':'已避开扫射　'+sweep.left.toFixed(1)+'s'
  }
  return {raise,sync,update,wings,get sweep(){return sweep}}
}
