import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 await mkdir('poses',{recursive:true})
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 await page.addInitScript(()=>{
   let q=[],t=10000
   window.requestAnimationFrame=f=>q.push(f)
   window.stepFrames=(n,dt)=>{
     while(n--){t+=dt;for(const f of q.splice(0))f(t)}
   }
 })
 const load=async()=>{
   await page.goto(pathToFileURL('破空.html').href)
   await page.waitForTimeout(500);await step(2)
 }
 const step=(n,ms=33)=>page.evaluate(([n,ms])=>stepFrames(n,ms),[n,ms])
 const snap=async name=>{
   await page.screenshot({path:'poses/'+name+'.png'})
   console.log(name,await page.locator('#speed').innerText())
   assert.deepEqual(errors,[])
 }
 const key=(k,on)=>on?page.keyboard.down(k):page.keyboard.up(k)
 await load()
 await snap('ready')
 await page.keyboard.press('b');await step(1);await snap('volumes')
 await page.keyboard.press('b');await step(1)
 await key('w',true);await step(9);await snap('cruise')
 await key('d',true);await step(8);await snap('bank')
 await key('d',false);await key('w',false);await step(3);await snap('brake')
 await step(14)
 await page.mouse.down({button:'right'})
 await step(5);await snap('windup')
 await page.mouse.up({button:'right'})
 await page.keyboard.press('b');await step(1);await snap('bladeVolume')
 await page.keyboard.press('b');await step(2);await snap('cut')
 await step(3);await snap('follow')
 await step(8)
 await page.mouse.down();await step(8);await snap('fire')
 await page.mouse.up()
 await page.keyboard.press('e');await step(12);await snap('reload')
 await step(21)
 await page.keyboard.press('q');await step(7);await snap('roll')
 await step(13)
 await key('Shift',true);await step(11);await snap('boost')
 await key('Shift',false)
 await load()
 await key('c',true);await step(20);await key('c',false)
 await key('d',true);await step(14);await snap('rock')
 await step(12);await snap('rockHold')
 await key('d',false)
 await key('a',true);await step(26);await snap('dock')
 await key('a',false)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
