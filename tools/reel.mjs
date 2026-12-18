// Sample the unmodified offline release at 30 simulation steps per second.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,580))})
await page.addInitScript(()=>{
 let list=[],t=10000
 window.requestAnimationFrame=cb=>list.push(cb)
 window.advance=()=>{
   t+=1000/30
   for(let f of list.splice(0))f(t)
 }
})
await page.goto(pathToFileURL('破空.html').href)
await page.waitForTimeout(650)
const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart','河谷试飞.mp4'],{stdio:['pipe','inherit','inherit']})
const done=once(encoder,'exit')
// Dive, brush the dock, climb out, slash, fire, roll and boost through the rim.
const commands={
 12:['w','c'],24:['-w','-c','a'],42:['-a','d','Space'],
 53:['-d','-Space','w','ArrowUp'],57:['-ArrowUp'],
 105:['q'],126:['Shift'],150:['-Shift'],164:['e'],
 194:['a'],201:['-a'],205:['Shift'],227:['-Shift','-w']
}
try{
for(let i=0;i<264;i++){
 for(const k of commands[i]??[])if(k.startsWith('-'))await page.keyboard.up(k.slice(1));else await page.keyboard.down(k)
 if(i===81)await page.mouse.down()
 if(i===162)await page.mouse.up()
 if(i===63||i===243)await page.mouse.down({button:'right'})
 if(i===66||i===246)await page.mouse.up({button:'right'})
 await page.evaluate(()=>advance())
 const bytes=await page.screenshot({type:'jpeg',quality:95})
 if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain')
 if(i%24===0||i===40)console.log(i,await page.locator('#hud').innerText())
 if(errors.length)throw Error(errors.join('\n'))
}
}finally{encoder.stdin.end()}
assert.equal((await done)[0],0)
}finally{await browser.close()}
