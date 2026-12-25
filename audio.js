import { fillVenue } from './venue.js'
import { BEATS, SCENES } from './guide.js'
// Smooth small beat-tracking variations without losing the tempo change.
const SMOOTH = BEATS.map((v, i) => {
  const r = Math.min(3, i, BEATS.length - 1 - i)
  let q = 0
  for (let j = i - r; j <= i + r; j++) q += BEATS[j]
  return q / (2 * r + 1)
})
const before = (list, t, get) => {
  let a = 0,
    b = list.length
  while (a < b) {
    const m = (a + b) >> 1
    get(list[m]) <= t ? (a = m + 1) : (b = m)
  }
  return a - 1
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export class Sound {
  constructor() {
    this.el = new Audio()
    this.el.loop = false
    this.ambience = 0.32
    this.volume = 0.8
    this.muted = false
    this.gains = [0, 0, 0]
    this.reset()
  }
  reset() {
    this.bass = this.mid = this.high = this.kick = this.snare = 0
    this.beats = 0
    this.cue = 0
    this.peak = [0.15, 0.15, 0.15]
    this.avg = [0, 0]
    this.last = [0, 0]
    this.prev = null
    this.scene = null
    this.beat = -1
    this.clock = 0
    this.phase = 0
  }
  init() {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.an = this.ctx.createAnalyser()
      this.an.fftSize = 2048
      this.an.smoothingTimeConstant = 0
      this.data = new Uint8Array(this.an.frequencyBinCount)
      this.elNode = this.ctx.createMediaElementSource(this.el)
      this.input = this.ctx.createGain()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.filters = [
        ['lowshelf', 180],
        ['peaking', 1000],
        ['highshelf', 4800],
      ].map(([type, freq], i) => {
        const node = this.ctx.createBiquadFilter()
        node.type = type
        node.frequency.value = freq
        node.gain.value = this.gains[i]
        return node
      })
      this.backing = this.ctx.createGain()
      this.elNode.connect(this.backing).connect(this.input)
      this.filters.reduce((last, filter) => last.connect(filter), this.input).connect(this.master)
      this.master.connect(this.ctx.destination)
      this.filters[2].connect(this.an)
      this.venue = fillVenue(this.ctx, this.filters[2], this.master)
    }
    return this.ctx.resume()
  }
  prepare(file) {
    this.el.pause()
    this.reset()
    if (this.url) URL.revokeObjectURL(this.url)
    this.file = file
    this.url = URL.createObjectURL(file)
    this.el.src = this.url
    this.el.load()
  }
  async play() {
    await Promise.all([this.init(), this.el.play()])
  }
  setVolume(value, muted = false) {
    this.volume = value
    this.muted = muted
    this.master?.gain.setTargetAtTime(muted ? 0 : value, this.ctx.currentTime, 0.012)
  }
  setEQ(i, value) {
    this.gains[i] = value
    this.filters?.[i].gain.setTargetAtTime(value, this.ctx.currentTime, 0.02)
  }
  note(frequency, type) {
    this.init()
    const voice = this.ctx.createOscillator(),
      amp = this.ctx.createGain(),
      now = this.ctx.currentTime
    voice.type = type
    voice.frequency.value = frequency
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(type === 'sawtooth' ? 0.065 : 0.145, now + 0.013)
    voice.connect(amp).connect(this.input)
    voice.start()
    return () => {
      amp.gain.cancelAndHoldAtTime?.(this.ctx.currentTime)
      amp.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04)
      voice.stop(this.ctx.currentTime + 0.3)
    }
  }
  update(t, dt) {
    const real = this.el.currentTime
    const playing = !this.el.paused && !this.el.seeking && this.el.readyState >= 3
    if (playing) this.clock += dt
    const error = real - this.clock
    this.clock = !playing || Math.abs(error) > 0.09 ? real : this.clock + error * (1 - Math.exp(-dt * 5))
    this.venue?.(real, playing, this.ambience)
    this.kick *= Math.exp(-dt * 7)
    this.snare *= Math.exp(-dt * 8)
    this.guidedScene()
    if (!this.an) return
    this.an.getByteFrequencyData(this.data)
    const hz = this.ctx.sampleRate / 2048,
      d = this.data
    const band = (a, b) => {
      let s = 0,
        i = Math.max(1, Math.floor(a / hz)),
        e = Math.ceil(b / hz),
        n = e - i
      for (; i < e; i++) s += d[i] / 255
      return s / n
    }
    const flux = (a, b) => {
      if (!this.prev) return 0
      let s = 0,
        i = Math.max(1, Math.floor(a / hz)),
        e = Math.ceil(b / hz),
        n = e - i
      for (; i < e; i++) s += Math.max(0, d[i] - this.prev[i]) / 255
      return s / n
    }
    const raw = [band(30, 160), band(250, 2200), band(3500, 11000)]
    const out = raw.map((v, i) => {
      this.peak[i] = Math.max(0.12, v, this.peak[i] * Math.exp(-dt * 0.05))
      return clamp(v / this.peak[i])
    })
    const ease = 1 - Math.exp(-dt * 14)
    this.bass += (out[0] - this.bass) * ease
    this.mid += (out[1] - this.mid) * ease
    this.high += (out[2] - this.high) * ease
    const transient = flux(1800, 8000)
    if (playing && transient > this.avg[1] * 2 + 0.035 && t - this.last[1] > 0.2) {
      this.last[1] = t
      this.snare = 1
    }
    this.avg[1] += (transient - this.avg[1]) * (1 - Math.exp(-dt * 3))
    if (!this.prev) this.prev = new Uint8Array(d.length)
    this.prev.set(d)
  }
  guidedScene() {
    const now = this.clock,
      i = before(BEATS, now, (v) => v),
      n = Math.max(
        0,
        before(SCENES, now, (v) => v[0]),
      ),
      s = SCENES[n]
    if (i !== this.beat) {
      if (i >= 0 && !this.el.paused && now - BEATS[i] < 0.12) this.kick = 1
      this.beat = i
    } else this.kick = Math.min(this.kick, i < 0 ? 0 : Math.exp(-Math.max(0, now - BEATS[i]) * 7))
    const j = Math.min(
      SMOOTH.length - 2,
      Math.max(
        0,
        before(SMOOTH, now, (v) => v),
      ),
    )
    this.phase = j + (now - SMOOTH[j]) / (SMOOTH[j + 1] - SMOOTH[j])
    this.beats = Math.max(0, i)
    this.cue = n
    this.scene = { art: s[1], cam: s[2], energy: s[3], dark: s[4] }
  }
}
