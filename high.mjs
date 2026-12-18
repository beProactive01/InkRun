import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2})
p.on('pageerror',console.error)
p.on('console',m=>console.log(m.text().slice(0,1200)))
await p.goto(pathToFileURL('破空.html').href)
await p.waitForFunction(()=>document.querySelector('#score').textContent.includes('0/8'))
await p.waitForTimeout(1000)
console.log(await p.evaluate(()=>[game.width,game.height]))
await p.screenshot({path:'launch-HD.png'})
await p.mouse.down({button:'right'})
await p.waitForTimeout(120)
await p.screenshot({path:'blade-HD.png'})
}finally{await browser.close()}
