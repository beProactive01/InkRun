// Add fixtures to an in-memory test build only. The shipped HTML contains
// neither teleport controls nor scene handles. Gameplay is also exercised
// against that HTML in trial.mjs and poses.mjs.
import {build} from 'vite'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const probes=`
window.probe=()=>{
 const cases=[]
 const check=(message,value,data)=>{cases.push([message,!!value,data])}
 function setup(x,y,z){
   pitch=yaw=0;roll=slash=0
   rig.rotation.set(0,0,0);pos.set(x,y,z)
   vel.set(0,0,0);hero.rotation.set(0,0,0);hero.position.set(0,0,0)
   motion.animate({dt:0,t:0,yaw,vel,drive:0,side:0,lift:0,boost:false,roll:0,slash:0,loading:0,firing:false})
   rig.updateMatrixWorld(true)
   sample(body);sample(body)
 }
 function fly(v){
   vel.set(...v);sample(body)
   const event=moveSuit(world,body,pos,vel,.052)
   rig.updateMatrixWorld(true)
   return event
 }
 function state(e){return [e.kind,e.part,e.speed.toFixed(2),pos.toArray().map(x=>+x.toFixed(2)),vel.toArray().map(x=>+x.toFixed(2))]}
 setup(0,9,0)
 check('14 articulated volumes',body.length===14)
 setup(-3.5,13,-77.6)
 let e=fly([0,0,-64])
 check('closed ring segment stops a boost',e.speed>30&&pos.z> -80&&vel.z> -3,state(e))
 setup(10.5,13,-77.9)
 e=fly([0,0,-64])
 check('open ring center stays clear',e.speed===0&&pos.z< -81,state(e))
 setup(-4,2.61,-15)
 e=fly([-59,0,-20])
 check('dock wall slides',e.speed>30&&pos.x> -7.2&&vel.z< -10,state(e))
 setup(-4,5.22,-13.5)
 e=fly([-64,0,0])
 check('thin upper rail blocks',e.speed>20&&pos.x> -7.7,state(e))
 setup(1,2.4,-12)
 e=fly([64,0,0]);if(!e.speed)e=fly([64,0,0])
 check('sandstone shelf blocks',e.kind==='solid'&&pos.x<8,state(e))
 setup(6,8.5,-115)
 e=fly([0,0,-64])
 check('bridge deck blocks',e.kind==='solid'&&pos.z> -117.1,state(e))
 setup(6,3,-115)
 e=fly([0,0,-64])
 check('under bridge stays open',e.speed===0,state(e))
 setup(0,3,-56)
 e=fly([10,-60,0])
 const lowest=Math.min(...body.map(p=>Math.min(p.line.start.y,p.line.end.y)-p.radius))
 check('lowest boot stays above water',e.kind==='water'&&lowest>.125&&vel.y===0&&vel.x===10,[lowest,state(e)])
 setup(-3.5,13,-84)
 const arm=followCamera(world)(cam,rig,.033)
 check('camera boom stops at ring',arm<4&&cam.position.z< -82,[arm,cam.position.toArray()])
 setup(0,10,-48)
 const glove=body.find(p=>p.name==='glove').line.end.clone()
 check('projectile hits glove',hitTime(glove.clone().add(V(0,0,5)),glove.clone().add(V(0,0,-5)),body,.06)<=1)
 check('projectile misses camera offset',hitTime(pos.clone().add(V(2,1,7)),pos.clone().add(V(2,1,4)),body,.1)===Infinity)
 check('ring blocks fire',blocked(V(-3.5,13,-76),V(-3.5,13,-86)))
 check('opening permits fire',!blocked(V(10.5,13,-76),V(10.5,13,-86)))
 const center=pos.clone()
 const foe=foes[0]
 function place(at){
   foe.o.visible=true;foe.hp=4;foe.o.position.copy(at);foe.o.updateMatrixWorld(true)
   sample(foe.hull);sample(foe.hull)
 }
 slash=SWING*.6
 const phase=motion.animate({dt:0,t:.25,yaw,vel,drive:0,side:0,lift:0,boost:false,roll:0,slash,loading:0,firing:false})
 rig.updateMatrixWorld(true)
 place(center.clone().add(V(0,0,3)))
 swing(phase)
 check('blade misses foe behind suit',foe.hp===4)
 place(sword.localToWorld(V(0,-1.7,0)))
 swing(phase)
 check('blade damages only along its path',!foe.o.visible)
 setup(0,10,-48)
 place(sword.localToWorld(V(0,-1.7,0)))
 slash=SWING
 swing(.03)
 check('windup is harmless',foe.hp===4)
 setup(-5.5,13,-79)
 const origin=sword.localToWorld(V()),goal=V(-3.5,13,-83)
 sword.quaternion.setFromUnitVectors(V(0,-1,0),goal.clone().sub(origin).normalize().applyQuaternion(elbows[1].getWorldQuaternion(new T.Quaternion()).invert()))
 sword.scale.y=2
 swing(0)
 check('phase blade stops at rim',sword.scale.y<1&&sword.localToWorld(V(0,-2.24,0)).z> -81,[sword.scale.y,origin.toArray()])
 setup(0,11,-49)
 const gauntlet=body.find(p=>p.name==='glove')
 const wrist=gauntlet.line.end.clone()
 const shot=wrist.clone().add(V(1.5,0,0))
 fly([60,0,0])
 check('moving glove crosses a stationary projectile',hitTime(shot,shot,[gauntlet],.065)<1)
 check('empty air behind the moved glove',hitTime(wrist,wrist,[gauntlet],.065,false)===Infinity)
 const leftBoot=body.find(p=>p.name==='boot')
 const before=leftBoot.line.end.clone()
 for(let i=0;i<8;i++){
   motion.animate({dt:ROLL/16,t:i*ROLL/16,yaw,vel,drive:0,side:0,lift:0,boost:false,roll:ROLL*(1-(i+1)/16),slash:0,loading:0,firing:false})
   rig.updateMatrixWorld(true);sample(body)
 }
 check('boot follows the half roll',leftBoot.line.end.y>before.y+1.8)
 const rollPos=leftBoot.line.end.clone()
 fly([0,0,-64])
 check('swept pose stays attached',leftBoot.node.localToWorld(leftBoot.b.clone()).distanceTo(leftBoot.line.end)<.00001)
 check('free boost preserves speed',vel.z===-64&&Math.abs(rollPos.z-leftBoot.line.end.z-64*.052)<.00001)
 return cases
}`
const result=await build({configFile:false,logLevel:'error',plugins:[{
 name:'contact-probe',transform(code,id){if(id.endsWith('/main.js'))return code+'\n'+probes}
}],build:{write:false,lib:{entry:'main.js',name:'ink',formats:['iife']}}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.setContent(readFileSync('index.html','utf8').replace(/<script type=module.*?<\/script>/,''))
 await p.evaluate(()=>{window.requestAnimationFrame=()=>0})
 await p.addScriptTag({content:result[0].output[0].code})
 assert.deepEqual(errors,[])
 const results=await p.evaluate(()=>probe())
 for(const [title,pass,detail] of results)console.log(pass?'PASS':'FAIL',title,JSON.stringify(detail)??'')
 assert.ok(results.every(([,ok])=>ok))
}finally{await browser.close()}
