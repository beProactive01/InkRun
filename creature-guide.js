import * as T from 'three'
import { animateCreature, species } from './creature-combat.js'
import { advanceScorpion } from './scorpion-combat.js'
import { squidPose, LASH_WINDUP, LASH_DURATION, INK_WINDUP, INK_DURATION } from './squid-combat.js'
import { operationArt } from './operation-art.js'
import { OPERATIONS } from './instance-content.js'

// Camera distance, azimuth and elevation are specific to each silhouette.
// The live specimen uses the mission rig, hit effects and attack timeline.
const entries=[
  ['archive','hunter',12.7,.66,.38,'放电','两边的鳍开始发亮时，电鳐正在瞄准。等电光聚到嘴边，向侧面飞开。'],
  ['archive','beast', 23.6,.76,.15,'吸水撕咬','头上的灯会晃动。它一张嘴，附近的机甲就会被吸过去。横向闪避，绕到它身后。'],
  ['forge','hunter',  12.4,.56,.14,'扑击','火蝠先收起翅膀，再猛扑过来。等它收翅再闪，注意身后跟来的第二只。'],
  ['forge','beast',   28.2,.68,.16,'喷火','火龙抬头吸气后，会横扫前方。向上飞过火焰，等它收口再靠近。'],
  ['pass','hunter',   11.4,.61,.18,'俯冲','雪鹰会先抬高身体，再收翅俯冲。向侧面闪开，趁它转弯时反击。'],
  ['pass','beast',    28.5,.61,.12,'发射冰刺','它会抬起双爪，连续打出两排冰刺。向上或向下飞，躲过第一排后别急着回头。'],
  ['forge','scorpion',31.5,.90,.31,'火球和钳击','打中发亮的尾刺，阻止它发射火球。趁它趴下，飞近拆掉电击器。双钳张开时向侧面闪避。','火山蝎','第 7 段 · 采石场'],
  ['archive','squid',36,.94,.28,'触手和喷墨','触手向后卷时，横移到沉船的桅杆后面，让触手缠住桅杆。它喷墨时，尽快飞出黑雾。','巨型乌贼','第 7 段 · 沉船滩'],
].map(([area,kind,distance,azimuth,elevation,move,hint,name,location='第 6 至 10 段'])=>({
  area,kind,distance,azimuth,elevation,move,hint,location,
  name:name??species(area,kind==='beast'),
}))
export const creatureCount=entries.length
const colors={archive:'#60ebff',forge:'#ffac60',pass:'#b9caff'}
const V=(...p)=>new T.Vector3(...p)
const clamp=T.MathUtils.clamp

// Play both arms in sequence, then let the ink disperse before returning
// to the resting view. All three attacks use their in-game rig timings.
const cloudTime=1.55
const squidDuration=2*LASH_DURATION+Math.max(INK_DURATION,INK_WINDUP+cloudTime)
function previewSquid(unit,dt,clock,art,sfx){
  const a=unit.attack
  a.age+=dt
  const step=Math.min(2,Math.floor(a.age/LASH_DURATION))
  const ink=step===2,age=a.age-step*LASH_DURATION
  if(step!==a.step){
    a.step=step
    a.fired=false
    a.aim.set(ink?0:step?3:-3,0,17)
    if(!ink)sfx.squid?.('windup',true)
  }
  const pose=squidPose(ink?'ink':'lash',age)
  pose.side=ink?0:step
  if(!ink&&age>=LASH_WINDUP)pose.aim=a.aim
  unit.animal.animate(clock,dt,pose)
  if(!a.fired&&age>=(ink?INK_WINDUP:LASH_WINDUP)){
    a.fired=true
    sfx.squid?.(ink?'ink':'lash',true)
    if(ink){
      const at=unit.animal.mouth
      if(!unit.cloud){
        unit.cloud=art.inkCloud(at,V(0,0,1))
        unit.cloudRoot=unit.cloud.parent
      }else unit.cloudRoot.add(unit.cloud)
      unit.origin=at.clone()
    }
  }
  if(ink&&a.fired){
    const f=clamp((age-INK_WINDUP)/cloudTime,0,1)
    const cloud=unit.cloud
    cloud.position.copy(unit.origin)
    cloud.position.z+=8*(1-(1-f)**3)
    cloud.rotation.z=-.27*(age-INK_WINDUP)
    cloud.scale.setScalar(4*T.MathUtils.smoothstep(f,0,.55))
    cloud.material.uniforms.age.value=f
    if(f>=1)cloud.removeFromParent()
  }
  if(a.age>=squidDuration)unit.attack=null
}

function backdrop(scene){
  const tint={value:new T.Color()},aspect={value:1},center={value:new T.Vector2()}
  const material=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{tint,aspect,center},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 coord;
      uniform vec3 tint;
      uniform float aspect;
      uniform vec2 center;
      float mark(float d,float r){
        return 1.-smoothstep(0.,max(.0013,1.35*fwidth(d)),abs(d-r));
      }
      void main(){
        vec2 p=(coord-center)*vec2(aspect,1.);
        float d=length(p);
        vec3 c=vec3(.002,.005,.013)+tint*(.007+.145*exp(-6.5*d*d));
        c+=tint*.024*smoothstep(.3,.85,coord.y)*exp(-4.*p.x*p.x);
        float a=atan(p.y,p.x);
        float ticks=step(.90,fract(a*28.64789))*(step(.357,d)-step(.37,d));
        float mainTicks=step(.94,fract(a*5.72958))*(step(.341,d)-step(.369,d));
        float rim=.04*mark(d,.372)+.014*mark(d,.302)+ticks*.034+mainTicks*.084;
        vec2 cells=fract(p*23.)-.5;
        c+=tint*(rim+.024*(1.-smoothstep(.008,.034,length(cells))));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        gl_FragColor=vec4(c*(.968+.064*grain),1.);
      }`,
  })
  const bg=new T.Mesh(new T.PlaneGeometry(2,2),material)
  bg.frustumCulled=false;bg.renderOrder=-1000;scene.add(bg)
  return {tint,center,aspect,dispose(){material.dispose();bg.geometry.dispose()}}
}

export function openCreatureGuide(root,id,sfx,onBack) {
  const panel=document.createElement('section')
  panel.className='wild-guide'
  panel.setAttribute('aria-label','生物图鉴')
  panel.innerHTML=`
    <header><button class="wg-back">‹　返回机库</button><span>生物图鉴　 /　 拖动旋转　·　滚轮缩放</span></header>
    <article><small></small><h1></h1><p></p>
      <div><button class="wg-show"></button><button class="wg-hold">暂停动作</button><button class="wg-home">还原视角</button></div>
    </article>
    <nav aria-label="选择生物">${entries.map(({name},i)=>`<button data-animal="${i}"><small>0${i+1}</small>${name}</button>`).join('')}</nav>`
  const source=document.activeElement
  root.classList.add('studying')
  root.append(panel)
  const el=s=>panel.querySelector(s)
  const show=el('.wg-show'),hold=el('.wg-hold')
  const buttons=Array.from(panel.querySelectorAll('[data-animal]'))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.08,300)
  const bg=backdrop(scene),focus=V()
  const stacked=window.matchMedia('(max-aspect-ratio:6/5), (max-width:800px) and (min-height:530px)')
  let current,entry,unit,art,env,angle,pitch,dist,clock=0,drag,paused=false
  const shots=[]
  function reset(){
    dist=entry.distance;angle=entry.azimuth;pitch=entry.elevation
  }
  function stopVoice(){
    if(entry?.kind==='scorpion')sfx.scorpion?.('stop',true)
    if(entry?.kind==='squid')sfx.squid?.('stop',true)
  }
  function stopEffects(){
    stopVoice()
    unit?.cloud?.removeFromParent()
    for(const shot of shots)shot.o.removeFromParent()
    shots.length=0
  }
  function freeze(value){
    paused=value
    hold.textContent=paused?'继续动作':'暂停动作'
    if(paused)stopVoice()
  }
  function choose(i){
    stopEffects()
    current=(i+entries.length)%entries.length
    entry=entries[current]
    const {area,kind,move,hint,name}=entry
    if(art)art.dispose()
    reset();freeze(false)
    bg.tint.value.set(colors[area])
    panel.style.setProperty('--accent',colors[area])
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(current===j)))
    el('article small').textContent=OPERATIONS[area].title+'　 /　 '+entry.location
    el('h1').textContent=name
    el('p').textContent=hint
    show.textContent='演示'+move
    art=operationArt(scene,null,area==='forge',area==='pass')
    unit={...art.unit(kind,V()),home:V(),hp:1,base:0}
    env={id:area,pos:V(0,0,unit.large?27:13),vel:V(),art,sfx,
      world:{distance:(_p,_dir,length)=>length},hurtPilot:()=>{},
      emit(p,d,speed){shots.push({o:art.ice(p,d),v:d.multiplyScalar(speed),life:1.4})}}
    if(kind==='scorpion'){
      env.roll=0
      env.sfx={scorpion:cue=>sfx.scorpion?.(cue,true)}
      // Slow only the preview's projectile travel so the whole volley
      // remains visible beside the description at gallery scale.
      env.emitCinder=(p,d,speed)=>shots.push({o:art.cinder(p,d),v:d.multiplyScalar(speed*.36),life:.8})
    }
  }
  function attack(type){
    unit.attack={type,age:0,from:unit.o.position.clone(),aim:env.pos.clone(),fired:0,hit:false}
    if(type)env.sfx.scorpion(type==='sting'?'windup':'raise')
    else sfx.creature(entry.area,unit.large,'call')
  }
  function play(){
    stopEffects()
    freeze(false)
    unit.o.position.set(0,0,0)
    unit.o.quaternion.identity()
    unit.turn=null
    env.vel.set(0,0,0)
    if(entry.kind==='squid')unit.attack={age:0,aim:V()}
    else attack(entry.kind==='scorpion'?'sting':undefined)
  }
  buttons.forEach((button,i)=>button.onclick=()=>choose(i))
  el('.wg-back').onclick=onBack
  show.onclick=play
  hold.onclick=()=>freeze(!paused)
  el('.wg-home').onclick=reset
  choose(entries.findIndex(({area})=>area===id))
  show.focus({preventScroll:true})
  panel.onpointerdown=e=>{
    if(e.target.closest('button'))return
    panel.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
  panel.onpointermove=e=>{
    if(!drag)return
    angle-=(e.clientX-drag[0])*.009
    pitch=clamp(pitch+(e.clientY-drag[1])*.007,-1.39,1.39)
    drag=[e.clientX,e.clientY]
  }
  panel.onlostpointercapture=()=>{drag=null}
  panel.onwheel=e=>{
    e.preventDefault()
    dist=clamp(dist*Math.exp(e.deltaY*.001),entry.distance*.55,entry.distance*1.7)
  }
  return {
    key(e){
      if(e.code==='Escape'||e.code==='KeyG'){e.preventDefault();if(!e.repeat)onBack()}
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault()
        choose(current+(e.code==='ArrowRight'?1:-1))
        buttons[current].focus({preventScroll:true})
      }
    },
    frame(pipeline,now,dt,w,h){
      if(!paused){
        clock+=dt
        if(entry.kind==='squid'&&unit.attack){
          previewSquid(unit,dt,clock,art,sfx)
        }else if(entry.kind==='scorpion'&&unit.attack){
          const type=unit.attack.type
          advanceScorpion(unit,dt,clock,env)
          if(!unit.attack&&type==='sting')attack('claw')
        }else if(unit.attack||unit.turn)animateCreature(unit,dt,clock,env)
        else{
          unit.o.position.multiplyScalar(Math.exp(-4*dt))
          unit.o.quaternion.slerp(identity,1-Math.exp(-6*dt))
          unit.animal.animate(clock,dt,{speed:entry.kind==='scorpion'?0:.55})
        }
        for(let i=shots.length-1;i>=0;i--){
          const b=shots[i]
          b.o.position.addScaledVector(b.v,dt)
          if((b.life-=dt)<=0){b.o.removeFromParent();shots.splice(i,1)}
        }
        art.update(dt,camera)
      }
      const compact=stacked.matches,narrow=window.innerWidth<=1100
      const wideArms=entry.kind==='squid'&&narrow&&!compact
      const x=compact?.5:wideArms?.71:narrow?.69:.64,y=compact?.33:.48
      bg.aspect.value=w/h
      bg.center.value.set(x,1-y)
      let radius=dist*(compact?Math.max(1.68,1.32*h/w):Math.max(1,1.75*h/w)*(narrow?1.1:1))
      focus.copy(unit.o.position)
      if(entry.kind==='scorpion')focus.y+=2.3
      if(wideArms)radius*=1.1
      if(entry.kind==='squid'&&unit.attack){
        // Leave room for the long arms without overriding drag or zoom.
        const t=unit.attack.age
        const pull=T.MathUtils.smoothstep(Math.min(t,squidDuration-t),0,1)
        focus.z+=5*pull
        radius*=1+.16*pull
      }
      camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch))
        .multiplyScalar(radius).add(focus)
      camera.lookAt(focus)
      camera.setViewOffset(w,h,(.5-x)*w,(.5-y)*h,w,h)
      pipeline.render(scene,camera,now,entry.area)
    },
    dispose(){
      stopEffects();art.dispose();bg.dispose()
      panel.remove();root.classList.remove('studying')
      source?.focus({preventScroll:true})
    },
  }
}
const identity=new T.Quaternion()
