import { STAGE_COUNT } from './instance-content.js'
import { cockpit } from './cockpit.js'
const { min, max, sin, cos, PI, abs } = Math
const sky = '#7cfcff', gold = '#ffd069', red = '#ff6460', white = '#fff9ea'

export function operationHud(ctx, width, height, s) {
  const { def, cam, units, reel, elapsed, duration, stage, pilot, pos, target }=s
  ctx.clearRect(0,0,width,height)
  ctx.save()
  const scale=max(.6,min(width/1260,height/720))
  ctx.scale(scale,scale)
  const w=width/scale, h=height/scale, x=w/2,y=h/2
  const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
  function label(text,x,y,size,c=white,align='left') {
    ctx.font='900 '+size+'px Arial,"PingFang SC",sans-serif'
    ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#071628be'
    ctx.textAlign=align;ctx.fillStyle=c
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y)
  }
  function bar(x,y,w,h,n,c) {
    rect(x,y,w,h,'#091524da')
    rect(x+2,y+2,(w-4)*max(0,min(1,n)),h-4,c)
  }
  function dial(x,y,r,c,fract=1) {
    ctx.beginPath();ctx.arc(x,y,r,-PI/2,-PI/2+PI*2*fract)
    ctx.strokeStyle='#071a2c';ctx.lineWidth=4;ctx.stroke()
    ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke()
  }
  if(reel) {
    const travel=['wild','back','transfer'].includes(reel)
    const u=elapsed/duration
    const ease=n=>1-Math.pow(1-Math.min(1,Math.max(0,n)),3)
    const matte= min(75,.11*h)*ease(u*7)*(reel==='outro'?1:ease((1-u)*9))
    const mt=max(matte,0)
    rect(0,0,w,mt,'#03070d');rect(0,h-mt,w,mt,'#03070d')
    // soft vignette and a thin progress line along the lower matte
    const vg=ctx.createRadialGradient(x,y,h*.35,x,y,w*.62)
    vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(2,6,13,.55)')
    rect(0,0,w,h,vg)
    rect(0,h-mt,w*u,2,def.color)
    label('北岸来信    /    第 '+def.number+' 章',42,mt*.6,14,def.color)
    label('ENTER   跳过',w-42,mt*.6,13,'#b8c9d3','right')
    if(u<.51 || reel==='climax'){
      const inA=ease(u*6), outA=reel==='climax'?1:ease((.51-u)*10)
      ctx.globalAlpha=min(inA,outA)
      const title=travel?s.transferTitle:reel==='intro'?def.title:reel==='rescue'?def.rescueTitle:reel==='climax'?def.boss:'行动完成'
      const sub=travel?def.title:reel==='intro'?def.area:reel==='rescue'?def.rescuePlace:reel==='climax'?'首领交战':def.subtitle
      const slide=(1-ease(u*5))*38
      const px=55+u*22-slide
      ctx.fillStyle=def.color;ctx.fillRect(px,h-mt-120,4,78*ease(u*6))
      ctx.globalAlpha*=.16
      label(def.number,px+8,h-mt-52,118,def.color)
      ctx.globalAlpha=min(inA,outA)
      label(sub, px+18,h-mt-101,15,def.color)
      label(title,px+16,h-mt-47,43)
      ctx.globalAlpha=1
    }
    {
      const raw=s.lines[u<.5?0:1]||''
      const seg=u<.5?u*2:u*2-1
      const al=min(ease(seg*8),ease((1-seg)*8))
      const m=raw.match(/^(.{1,6}?)　(.*)$/)
      ctx.globalAlpha=al
      if(m){
        ctx.font='900 18px Arial,"PingFang SC",sans-serif'
        const spW=ctx.measureText(m[1]+'  ').width, bodyW=ctx.measureText(m[2]).width
        const x0=x-(spW+bodyW)/2
        label(m[1],x0,h-mt*.48+ (1-al)*6,18,def.color)
        label(m[2],x0+spW,h-mt*.48+(1-al)*6,18,white)
      }else label(raw,x,h-mt*.48,18,white,'center')
      ctx.globalAlpha=1
    }
    const fade=max(0,1-u*12,reel==='outro'?0:1-(1-u)*12,(reel==='intro'||travel)?1-abs(.5-u)*30:0)
    rect(0,0,w,h,'rgba(2,6,13,'+fade+')')
    ctx.restore()
    return
  }
  if(s.hurt>0) {
    const pulse=ctx.createRadialGradient(x,y,h*.18,x,y,w*.58)
    pulse.addColorStop(0,'transparent');pulse.addColorStop(1,'rgba(255,24,57,'+min(.7,s.hurt*2)+')')
    rect(0,0,w,h,pulse)
  }
  const boss = units.find(e=>e.kind==='boss' && e.hp>0)
  const tracked=units.filter(e=>e.hp>0 && e.o.visible && !e.freed && (e.kind!=='conduit'||e.objective))
  for(const e of tracked){
    const point=e.o.position.clone(), d=point.distanceTo(pos)
    const q=point.clone().project(cam)
    const mission=e.objective
    const c=e.immune||e.kind==='boat'||e.route==='inside'?sky:mission?gold:red
    if(q.z>1 || q.z< -1 || abs(q.x)>.92||abs(q.y)>.85){
      if(!mission && !e.huntsBoat)continue
      const view=point.applyMatrix4(cam.matrixWorldInverse)
      const a=Math.atan2(-view.y, view.x||.00001)
      const lim=min((x-46)/max(.001,abs(cos(a))),(y-100)/max(.001,abs(sin(a))))
      const px=x+cos(a)*lim,py=y+sin(a)*lim
      ctx.save();ctx.translate(px,py);ctx.rotate(a)
      ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(-5,-7);ctx.lineTo(-5,7);ctx.fill()
      ctx.restore()
      label(Math.round(d)+'m',px,py+23,11,c,'center')
      continue
    }
    const px=x+q.x*x,py=y-q.y*y
    const r=min(e.device?55:h*.22,max(14, e.radius*.87*h/max(1,d)))
    // Leave the raised stinger clear, including when sighting down the rifle.
    const offset=e.kind==='scorpion'||(e.tug&&py-r<117)
    const tagX=offset?px+(px>w*.66?-1:1)*(r+36):px
    if(mission && !(e.device && d<6 && (e.kind==='handle'||e.kind==='lift'))) {
      const top=max(93,py-r-16)
      label((e===boss?'':e.name+'  ')+Math.round(d)+'m',tagX,top,14,c,'center')
      if(e.device && !s.district && e.kind!=='route' && e.kind!=='boat' && e.kind!=='conduit'){
        const progress=e.kind==='lift'?s.rescue.lift||0:e.kind==='handle'?s.rescue.progress:s.capture
        dial(px,py,r,sky,progress)
      }
    }
    if(!e.device && e!==boss)bar(tagX-22,offset?max(98,py-r-11):py-r-11,44,6,e.hp/e.max,c)
    if(e===target || e.warn>0) {
      const lock=e===target&&s.targetLock?s.targetLock.clone().project(cam):null
      const col=lock?gold:e.warn>0?red:sky
      const cx=lock?x*(1+lock.x):px,cy=lock?y*(1-lock.y):py
      const radius=lock?max(13,r*.42):r+4
      for(let i=0;i<4;i++){
        ctx.beginPath();ctx.arc(cx,cy,radius,i*PI/2+.49,i*PI/2+1.08)
        ctx.lineWidth=2.5;ctx.strokeStyle=col;ctx.stroke()
      }
    }
  }
  if(s.warning)label(s.warning,x,99,18,gold,'center')
  ctx.restore()

  // The same instrument layout, heading convention and radar as free flight.
  // Give the compass the nearest live objective even during a shield phase.
  const {stats,yaw,vel,slot,blade}=s
  let closest=Infinity, bearing=0, altitude=0
  const radarBlips=[]
  for (const e of tracked) {
    const d=e.o.position.clone().sub(pos)
    const angle=Math.atan2(d.x,-d.z)+yaw
    const range=min(1,Math.hypot(d.x,d.z)/130)
    radarBlips.push({kind:e===boss?'boss':e.objective?'relay':'enemy',
      x:sin(angle)*range,y:cos(angle)*range,heavy:e.kind==='guard'})
    if(e.objective && d.lengthSq()<closest){
      closest=d.lengthSq();bearing=Math.atan2(sin(angle),cos(angle));altitude=Math.round(d.y)
    }
  }
  const boat=s.rescue?.boat
  const missile=pilot.salvo<=0?'导弹就绪':'导弹 '+pilot.salvo.toFixed(1)+'s'
  const dodge=pilot.dodge<=0?'闪避就绪':'闪避冷却 '+pilot.dodge.toFixed(1)+'s'
  cockpit(ctx,width,height,{
    hp:pilot.hp,maxHp:stats.maxHp,shield:pilot.shield,maxShield:stats.maxShield,
    shieldRegening:pilot.since>stats.shieldDelay && pilot.shield<stats.maxShield,
    en:pilot.en,maxEn:stats.maxEn,mag:pilot.mag,reserve:'∞',loading:pilot.reload,reloadTime:stats.reloadTime,
    activeReloadFail:pilot.reloadFailed,overchargedMag:pilot.charged,
    boost:pilot.boost,roll:pilot.roll,slash:pilot.slash,aim:pilot.aim,speed:Math.round(vel.length()*3.6),
    height:Math.round(pos.y),yaw,locked:!!target,hitMark:{t:s.hit,kind:target?.hp<=0?'kill':'hit'},
    bearing,distance:Number.isFinite(closest)?Math.round(Math.sqrt(closest)):0,remaining:altitude,radarBlips,
    region:{zh:(s.district||def.title)+'  '+String(stage+1).padStart(2,'0')+' / '+STAGE_COUNT},radioText:s.message,frameTag:stats.frame.zh,
    weaponName:stats.weapon.zh,activeSlot:slot+1,slot1Label:s.primary,slot2Label:s.secondary,
    combatMode:blade?'blade':'gun',missileCool:pilot.salvo,wingActive:false,
    activeBossInfo:boss?{name:def.boss,pct:boss.hp/boss.max,shieldName:def.id==='pass'?'机翼电机':null,
      resOrbs:boss.immune?units.filter(e=>(e.kind==='echo'||e.kind==='engine')&&e.hp>0).length:0}:boat?{
      name:s.rescue.guarded?'救生艇 · 护盾减伤 60%':'救生艇 · 靠近至 22m 保护',pct:boat.hp/boat.max,ally:true,
    }:null,
    operation:{task:s.task,color:def.color,progress:s.progress,status:missile+' · '+dodge},
  })
}
