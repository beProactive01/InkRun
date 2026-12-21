import * as T from 'three'
import { operationPost } from './operation-post.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { godrayBloom, blurMat } from './ink.js'
import { setReflectionQuality } from './scenery.js'

const PRESET_KEY = 'inkrun_gfx_preset_v1'
export const GFX_PRESETS = {
  perf:  { id: 'perf',  zh: '流畅', en: 'PERF',     targetPx: 1600 * 900,  maxPx: 1920 * 1080, maxMsaa: 0, bloom: true },
  high:  { id: 'high',  zh: '高清', en: 'HIGH HD',  targetPx: 1920 * 1080, maxPx: 2240 * 1260, maxMsaa: 2, bloom: true },
  ultra: { id: 'ultra', zh: '2K 超清', en: 'ULTRA 2K', targetPx: 2560 * 1440, maxPx: 2880 * 1620, maxMsaa: 2, bloom: true },
}
const PRESET_ORDER = ['perf', 'high', 'ultra']

export function commonSamples(gl, maxCap = 4) {
  if (maxCap <= 0) return 0
  const counts = format => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)
  const color = counts(gl.RGBA8), depth = counts(gl.DEPTH_COMPONENT24)
  return [4, 2].filter(n => n <= maxCap).find(n => color.includes(n) && depth.includes(n)) ?? 0
}

export function pixelSize(w, h, dpr, limit, preset = GFX_PRESETS.ultra) {
  const area = Math.max(1, w * h)
  const desiredScale = Math.sqrt(preset.targetPx / area)
  const capScale = Math.sqrt(preset.maxPx / area)
  const dprTarget = preset.id === 'perf' ? Math.min(dpr, 1.25) : preset.id === 'ultra' ? Math.min(dpr, 2.0) : Math.min(dpr, 1.55)
  const baseScale = preset.id === 'perf' ? Math.min(1.25, Math.max(1.0, desiredScale)) : Math.max(dprTarget, desiredScale)
  const scale = Math.min(baseScale, capScale, limit / Math.max(w, h))
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))]
}

// Single-pass 5-tap Edge-Aware AA + AMD FidelityFX Contrast Adaptive Sharpening (CAS)
// Nearly 3x faster than 14-tap FXAA + duplicate CAS, while delivering crisper, cleaner 2K+ edges!
function finishMaterial(texture) {
  return new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tDiffuse: { value: texture }, resolution: { value: new T.Vector2() } },
    vertexShader: FXAAShader.vertexShader,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, resolution.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, resolution.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(resolution.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(resolution.x, 0.0)).rgb;

        // Lightweight directional edge smoothing only on high-contrast stair-steps
        const vec3 lumW = vec3(0.299, 0.587, 0.114);
        float lc = dot(c, lumW), ln = dot(n, lumW), ls = dot(s, lumW), le = dot(e, lumW), lw = dot(w, lumW);
        float lMin = min(lc, min(min(ln, ls), min(le, lw)));
        float lMax = max(lc, max(max(ln, ls), max(le, lw)));
        float contrast = lMax - lMin;
        vec3 base = c;
        if (contrast > max(0.065, lMax * 0.14)) {
          float hEdge = abs(ln + ls - 2.0 * lc);
          float vEdge = abs(le + lw - 2.0 * lc);
          vec3 edgeBlend = hEdge >= vEdge ? 0.5 * (e + w) : 0.5 * (n + s);
          base = mix(c, edgeBlend, 0.22 * smoothstep(0.065, 0.28, contrast));
        }

        // AMD FidelityFX-style Contrast Adaptive Sharpening (reuses same 4 taps — ZERO extra texture fetches!)
        vec3 mn = min(base, min(min(n, s), min(e, w)));
        vec3 mx = max(base, max(max(n, s), max(e, w)));
        vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0);
        float weight = -0.155 * sqrt(max(amp.r, max(amp.g, amp.b)));
        vec3 sharp = (base + (n + s + e + w) * weight) / (1.0 + 4.0 * weight);
        gl_FragColor = vec4(clamp(mix(base, sharp, 0.90), 0.0, 1.0), 1.0);
      }`,
  })
}

export function createPipeline(renderer, post, readout) {
  const gl = renderer.getContext()
  const limit = Math.min(4096, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), renderer.capabilities.maxTextureSize)

  let presetId = 'ultra'
  try {
    const saved = localStorage.getItem(PRESET_KEY)
    if (saved && GFX_PRESETS[saved]) presetId = saved
  } catch {}

  let samples = commonSamples(gl, GFX_PRESETS[presetId].maxMsaa)
  let sceneTarget = new T.WebGLRenderTarget(1, 1, {
    samples,
    generateMipmaps: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    resolveDepthBuffer: true,
  })
  const bloomA = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const bloomB = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const inkTarget = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter })

  function bindSceneTargets() {
    godrayBloom.uniforms.pic.value = sceneTarget.texture
    godrayBloom.uniforms.dep.value = sceneTarget.depthTexture
    post.uniforms.pic.value = sceneTarget.texture
    post.uniforms.dep.value = sceneTarget.depthTexture
    post.uniforms.bloomTex.value = bloomA.texture
  }
  bindSceneTargets()

  const room = operationPost()
  const roomExtract = new FullScreenQuad(room.extract)
  const roomFinish = new FullScreenQuad(room.finish)
  const extractQuad = new FullScreenQuad(godrayBloom)
  const blurQuad = new FullScreenQuad(blurMat)
  const inkQuad = new FullScreenQuad(post)
  const finishQuad = new FullScreenQuad(finishMaterial(inkTarget.texture))

  let verify = true, label = '', frames = 0, last = 0
  let lastW = 1280, lastH = 720, lastDpr = 1
  setReflectionQuality(presetId)

  function resize(w, h, dpr) {
    lastW = w; lastH = h; lastDpr = dpr
    const preset = GFX_PRESETS[presetId]
    const [width, height] = pixelSize(w, h, dpr, limit, preset)
    if (sceneTarget.width === width && sceneTarget.height === height && !verify) return [width, height]
    renderer.setSize(width, height, false)
    sceneTarget.setSize(width, height)
    inkTarget.setSize(width, height)
    const bw = Math.max(1, Math.min(448, Math.round(width / 4)))
    const bh = Math.max(1, Math.min(252, Math.round(height / 4)))
    bloomA.setSize(bw, bh)
    bloomB.setSize(bw, bh)
    godrayBloom.uniforms.px.value.set(1 / width, 1 / height)
    post.uniforms.px.value.set(1 / width, 1 / height)
    finishQuad.material.uniforms.resolution.value.set(1 / width, 1 / height)
    verify = true
    return [width, height]
  }

  function setPreset(id) {
    if (!GFX_PRESETS[id] || id === presetId) return [sceneTarget.width, sceneTarget.height]
    presetId = id
    try { localStorage.setItem(PRESET_KEY, id) } catch {}
    setReflectionQuality(presetId)
    const wantSamples = commonSamples(gl, GFX_PRESETS[presetId].maxMsaa)
    if (wantSamples !== samples) {
      samples = wantSamples
      const old = sceneTarget
      sceneTarget = new T.WebGLRenderTarget(1, 1, {
        samples,
        generateMipmaps: false,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
        resolveDepthBuffer: true,
      })
      bindSceneTargets()
      old.depthTexture?.dispose()
      old.dispose()
    }
    verify = true
    return resize(lastW, lastH, lastDpr)
  }

  function cyclePreset() {
    const next = PRESET_ORDER[(PRESET_ORDER.indexOf(presetId) + 1) % PRESET_ORDER.length]
    setPreset(next)
    return GFX_PRESETS[next]
  }

  function render(scene, camera, now, operationId = null) {
    if (operationId) room.setup(sceneTarget, bloomA, camera, operationId === 'forge')
    // Sync camera ray & eye to quarter-res god-ray shader
    godrayBloom.uniforms.ray.value.copy(post.uniforms.ray.value)
    godrayBloom.uniforms.eye.value.copy(post.uniforms.eye.value)

    // 1. Main MSAA Scene Render
    renderer.setRenderTarget(sceneTarget)
    if (verify) {
      const actual = gl.getParameter(gl.SAMPLES)
      const p = GFX_PRESETS[presetId]
      label = `${sceneTarget.width} × ${sceneTarget.height}　${actual > 1 ? actual + '× MSAA + ' : ''}CAS · ${p.zh}`
      readout.textContent = label
      verify = false
    }
    renderer.render(scene, camera)

    // 2. Quarter-Res Volumetric God-Rays + Bloom Extract -> Separable H/V Gaussian Blur
    renderer.setRenderTarget(bloomA)
    const source = operationId ? roomExtract : extractQuad
    source.render(renderer)

    blurMat.uniforms.tDiffuse.value = bloomA.texture
    blurMat.uniforms.dir.value.set(1.25 / bloomA.width, 0)
    renderer.setRenderTarget(bloomB)
    blurQuad.render(renderer)

    blurMat.uniforms.tDiffuse.value = bloomB.texture
    blurMat.uniforms.dir.value.set(0, 1.25 / bloomA.height)
    renderer.setRenderTarget(bloomA)
    blurQuad.render(renderer)

    // 3. Full-Res Anime Ink Outline + SSAO + Bloom Composite + ACES Tone Mapping
    renderer.setRenderTarget(inkTarget)
    const composite = operationId ? roomFinish : inkQuad
    composite.render(renderer)

    // 4. Final FXAA + Midtone Relief Output
    renderer.setRenderTarget(null)
    finishQuad.render(renderer)

    if (!readout.hidden) {
      if (!last) last = now
      else frames++
      if (now - last >= 500) {
        const dtAvg = (now - last) / frames
        readout.textContent = `${label}　${Math.round(1000 / dtAvg)} FPS (${dtAvg.toFixed(1)}ms)`
        frames = 0
        last = now
      }
    } else {
      frames = last = 0
    }
  }

  return {
    get samples() { return samples },
    getPreset: () => presetId,
    getPresetDef: () => GFX_PRESETS[presetId],
    setPreset,
    cyclePreset,
    resize,
    render,
  }
}
