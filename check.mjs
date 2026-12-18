import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1440,height:810}})
p.on('pageerror',console.error)
p.on('console',m=>console.log(m.text().slice(0,1200)))
await p.goto(pathToFileURL('破空.html').href)
await p.waitForTimeout(1200)
await p.screenshot({path:'start.png'})
await p.keyboard.down('w');await p.mouse.down();await p.waitForTimeout(2100)
await p.keyboard.up('w');await p.mouse.up()
await p.mouse.down({button:'right'});await p.waitForTimeout(180);await p.screenshot({path:'fight.png'})
console.log(await p.locator('#hud').innerText())
}finally{await browser.close()}
