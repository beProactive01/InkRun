import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GATE_RADIUS, PRECISION_RADIUS } from './trials.js'

// One shared, double-sided mesh per checkpoint. The charcoal keyline keeps
// the luminous bands readable against both the sea and a pale sky.
function dial(armed) {
  const parts = []
  const tau = Math.PI * 2
  function band(inner, outer, hex, count = 1, span = 1, offset = 0) {
    for (let i = 0; i < count; i++) {
      const arc = tau * span / count
      const part = new T.RingGeometry(inner, outer, Math.max(3, Math.ceil(80 * span / count)), 1, tau * i / count - arc / 2 + offset, arc)
      const rgb = new T.Color(hex)
      const colors = new Float32Array(part.attributes.position.count * 3)
      for (let j = 0; j < colors.length; j += 3) rgb.toArray(colors, j)
      part.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(part)
    }
  }
  const r = GATE_RADIUS, p = PRECISION_RADIUS
  if (!armed) {
    // One dashed preview, distinct from the solid current gate and gold target.
    band(r - 0.08, r + 0.10, 0x124460, 12, 0.63)
    band(r + 0.10, r + 0.38, 0xa6f9ff, 12, 0.63)
    return mergeGeometries(parts)
  }
  band(r - 0.10, r, 0x081932)
  band(r, r + 0.38, 0x45faff)
  band(r + 0.38, r + 0.55, 0x102037)
  band(r + 0.55, r + 0.80, 0xf5ffff, 8, 0.62)
  band(r + 0.84, r + 1.25, 0x143152, 4, 0.16)
  band(r + 1.25, r + 1.48, 0x53faff, 4, 0.13)
  band(p - 0.13, p, 0x252238, 4, 0.60, Math.PI / 4)
  band(p, p + 0.19, 0xffcf49, 4, 0.60, Math.PI / 4)
  band(p + 0.19, p + 0.28, 0x342135, 4, 0.60, Math.PI / 4)
  return mergeGeometries(parts)
}

export function createTrialGates(scene) {
  const group = new T.Group()
  scene.add(group)
  const active = dial(true), waiting = dial(false)
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  function build(course) {
    group.clear()
    return course.rings.map((pt, i) => {
      const pos = new T.Vector3(...pt)
      // Face the incoming leg, including the last gate and tight hairpins.
      const normal = i === 0
        ? pos.clone().sub(new T.Vector3(...course.rings[1])).normalize()
        : new T.Vector3(...course.rings[i - 1]).sub(pos).normalize()
      const mesh = new T.Mesh(i === 0 ? active : waiting, material)
      mesh.visible = i <= 1
      mesh.position.copy(pos)
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
      mesh.layers.set(1)
      group.add(mesh)
      return { pos, normal, mesh }
    })
  }
  function pass(rings, i) {
    rings[i].mesh.visible = false
    if (rings[i + 1]) rings[i + 1].mesh.geometry = active
    if (rings[i + 2]) rings[i + 2].mesh.visible = true
  }
  return { build, pass, clear: () => group.clear() }
}
