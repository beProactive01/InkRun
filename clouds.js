import * as T from 'three'

// Continuous multi-layered Makoto Shinkai inked cumulus sky wrapped 360° around the basin.
// Uses a fast 4096×1024 canvas with rich warm-gold tops, peach midtones, rose-violet undersides & cirrus wisps.
export function inkSky() {
  const c = document.createElement('canvas')
  c.width = 4096
  c.height = 1024
  const g = c.getContext('2d')
  const step = c.width / (2 * Math.PI)

  // High-altitude sunlit cirrus ribbons
  g.save()
  g.strokeStyle = 'rgba(255, 240, 212, 0.24)'
  g.lineCap = 'round'
  for (let i = 0; i < 28; i++) {
    const cx = (i * 157) % c.width
    const cy = 90 + (i % 5) * 44
    g.lineWidth = 4 + (i % 4) * 2
    g.beginPath()
    g.moveTo(cx - 120, cy + 12)
    g.quadraticCurveTo(cx, cy - 18, cx + 140, cy + 6)
    g.stroke()
  }
  g.restore()

  function cloud(x, y, w, depth, flip = false) {
    g.save()
    g.translate(x, y)
    g.scale((flip ? -1 : 1) * w / 600, depth / 160)
    const p = new Path2D(
      'M-300 0 Q-270 -18 -205 -18 Q-181 -54 -115 -38 Q-100 -85 -62 -72 C-66 -163 52 -194 99 -114 Q159 -130 175 -64 Q247 -71 245 -25 Q287 -25 300 -10 Q194 3 116 -2 Q111 9 80 10 L-59 8 Q-86 8 -88 -1 Z'
    )
    // Luminous sunlit cream-gold crown gradient
    const crown = g.createLinearGradient(0, -170, 0, 12)
    crown.addColorStop(0, '#fff7e6')
    crown.addColorStop(0.55, '#ffe5be')
    crown.addColorStop(1, '#f7bc92')
    g.fillStyle = crown
    g.fill(p)
    g.strokeStyle = '#241932'
    g.lineWidth = Math.min(7, 920 / w)
    g.lineJoin = 'round'
    g.stroke(p)
    g.clip(p)
    // Multi-tone anime shadow belly (peach-coral mid + rose-lavender underside)
    g.fillStyle = '#e09494'
    g.fill(new Path2D(
      'M-310 -12 L-118 -22 Q-72 -58 -38 -36 Q-16 -96 48 -78 Q-36 -72 -22 -40 Q32 -62 56 -30 Q116 -56 164 -28 Q182 -44 226 -16 L314 -20 L318 100 L-350 100 Z'
    ))
    g.fillStyle = '#9c6786'
    g.fill(new Path2D(
      'M-310 -1 L-112 -9 Q-69 -42 -39 -24 Q-20 -74 38 -58 Q-38 -52 -24 -24 Q27 -44 50 -16 Q111 -38 159 -14 Q178 -26 221 -5 L314 -9 L318 100 L-350 100 Z'
    ))
    g.restore()
  }

  // Hero north-facing cumulus silhouettes
  for (const [x, y, w, h, m] of [
    [400, 258, 661, 303], [59, 394, 198, 27], [410, 390, 241, 49], [887, 179, 479, 146],
    [1089, 66, 362, 158], [1134, 333, 204, 27], [1300, 378, 141, 26], [1430, 313, 88, 12],
    [1962, 233, 651, 108, 1], [2272, 99, 656, 253], [1808, 326, 331, 44, 1], [1619, 467, 456, 50],
  ]) {
    const k = 1300 / Math.hypot(1300, x - 1360)
    cloud(
      2048 + step * Math.atan((x - 1360) / 1300),
      566 - step * Math.atan((600 - y) * k / 1300) * 0.67,
      w * k * k * 0.52,
      h * k * 0.67,
      m
    )
  }

  // Panoramic 360-degree surrounding cloud deck
  for (let i = 0; i < 34; i++) {
    const x = 180 + i * 114
    if (Math.abs(x - 2048) < 520) continue
    cloud(x, 250 + 195 * Math.sin(16 * i), 210 + 175 * Math.sin(7 * i), 86 + 64 * Math.cos(5 * i), i % 2)
  }

  const texture = new T.CanvasTexture(c)
  texture.wrapS = T.RepeatWrapping
  return texture
}
