import * as T from 'three'
import { direction, smooth, stride } from './performance.js'
const V = (...v) => new T.Vector3(...v)
const up = V(0, 1, 0)
const finish = (color, metalness = 0.08, roughness = 0.61) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, flatShading: true })
const ebony = finish(0x131319),
  coal = finish(0x24242b),
  steel = finish(0xb5ad98, 0.65, 0.29),
  brass = finish(0xb28842, 0.5, 0.34)
const skin = finish(0xb78163),
  ivory = finish(0xe5d5b9, 0.025, 0.75),
  red = finish(0xb82717, 0.22, 0.31)
const hair = finish(0x100e14),
  sole = finish(0x07070a),
  mouth = finish(0x240c10)
const tau = Math.PI * 2

function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  parent.add(m)
  m.position.set(x, y, z)
  return m
}
function oval(parent, mat, x, y, z, w, h, d) {
  const m = mesh(parent, new T.SphereGeometry(1, 12, 9), mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function tube(parent, mat, r1, r2, h, x = 0, y = 0, z = 0) {
  return mesh(parent, new T.CylinderGeometry(r1, r2, h, 12), mat, x, y, z)
}
function segment(parent, mat, r, tip = r) {
  const m = tube(parent, mat, tip, r, 1)
  const dir = V()
  return (a, b) => {
    dir.subVectors(b, a)
    m.position.copy(a).addScaledVector(dir, 0.5)
    m.scale.y = dir.length() + r * 0.37
    m.quaternion.setFromUnitVectors(up, dir.normalize())
  }
}
function link(parent, mat, a, b, width) {
  segment(parent, mat, width)(V(...a), V(...b))
}

// Two-bone IK. Feet can stay planted while the hips move, and hands can
// follow the actual guitar neck as the instrument pivots around the strap.
function joint(parent, upper, lower, r, length, pole) {
  const first = segment(parent, upper, r * 1.07, r * 0.91),
    second = segment(parent, lower, r * 0.9, r * 0.68)
  const pivot = oval(parent, lower, 0, 0, 0, r * 0.94, r * 0.94, r * 0.94)
  const axis = V(),
    bend = V(),
    mid = V()
  return (start, end) => {
    axis.subVectors(end, start)
    const span = axis.length()
    axis.normalize()
    const reach = Math.sqrt(Math.max(0, length * length - span * span * 0.25))
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
    mid.copy(start).lerp(end, 0.5).addScaledVector(bend, reach)
    pivot.position.copy(mid)
    first(start, mid)
    second(mid, end)
  }
}
function shadow(parent) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { alpha: { value: 0.7 } },
    vertexShader:
      'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 p; uniform float alpha; void main(){gl_FragColor=vec4(.0,.0,.0,alpha*(1.-smoothstep(.1,1.,length(p))));}',
  })
  const patch = mesh(parent, new T.PlaneGeometry(1.9, 1.12), mat, 0, 1.012, 0)
  patch.rotation.x = -Math.PI / 2
  return patch
}
function torso(top, i, box) {
  const jacket = [coal, ebony, finish(0x363441), coal][i]
  const shirt = [ebony, ivory, ebony, red][i]
  const chest = tube(top, jacket, 0.266, 0.18, 0.67, 0, 0.394, 0)
  chest.scale.z = 0.61
  oval(top, jacket, 0, 0.684, 0, 0.288, 0.114, 0.154)
  oval(top, ebony, 0, 0.064, 0, 0.22, 0.144, 0.139)
  const panel = box(0.18, 0.53, 0.026, shirt, 0, 0.447, 0.143, top)
  panel.rotation.x = 0.073
  for (const side of [-1, 1]) {
    oval(top, jacket, 0.242 * side, 0.684, 0, 0.098, 0.103, 0.109)
    const lapel = box(0.077, 0.346, 0.033, jacket, side * 0.112, 0.608, 0.151, top)
    lapel.rotation.z = -side * 0.29
    const collar = box(0.078, 0.102, 0.018, shirt, side * 0.067, 0.738, 0.146, top)
    collar.rotation.z = -side * 0.57
  }
  if (i === 1) {
    box(0.046, 0.43, 0.017, ebony, 0, 0.496, 0.176, top)
    box(0.059, 0.07, 0.018, ebony, 0, 0.711, 0.175, top).rotation.z = 0.785
  }
  tube(top, skin, 0.084, 0.097, 0.246, 0, 0.809, 0.009)
  const head = group(top, 0, 0.872, 0.024)
  const face = oval(head, skin, 0, 0.148, 0.025, 0.143, 0.2, 0.15)
  face.rotation.x = 0.08
  const jaw = oval(head, skin, 0, 0.054, 0.068, 0.114, 0.112, 0.111)
  const lips = oval(head, mouth, 0, 0.059, 0.177, 0.051, 0.012, 0.012)
  oval(head, skin, 0, 0.127, 0.166, 0.027, 0.041, 0.032)
  for (const k of [-1, 1]) {
    oval(head, skin, k * 0.137, 0.122, 0.014, 0.025, 0.046, 0.031)
    box(0.053, 0.01, 0.009, ebony, k * 0.059, 0.168, 0.161, head).rotation.z = k * 0.07
  }
  const cap = mesh(head, new T.SphereGeometry(1, 14, 9, 0, tau, 0, 1.63), hair, 0, 0.176, -0.013)
  cap.scale.set(0.161, i === 2 ? 0.178 : 0.223, 0.169)
  cap.rotation.set(-0.31, 0, 0.09 * (i - 1))
  oval(head, hair, 0, 0.12, -0.081, 0.142, 0.175, 0.099)
  if (i === 0) {
    cap.scale.set(0.188, 0.238, 0.19)
    for (let n = 0; n < 7; n++)
      oval(
        head,
        hair,
        0.132 * Math.cos(n),
        0.283 + 0.033 * Math.cos(3 * n),
        0.122 * Math.sin(n),
        0.065,
        0.095,
        0.074,
      )
  } else if (i === 1) {
    const tuft = oval(head, hair, -0.013, 0.302, 0.068, 0.158, 0.095, 0.115)
    tuft.rotation.z = 0.29
    oval(head, hair, 0.068, 0.328, 0.097, 0.115, 0.065, 0.068).rotation.z = 0.42
  } else if (i === 2) {
    cap.scale.set(0.175, 0.195, 0.194)
    oval(head, hair, 0, 0.053, -0.08, 0.166, 0.223, 0.125)
    for (const k of [-1, 1]) oval(head, hair, k * 0.144, 0.134, -0.042, 0.046, 0.199, 0.132)
  } else {
    cap.scale.set(0.157, 0.189, 0.157)
  }
  return {
    head,
    jacket,
    voice(openness) {
      lips.scale.y = 0.003 + openness * 0.034
      jaw.position.y = 0.055 - openness * 0.02
    },
  }
}
function makeGuitar(top, i, box) {
  const bass = i === 2,
    paint = [red, ivory, finish(0x305973, 0.22), red][i]
  const g = group(top, -0.025, 0.181, 0.264)
  const outline = new T.Shape()
  outline.moveTo(-0.17, 0.154)
  outline.bezierCurveTo(-0.5, 0.31, -0.62, -0.29, -0.19, -0.189)
  outline.bezierCurveTo(0.02, -0.11, 0.084, -0.222, 0.258, -0.116)
  outline.bezierCurveTo(0.1, -0.091, 0.113, 0.066, 0.305, 0.17)
  outline.bezierCurveTo(0.192, 0.253, 0.017, 0.067, -0.17, 0.154)
  mesh(
    g,
    new T.ExtrudeGeometry(outline, {
      depth: 0.065,
      bevelThickness: 0.009,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 10,
    }),
    paint,
  )
  const len = bass ? 1.24 : 1.02
  const guard = oval(g, i === 1 ? ebony : ivory, -0.069, -0.019, 0.078, 0.18, 0.132, 0.016)
  guard.rotation.z = 0.14
  box(len, 0.079, 0.062, finish(0x392018), len / 2, 0.011, 0.06, g)
  for (let j = 0; j < 15; j++) box(0.006, 0.08, 0.012, steel, 0.118 + j * 0.058, 0.01, 0.094, g)
  box(0.193, 0.097, 0.057, paint, len + 0.057, 0.022, 0.06, g).rotation.z = 0.16
  for (let j = 0; j < 4; j++) tube(g, steel, 0.012, 0.012, 0.043, len + j * 0.044, 0.089, 0.06)
  for (const x of [-0.213, -0.104, 0.031]) box(0.034, 0.123, 0.02, steel, x, 0.003, 0.1, g)
  for (let j = -1; j <= 1; j++)
    box(len + 0.213, 0.004, 0.004, steel, len / 2 - 0.105, 0.012 + j * 0.016, 0.114, g)
  for (let j = 0; j < 2; j++) oval(g, steel, -0.285 + 0.062 * j, -0.094, 0.087, 0.018, 0.018, 0.012)
  return g
}
function microphone(root, x, z) {
  const stand = group(root, x, 1, z + 0.712)
  for (let i = 0; i < 3; i++)
    link(
      stand,
      ebony,
      [0, 0.16, 0],
      [0.33 * Math.sin((i * tau) / 3), 0.02, 0.33 * Math.cos((i * tau) / 3)],
      0.018,
    )
  link(stand, ebony, [0, 0, 0], [0, 1.87, 0], 0.016)
  link(stand, steel, [0, 1.705, 0.11], [0, 1.842, -0.127], 0.015)
  link(stand, ebony, [0, 1.785, 0.08], [0, 1.844, -0.19], 0.032)
  oval(stand, steel, 0, 1.844, -0.207, 0.048, 0.048, 0.064)
  const cable = new T.CatmullRomCurve3([
    V(0, 1.785, 0.081),
    V(0.17, 1.21, 0.083),
    V(0.09, 0.38, 0.09),
    V(0.15, 0.014, 0.1),
    V(0.98, 0.008, 0.26),
    V(1.42, 0.013, -1.06),
  ])
  mesh(stand, new T.TubeGeometry(cable, 28, 0.007, 5, false), ebony)
}
function musician(root, box, i, homeX, homeZ) {
  const g = group(root, homeX, 1, homeZ),
    patch = shadow(root)
  const top = group(g)
  const { head, jacket, voice } = torso(top, i, box)
  const guitar = makeGuitar(top, i, box)
  const strap = segment(top, ebony, 0.026)
  const shoulders = [V(-0.25, 0.701, 0.012), V(0.25, 0.701, 0.012)]
  const hands = shoulders.map((shoulder, n) => {
    const palm = oval(top, skin, 0, 0, 0, 0.06, 0.077, 0.045)
    const arm = joint(top, jacket, i === 0 ? skin : jacket, 0.074, 0.412, V(n ? 0.82 : -1, -1, -0.39))
    const thumb = oval(top, skin, 0, 0, 0, 0.026, 0.041, 0.025)
    return (point) => {
      palm.position.copy(point)
      thumb.position.copy(point)
      thumb.position.x += n ? -0.039 : 0.039
      thumb.position.y += 0.036
      arm(shoulder, point)
    }
  })
  const legs = [-1, 1].map((side) => {
    const foot = group(g)
    box(0.155, 0.078, 0.32, sole, 0, -0.036, 0.071, foot)
    oval(foot, ebony, 0, 0, 0.045, 0.083, 0.081, 0.165)
    return { side, foot, hip: V(), move: joint(g, ebony, ebony, 0.098, 0.513, V(side * 0.19, 0, 1)) }
  })
  const grip = V(),
    pick = V(),
    lifted = V(),
    anchor = V(),
    strapTop = V(0.214, 0.735, 0.123)
  if (i !== 2) microphone(root, homeX, homeZ)
  return ({ t, ph, amp, a }) => {
    const p = direction(t, i)
    const filter = Math.max(0.1, 1 - smooth((t - 230.75) / 2.15))
    const drive = amp * filter
    const swing = Math.sin(ph * Math.PI * 0.5 + i * 1.61)
    const hit = 0.5 + 0.5 * Math.cos((ph - 0.055 * i) * tau)
    const focus = p.atMic
    const loose = 1 - focus
    const pace = Math.min(1, Math.abs(p.walk) * 1.1 + Math.abs(p.back) * 0.57)
    const lean = (0.029 + 0.108 * loose) * drive * swing
    const bounce = (0.062 + 0.086 * loose) * hit * drive
    const x = lean + 0.115 * p.legKick
    const y = 1.014 - bounce * (1 - 0.58 * focus) - p.dip + p.lift - 0.09 * p.breakDown + 0.035 * p.legKick
    g.position.set(homeX + p.walk, 1, homeZ + p.back)
    g.rotation.y = loose * ((i === 1 ? 0.2 : 0.22 * (1 - i)) + 0.19 * swing) - p.tuck * 0.09
    patch.position.set(g.position.x, 1.012, g.position.z)
    patch.material.uniforms.alpha.value = 0.75 - 0.39 * p.tuck
    top.position.set(x, y, focus * 0.041)
    top.rotation.set(
      0.095 +
        0.113 * focus +
        drive * hit * (0.07 + 0.12 * loose) +
        0.44 * p.breakDown -
        0.16 * p.tuck -
        0.21 * p.legKick,
      0.045 * swing + 0.11 * p.tuck,
      -lean * 0.79 + 0.115 * p.tuck,
    )
    head.rotation.set(
      -0.19 * focus + 0.28 * loose * drive * Math.cos((ph - 0.08) * tau) - 0.24 * p.wave - 0.32 * p.tuck,
      0.12 * Math.sin(t * 1.13) + loose * 0.21 * swing,
      0.061 * swing,
    )
    voice(p.singing * (0.08 + 0.92 * (a.envelope?.(t) ?? a.mid)))
    guitar.rotation.set(
      0.04,
      0.052 * swing,
      0.247 +
        drive * 0.069 * swing +
        0.38 * p.tuck +
        0.18 * p.wave +
        0.31 * p.flourish * hit +
        0.16 * p.legKick,
    )
    guitar.updateMatrix()
    strap(strapTop, anchor.set(-0.235, 0.09, 0.024).applyMatrix4(guitar.matrix))
    const down = Math.sin((ph - 0.12) * tau + 0.28 * i) + p.flourish * 0.23 * Math.sin((ph - 0.125) * tau * 2)
    pick
      .set(-0.125 + 0.036 * down, 0.014 + (i === 2 ? 0.042 : 0.132) * down * (0.43 + drive * 0.7), 0.143)
      .applyMatrix4(guitar.matrix)
    lifted.set(-0.53 + 0.218 * Math.sin(t * 5.1), 1.422 + 0.052 * hit, 0.16)
    pick.lerp(lifted, p.wave)
    grip
      .set(0.55 + 0.096 * Math.sin(ph * 0.827 + i) + 0.06 * Math.cos(t * 2 + i), 0.029, 0.117)
      .applyMatrix4(guitar.matrix)
    hands[0](pick)
    hands[1](grip)
    for (const { side, foot, hip, move } of legs) {
      const step = stride(t, i, side, p)
      const kick = side === -1 ? p.legKick : 0
      hip.set(x + side * 0.127, y + 0.04, 0)
      foot.position.set(
        side * (0.278 + 0.072 * loose + p.spread * [0.57, 0.82, 0.31][i]) + step.offset * (1 - p.tuck),
        0.077 +
          p.lift +
          p.tuck * ((side === 1 ? 0.225 : 0.141) + (i === 2 ? 0.11 : 0.026)) +
          0.11 * step.lift * (1 - p.tuck) +
          kick * 0.88,
        -side * 0.093 + pace * 0.075 * step.lift - p.tuck * 0.13 + kick * 0.81,
      )
      foot.rotation.set(0.4 * p.tuck - 0.37 * kick, side * 0.26, side * p.tuck * 0.34)
      move(hip, foot.position)
    }
  }
}

function drummer(root, box, dark, lip) {
  box(4.5, 0.73, 2.9, dark, 0, 1.365, -4.36)
  box(4.5, 0.048, 0.046, lip, 0, 1.715, -2.898)
  const kit = group(root, 0, 1.73, -4.27)
  const shell = finish(0x562722, 0.19)
  function drum(x, y, z, r, h, rotate = 0) {
    const g = group(kit, x, y, z)
    g.rotation.x = rotate
    tube(g, shell, r, r, h)
    for (const d of [-1, 1]) tube(g, steel, r + 0.013, r + 0.013, 0.032, 0, h * 0.5 * d, 0)
    tube(g, ivory, r - 0.027, r - 0.027, 0.022, 0, h * 0.5 + 0.016, 0)
    for (let i = 0; i < 8; i++)
      tube(g, steel, 0.011, 0.011, h, r * Math.sin((tau * i) / 8), 0, r * Math.cos((tau * i) / 8))
  }
  drum(0, 0.519, 0.466, 0.503, 0.62, Math.PI / 2)
  drum(-0.65, 0.81, 0.14, 0.29, 0.18)
  drum(0.752, 0.691, 0.15, 0.322, 0.43)
  drum(-0.19, 1.071, 0.25, 0.21, 0.247, -0.215)
  drum(0.29, 1.083, 0.22, 0.242, 0.268, -0.22)
  const cymbals = [
    [-1.04, 1.46, 0.017, 0.439],
    [1.09, 1.54, 0.05, 0.49],
    [-0.77, 1.165, -0.309, 0.269],
  ].map(([x, y, z, r]) => {
    tube(kit, steel, 0.016, 0.016, y, x, y / 2, z)
    tube(kit, steel, 0.047, 0.047, 0.065, x, y + 0.027, z)
    const disk = tube(kit, brass, r * 0.2, r, 0.049, x, y, z)
    return disk
  })
  for (const x of [-0.65, 0.752]) {
    tube(kit, steel, 0.017, 0.017, 0.72, x, 0.36, 0.14)
    for (const d of [-1, 1]) link(kit, steel, [x, 0.31, 0.14], [x + d * 0.21, 0.02, 0.18], 0.014)
  }
  for (const x of [-0.18, 0.29]) link(kit, steel, [0, 0.68, 0.28], [x, 1.04, 0.22], 0.015)
  tube(kit, ebony, 0.235, 0.235, 0.097, 0, 0.619, -0.68)
  tube(kit, steel, 0.023, 0.023, 0.61, 0, 0.317, -0.68)
  for (const d of [-1, 1]) {
    link(kit, ebony, [d * 0.103, 0.701, -0.61], [d * 0.32, 0.56, -0.17], 0.095)
    link(kit, ebony, [d * 0.32, 0.56, -0.17], [d * 0.32, 0.066, -0.06], 0.081)
    oval(kit, sole, d * 0.32, 0.076, 0.025, 0.11, 0.081, 0.17)
  }
  const player = group(kit, 0, 0.68, -0.65)
  const { head, jacket } = torso(player, 3, box)
  const arms = [-1, 1].map((side) => {
    const arm = joint(player, jacket, skin, 0.068, 0.405, V(side, -1, -0.06))
    const shoulder = V(side * 0.264, 0.655, 0)
    const hand = oval(player, skin, 0, 0, 0, 0.065, 0.068, 0.064)
    const stick = segment(player, ivory, 0.012)
    const end = V()
    return (beat, fill) => {
      const f = beat - Math.floor(beat)
      const raised = Math.sin(Math.PI * f) ** 2
      const wrist = hand.position
      wrist.set(side * (0.423 + 0.086 * fill), 0.53 + 0.337 * raised + 0.14 * fill, 0.383)
      end.set(side * (0.618 + 0.33 * fill), 0.255 + raised * 0.97 + 0.55 * fill, 0.824)
      arm(shoulder, wrist)
      stick(wrist, end)
    }
  })
  return ({ ph, amp, t, a }) => {
    const drive = amp * (1 - smooth((t - 230.8) / 1.6))
    const fill = smooth((drive - 0.62) * 3) * (0.5 + 0.5 * Math.sin(t * 2.13))
    const beat = Math.min(ph, 436)
    head.rotation.x = 0.24 * drive * Math.cos(beat * tau)
    player.rotation.y = 0.146 * drive * Math.sin(beat * 1.54)
    player.rotation.x = 0.085 + 0.114 * drive * Math.sin(beat * Math.PI)
    arms[0](beat * 2, fill * 0.11)
    arms[1](beat + fill * 0.5, fill)
    cymbals.forEach((c, i) => {
      c.rotation.z =
        (i === 1 ? 0.13 : -0.15) + (0.026 + 0.12 * a.snare) * drive * Math.sin(beat * tau * 3.5 + i)
    })
  }
}
export function makeMusicians(root, box, dark, lip) {
  const band = [
    musician(root, box, 0, -3.84, -0.72),
    musician(root, box, 1, 0, 0.1),
    musician(root, box, 2, 3.82, -0.82),
    drummer(root, box, dark, lip),
  ]
  return (state) => band.forEach((update) => update(state))
}
