// Exercise the standalone game with WebGL2 hardware, including a change of
// aspect ratio. The fallback tests only restrict advertised sample counts.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 for(const [dpr,cap] of [[1,4],[2,4],[1,2],[1,0]]){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:dpr})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='warning')console.warn(m.text().slice(0,360));if(m.type()==='error')errors.push(m.text().slice(0,1200))})
  if(cap<4)await page.addInitScript(cap=>{
   const proto=WebGL2RenderingContext.prototype,query=proto.getInternalformatParameter
   proto.getInternalformatParameter=function(...args){
    const values=query.apply(this,args)
    return args[2]===this.SAMPLES?values.filter(n=>n<=cap):values
   }
  },cap)
  await page.goto(pathToFileURL('破空.html').href)
  await page.waitForFunction(()=>document.getElementById('quality').textContent.length>0,null,{timeout:10000})
  assert.equal(await page.locator('#quality').isVisible(),false)
  await page.locator('#btn-launch').click()
  await page.keyboard.press('p')
  await page.waitForFunction(()=>document.getElementById('quality').textContent.includes('FPS'))
  const dimensions=async(w,h,x,y)=>{
    await page.setViewportSize({width:w,height:h})
    await page.waitForFunction(([x,y])=>document.getElementById('quality').textContent.startsWith(x+' × '+y+'　'),[x,y],{timeout:5000})
    const stats=await page.evaluate(()=>{
      const gl=game.getContext('webgl2')
      const counts=f=>gl.getInternalformatParameter(gl.RENDERBUFFER,f,gl.SAMPLES)
      const samples=[2].find(n=>counts(gl.RGBA8).includes(n)&&counts(gl.DEPTH_COMPONENT24).includes(n))??0
      return {sizes:[gl.drawingBufferWidth,gl.drawingBufferHeight,fx.width,fx.height],error:gl.getError(),samples,label:document.getElementById('quality').innerText}
    })
    console.log({w,h,dpr,cap,...stats})
    const hudScale = Math.min(dpr, 1.5)
    assert.deepEqual(stats.sizes,[x,y,Math.round(w*hudScale),Math.round(h*hudScale)])
    assert.equal(stats.error,0)
    assert.ok(stats.label.includes('CAS') && stats.label.includes('2K'))
    assert.equal(stats.label.includes('MSAA'),stats.samples>1)
    if(stats.samples)assert.ok(stats.label.includes(stats.samples+'× MSAA'))
    assert.deepEqual(errors,[])
  }
  await dimensions(1280,720,2560,1440)
  if(cap===4&&dpr===1){
    await dimensions(1440,900,2429,1518)
    await dimensions(1920,1080,2560,1440)
    await page.keyboard.down('w')
    await page.keyboard.down('c')
    await page.waitForTimeout(500)
    await page.keyboard.up('c')
    const flight=await page.evaluate(()=>new Promise(resolve=>{
      const gl=game.getContext('webgl2')
      requestAnimationFrame(start=>{
        let frames=0
        function tick(now){
          frames++
          if(now-start<5000)requestAnimationFrame(tick)
          else resolve({frames,ms:now-start,fps:frames*1000/(now-start),error:gl.getError()})
        }
        requestAnimationFrame(tick)
      })
    }))
    console.log('flight',flight)
    assert.equal(flight.error,0)
    await page.keyboard.up('w')
  }
  if(dpr===2){
    await dimensions(1360,765,2720,1530)
    await dimensions(1920,1080,2880,1620)
  }
  await page.keyboard.press('p')
  assert.equal(await page.locator('#quality').isVisible(),false)
  await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
