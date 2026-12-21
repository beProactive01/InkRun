// node tools/operation-quality.mjs [path/to/破空.html] > /tmp/operation-quality.json
// Fixed pilot view. Take the median of three unpaced batches of 100 zero-dt frames.
// A one-pixel readback drains pending GL work at the boundaries of each batch.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const html = process.argv[2] || '破空.html'
const viewport = { width: 1440, height: 810 }
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, offline: true })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 300)) })
  if (process.env.INKRUN_PRESET) await page.addInitScript(id => {
    localStorage.setItem('inkrun_gfx_preset_v1', id)
  }, process.env.INKRUN_PRESET)
  await page.addInitScript(() => {
    const queue = []
    let now
    window.requestAnimationFrame = cb => queue.push(cb)
    window.advance = (n = 1, dt = 50) => {
      now ??= performance.now()
      for (let i = 0; i < n; i++) {
        now += dt
        for (const cb of queue.splice(0)) cb(now)
      }
    }
    window.measure = () => {
      const gl = document.getElementById('game').getContext('webgl2')
      const pixel = new Uint8Array(4)
      const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      advance(16, 0)
      flush()
      // Inspect one frame only. Time uninstrumented draws in the hot loop.
      const methods = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']
      const passes = new Map()
      for (const name of methods) {
        const draw = gl[name]
        gl[name] = function (...args) {
          const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
          if (!passes.has(fb)) passes.set(fb, {
            target: fb ? 'offscreen' : 'canvas',
            pixels: Array.from(gl.getParameter(gl.VIEWPORT)).slice(2),
            samples: gl.getParameter(gl.SAMPLES), calls: 0, triangles: 0,
          })
          const pass = passes.get(fb)
          pass.calls++
          const count = args[name === 'drawRangeElements' ? 3 : name.startsWith('drawArrays') ? 2 : 1]
          const instances = name.endsWith('Instanced') ? args.at(-1) : 1
          if (args[0] === gl.TRIANGLES) pass.triangles += count / 3 * instances
          return draw.apply(gl, args)
        }
      }
      const labels = [], proto = CanvasRenderingContext2D.prototype, text = proto.fillText
      proto.fillText = function (...args) {
        if (this.canvas.id === 'fx') labels.push(args[0])
        return text.apply(this, args)
      }
      advance(1, 0)
      proto.fillText = text
      for (const name of methods) delete gl[name]
      if (!labels.join(' ').includes('01 / 14')) throw Error('Missing playable HUD: ' + labels.join(' '))
      flush()
      const batches = []
      for (let i = 0; i < 3; i++) {
        const start = performance.now()
        advance(100, 0)
        flush()
        batches.push(+(performance.now() - start).toFixed(2))
      }
      const ms100 = [...batches].sort((a, b) => a - b)[1]
      const calls = [...passes.values()].reduce((sum, p) => sum + p.calls, 0)
      return { passes: [...passes.values()], calls, batches, ms100, msPerFrame: +(ms100 / 100).toFixed(3), glError: gl.getError() }
    }
  })
  await page.goto(pathToFileURL(html).href)
  await page.evaluate(() => advance(2))
  const platform = await page.evaluate(() => {
    const gl = document.getElementById('game').getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      preset: localStorage.getItem('inkrun_gfx_preset_v1') || 'ultra',
      contextAA: gl.getContextAttributes().antialias,
      rgba8Samples: Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES)),
      depthSamples: Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES)),
    }
  })
  const report = { sha256: createHash('sha256').update(readFileSync(html)).digest('hex'), chrome: browser.version(), viewport, ...platform }
  const click = selector => page.locator(selector).click({ force: true, timeout: 5000 })
  await click('#btn-launch-hangar')
  await click('[data-tab="operations"]')
  for (const id of ['archive', 'forge', 'pass']) {
    await click('[data-operation="' + id + '"]')
    await page.evaluate(() => advance(2))
    await page.keyboard.press('Enter')
    const result = await page.evaluate(() => { advance(1); return measure() })
    assert.deepEqual(errors, [])
    assert.equal(result.glError, 0)
    const output = result.passes.find(p => p.target === 'canvas' && p.calls)
    const scene = result.passes.find(p => p.target === 'offscreen' && p.triangles > 1000)
    assert.ok(output && scene, 'scene and final output must both render')
    assert.deepEqual(output.pixels, scene.pixels)
    if (platform.preset === 'ultra') assert.deepEqual(scene.pixels, [2560, 1440])
    if (platform.preset === 'high') assert.deepEqual(scene.pixels, [1920, 1080])
    if (platform.preset !== 'perf' && platform.rgba8Samples.includes(2) && platform.depthSamples.includes(2)) {
      assert.equal(scene.samples, 2, 'must keep the cockpit scene multisampled')
    }
    report[id] = result
    await page.keyboard.press('Escape')
    await click('#op-abort')
  }
  console.log(JSON.stringify(report, null, 2))
} finally { await browser.close() }
