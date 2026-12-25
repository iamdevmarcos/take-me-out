import { bandCamera, crowdEnergy } from './performance.js'
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { makeCrowd } from './crowd.js'
import { makeBand } from './band.js'
import { makePyramid } from './pyramid.js'
import { makeLighting } from './lighting.js'

const palettes = [
  [0x273aff, 0x78cdff],
  [0xff2610, 0xffcdb5],
  [0x3739ff, 0xf54dff],
  [0x00d5c6, 0x64f6ff],
  [0xff6310, 0xffdf7d],
  [0x592aff, 0x57ffc8],
  [0xff0e55, 0xffbca1],
  [0x1957ff, 0x70dbff],
].map((pair) => pair.map((rgb) => new T.Color(rgb)))
const bandColors = [1, 1, 2, 6, 4, 2, 1, 3, 4, 7, 5, 2, 1, 4, 7, 5, 4, 2, 3, 1, 4, 7, 1, 1]
const pyramidColors = [0, 0, 2, 7, 3, 6, 1, 4, 7, 2, 5, 3, 0, 1, 2, 5, 0, 3, 6, 7, 3, 4, 0, 0]
const views = [
  null,
  [[0, 2.57, 20.8], [0, 5.93, -2], 44],
  [[-5.2, 2.58, 7.85], [0, 4.4, -1.2], 58],
  [[-13.6, 9.2, 16.8], [0, 4.2, -2], 44],
  [[3.8, 5.82, 4.2], [0, 4.85, -0.42], 49],
  [[8, 12.6, 32], [0, 3.88, -2], 39],
]
const bandViews = [
  null,
  [[-1.97, 3.6, 13.72], [0, 3.13, -1.8], 40],
  [[-5.8, 2.35, 6.08], [-0.86, 2.26, -0.35], 42],
  [[9.64, 6.18, 12.94], [0, 3.17, -1], 41],
  [[2.55, 2.56, 3.67], [0, 2.53, 0.18], 33],
  [[-5.24, 10, 28], [0, 3.32, -1], 36],
]
const V = (...p) => new T.Vector3(...p)
const clamp = T.MathUtils.clamp

export function makeStage(canvas) {
  const small = matchMedia('(pointer:coarse)').matches
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.14, 115)
  scene.background = new T.Color(0x010106)
  scene.fog = new T.FogExp2(0x030416, 0.012)
  const main = palettes[0][0].clone(),
    accent = palettes[0][1].clone()
  const u = { c1: { value: main }, c2: { value: accent } }
  for (const v of ['bass', 'mid', 'high', 'kick', 't', 'beat', 'cue', 'flash', 'crowd', 'energy'])
    u[v] = { value: 0 }
  function box(w, h, d, material, x, y, z, parent = scene) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const dark = new T.MeshStandardMaterial({ color: 0x0b0d18, roughness: 0.47, metalness: 0.42 })
  const lip = new T.MeshBasicMaterial()
  const band = new T.Group(),
    pyramid = new T.Group()
  scene.add(band, pyramid)
  box(32, 1, 12, dark, 0, 0.5, -4)
  box(31.8, 0.025, 0.06, lip, 0, 1, 1.99)
  box(94, 0.11, 80, dark, 0, -0.06, 20)
  for (const d of [-1, 1]) {
    box(0.7, 14, 0.62, dark, d * 15, 7, -4)
    for (let i = 0; i < 9; i++)
      box(1.35, 0.47, 0.95, dark, d * (13.5 + i * 0.06), 10.6 - i * 0.49, -2 + 0.04 * i)
    for (let i = 0; i < 8; i++) box(3.8, 0.65, 48, dark, d * (19 + i * 0.73), i * 0.61, 16)
  }
  for (let i = 0; i < 4; i++)
    box(36, 0.16, 0.16, dark, 0, 11.8 + 0.5 * (i % 2), -1.6 - Math.floor(i / 2) * 0.46)
  for (let i = -17; i <= 17; i++)
    box(0.052, 1.12, 0.052, dark, i, 12.03, -1.54).rotation.z = (i % 2 ? -1 : 1) * 1.1
  const inside =
    (group) =>
    (w, h, d, mat, x, y, z, parent = group) =>
      box(w, h, d, mat, x, y, z, parent)
  const updateBand = makeBand(band, inside(band), dark, lip, u)
  const rig = makePyramid(pyramid, inside(pyramid), dark, u)
  const updateLights = makeLighting(scene, u, box, dark, rig.fixtures)
  const audience = new T.Group()
  scene.add(audience)
  makeCrowd(audience, u, small)
  scene.add(new T.HemisphereLight(0xc3d2ff, 0x090813, 0.72))
  const rim = new T.DirectionalLight(0xffffff, 4)
  rim.position.set(0, 8, -5)
  scene.add(rim)
  const warm = new T.Color(0xffe4ca)
  const front = new T.PointLight(0xffffff, 55, 19, 1.7)
  front.position.set(0, 8, 4)
  scene.add(front)
  const back = new T.PointLight(0xffffff, 65, 20, 1.6)
  back.position.set(0, 6, -5.85)
  scene.add(back)
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.5, 0.37, 0.49)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  const film = new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 v; uniform sampler2D tDiffuse;
      void main(){
        vec3 c=texture2D(tDiffuse,v).rgb;
        vec2 p=(v-.5)*2.;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5;
        c*=1.-.4*smoothstep(.32,1.85,dot(p,p));
        c+=grain*.028*smoothstep(.025,.32,length(c));
        gl_FragColor=vec4(c,1.);
      }`,
  })
  composer.addPass(film)
  let quality = 0,
    slow = 0,
    samples = 0,
    idleKey,
    settling = 0
  function resize() {
    idleKey = null
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1
    const ratio = Math.min(Math.sqrt(2400000 / (w * h)), devicePixelRatio, small ? 1.3 : 1.5) * 0.8 ** quality
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(ratio)
    composer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  let yaw = 0,
    pitch = 0,
    zoom = 1,
    view = 0,
    amp = 0.6,
    flash = 0,
    dim = 0,
    lastFlash = -10
  let previousMode = '',
    lastT = 0
  const pos = V(),
    aim = V(),
    target = V()
  return {
    look(dx, dy) {
      yaw = clamp(yaw - dx * 0.004, -1.13, 1.13)
      pitch = clamp(pitch + dy * 0.002, -0.28, 0.49)
    },
    zoom(k) {
      zoom = clamp(zoom * k, 0.55, 1.7)
    },
    recenter() {
      yaw = pitch = 0
      zoom = 1
    },
    draw(dt, a, { camera: choice, mode, soft }) {
      const running = !a.el.paused
      const t = a.clock
      // Let lights and camera settle, then stop rendering on pause.
      if (!running) {
        const key = [
          mode,
          choice,
          soft,

          yaw,
          pitch,
          zoom,
          t,
          a.cue,
          Math.round(a.bass * 100),
          Math.round(a.high * 100),
        ].join()
        if (idleKey !== key) {
          idleKey = key
          settling = 0
        } else if ((settling += dt) > 1.75) return
      } else idleKey = null
      const opening = !running && a.el.currentTime < 0.04
      const ph = opening ? 0 : a.phase,
        kick = a.kick * (soft ? 0.2 : 1)
      const energy = opening ? 0.68 : (a.scene?.energy ?? 0.3)
      const art = opening ? 0 : (a.scene?.art ?? a.cue % 6)
      const jump = Math.abs(t - lastT) > 0.42
      lastT = t
      const switched = mode !== previousMode
      const ease = jump || switched ? 1 : 1 - Math.exp(-dt * 4.5)
      previousMode = mode
      amp += (energy - amp) * ease
      dim += ((opening ? 0 : (a.scene?.dark ?? 0)) - dim) * ease
      renderer.toneMappingExposure = (1 - 0.76 * dim) * (mode === 'band' ? 0.8 : 1)
      if (running && !soft && a.snare > 0.92 && energy > 0.68 && t - lastFlash > 0.62) {
        flash = 0.5
        lastFlash = t
      }
      if (jump) lastFlash = t
      flash = soft ? 0 : flash * Math.exp(-dt * 9)
      const pal = palettes[(mode === 'band' ? bandColors : pyramidColors)[a.cue % 24]]
      main.lerp(pal[0], ease)
      accent.lerp(pal[1], ease)
      for (const [k, value] of Object.entries({
        energy: amp,
        t,
        kick,
        beat: ph,
        crowd: crowdEnergy(t),
        bass: a.bass,
        mid: a.mid,
        high: a.high,
        cue: art,
        flash,
      }))
        u[k].value = value
      const state = { energy: amp, amp, t, ph, art, kick, mode, soft, main, accent, ease, a }
      band.visible = mode === 'band'
      pyramid.visible = !band.visible
      if (band.visible) updateBand(state)
      else rig.update(state)
      updateLights(state)
      rim.color.copy(accent)
      rim.intensity = band.visible ? 2.45 + amp * 1.36 + kick : 3 + amp * 3 + kick * 2
      front.color.copy(accent)
      if (band.visible) front.color.lerp(warm, 0.71)
      front.intensity = band.visible ? 105 : 48
      back.color.copy(main)
      back.intensity = 75 + 45 * kick
      lip.color.copy(main).multiplyScalar(0.22 + kick * 0.23)
      const auto = band.visible ? bandCamera(t) : opening ? 1 : [1, 3, 2, 5][a.scene?.cam ?? 0]
      const want = choice || auto
      const cut = want !== view || switched
      if (cut) {
        view = want
        yaw = pitch = 0
        zoom = 1
      }
      const [eye, center, fov] = (band.visible ? bandViews : views)[view]
      pos.set(...eye)
      target.set(...center)
      if (choice === 0) {
        const close = band.visible && view === 4
        pos.x += Math.sin(t * 0.23) * (close ? 0.31 : 1.04)
        pos.y += Math.sin(t * 0.29) * (close ? 0.064 : 0.154)
        pos.z += Math.sin(t * 0.22) * (close ? 0.16 : 0.64)
      }
      const aspect = camera.aspect
      const portrait = Math.max(0, 1.24 - aspect)
      camera.fov =
        fov + portrait * (band.visible ? (view === 1 ? 51 : view === 4 ? 27 : 36) : view === 1 ? 55 : 39)
      if (band.visible && view === 1 && aspect < 1) {
        target.y -= portrait * 0.12
        pos.z += portrait * 2.7
      }
      camera.updateProjectionMatrix()
      const dx = pos.x - target.x,
        dz = pos.z - target.z,
        cs = Math.cos(yaw),
        sn = Math.sin(yaw)
      pos.x = target.x + (dx * cs + dz * sn) * zoom
      pos.z = target.z + (dz * cs - dx * sn) * zoom
      pos.y = Math.max(1.65, target.y + (pos.y - target.y) * zoom + pitch * 13)
      const damping = cut || jump ? 1 : 1 - Math.exp(-dt * 9)
      camera.position.lerp(pos, damping)
      aim.lerp(target, damping)
      camera.lookAt(aim)
      audience.visible = camera.position.z > 10 || camera.position.y > 3.25
      composer.render()
      if (running) {
        slow += dt
        if (++samples === 90) {
          if (slow > 2.6 && quality < 2) {
            quality++
            resize()
          }
          samples = slow = 0
        }
      }
    },
  }
}
