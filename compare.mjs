import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
for(const version of process.argv.slice(2).length ? process.argv.slice(2):['v4','.']){
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
 page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 // Both versions receive the same frame times and keyboard input, using the offline release.
 await page.addInitScript(()=>{
  let q=[],t=0
  window.requestAnimationFrame=cb=>q.push(cb)
  window.framesFor=n=>{
    for(let i=0;i<n;i++) {
      t+=50
      const callbacks=q.splice(0)
      for(let f of callbacks)f(t+10000)
    }
  }
 })
 await page.goto(pathToFileURL(version+'/破空.html').href)
 await page.waitForTimeout(800)
 const advance=async n=>page.evaluate(n=>framesFor(n),n)
 const capture=async name=>{
  if(errors.length)throw Error(errors.join('\n'))
  console.log(version,name,await page.locator('#speed').innerText())
  await page.screenshot({path:version+'/'+name+(version==='v4'?'-QHD.png':'-HD.png')})
 }
 if(version==='v2')await page.keyboard.press('h')
 await advance(3)
 assert.deepEqual(await page.evaluate(()=>[game.width,game.height,fx.width,fx.height]),[2560,1440,2560,1440])
 await capture('launch')
 await page.mouse.down({button:'right'});await advance(3);await capture('blade')
 await page.mouse.up({button:'right'})
 await page.keyboard.down('w');await page.keyboard.down('c')
 await advance(12);await page.keyboard.up('c')
 await advance(18);await capture('river')
 await page.keyboard.up('w')
 await page.keyboard.down('ArrowLeft');await advance(5)
 await page.keyboard.up('ArrowLeft');await capture('falls')
 await page.keyboard.down('ArrowRight');await advance(11)
 await page.keyboard.up('ArrowRight');await capture('bank')
 assert.equal(errors.length,0,errors.join('\n'))
 await page.close()
}
}finally{await browser.close()}
