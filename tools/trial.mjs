import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,550))})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 await page.addInitScript(()=>{
  let list=[],t=10000
  window.requestAnimationFrame=cb=>list.push(cb)
  window.advance=(n,dt=50)=>{
    for(let i=0;i<n;i++){
     t+=dt
     for(let f of list.splice(0))f(t)
    }
  }
 })
 await page.goto(pathToFileURL('破空.html').href)
 const step=(n,ms=50)=>page.evaluate(([n,ms])=>advance(n,ms),[n,ms])
 const report=async()=>console.log(await page.locator('#hud').innerText())
 await page.waitForTimeout(500)
 await step(3)
 await page.keyboard.down('w');await page.keyboard.down('ArrowUp')
 // Level the suit and strafe right by two metres to line up with the
 // opening. Flight is now measured at the armour, left of the camera.
 await page.keyboard.down('d')
 await step(3,42);await page.keyboard.up('ArrowUp');await page.keyboard.up('d')
 await page.mouse.down();await page.mouse.down({button:'right'})
 await page.keyboard.down('Shift');await step(13)
 await page.keyboard.press('q');await step(17)
 await report()
 for(let i=0;i<15;i++){
  // Come off boost in the middle reach to give the pulse gun time
  // to engage the crossing drones during the automatic reload.
  if(i===1)await page.keyboard.up('Shift')
  if(i===8)await page.keyboard.down('Shift')
  if((await page.locator('#msg').textContent()).length)break
  await step(18)
  await report()
 }
 await page.screenshot({path:'finish.png'})
 const stats=()=>page.locator('#score').evaluate(e=>({...e.dataset}))
 console.log(await stats())
 assert.ok(+(await stats()).pods>0)
 assert.match(await page.locator('#msg').innerText(),/全线突破/)
 await Promise.all([page.waitForEvent('load'),page.keyboard.press('r')])
 await step(3)
 await report()
 assert.match(await page.locator('#score').innerText(),/0\/8/)
 assert.deepEqual(await stats(),{rounds:'32',reserve:'240',pods:'0'})
 await page.mouse.down()
 await step(6)
 await page.mouse.up()
 const fired=32-Number((await stats()).rounds)
 assert.ok(fired>0)
 await page.keyboard.press('e')
 await step(23)
 const after=await stats()
 assert.equal(+after.rounds,32)
 assert.equal(+after.reserve,240-fired)
 await page.goto(pathToFileURL('对比.html').href)
 for(let k of ['reference','launch','blade','river','falls','bank']){
  await page.locator('[data-key='+k+']').evaluate(button=>button.click())
  await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
  const widths=await page.evaluate(()=>Array.from(document.images,i=>i.naturalWidth))
  assert.deepEqual(widths,[2560,k==='reference'?2720:2560])
  await page.locator('input').press('ArrowLeft')
  assert.equal(await page.locator('#bar').evaluate(e=>e.style.left),'49%')
 }
 for(const zoom of [2,4,1]){
  await page.locator('#zoom').click()
  const scales=await page.evaluate(()=>Array.from(document.images,i=>new DOMMatrix(getComputedStyle(i).transform).a))
  assert.deepEqual(scales,[zoom,zoom])
 }
 console.log('Reload, zoom and 6 image comparisons passed')
 assert.equal(errors.length,0,errors.join('\n'))
}finally{await browser.close()}
