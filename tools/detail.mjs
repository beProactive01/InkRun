// Capture two equally sized native pixel windows from the paired game frames.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1322,height:426},deviceScaleFactor:1})
  await page.goto(pathToFileURL('对比.html').href)
  await page.setContent(`<!doctype html><meta charset="utf-8">
  <style>
    body{margin:0;display:flex;gap:2px;background:#101b29;color:#f2f6ff;font:700 15px/44px system-ui}
    article{width:660px;overflow:hidden}
    header{padding:0 16px}b{float:right;font:700 13px/44px monospace;color:#93adbf}
    article + article header{color:#7feaff}
    img{display:block;width:660px;height:382px;object-fit:none;object-position:-596px -585px}
  </style>
  <article><header>上一版<b>2560 × 1440</b></header><img src="v4/launch-QHD.png"></article>
  <article><header>新版　4× MSAA + FXAA<b>2560 × 1440</b></header><img src="launch-HD.png"></article>`)
  await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
  await page.screenshot({path:'抗锯齿对比.png'})
}finally{await browser.close()}
