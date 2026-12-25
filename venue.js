import { gate } from './performance.js'

// Keep both files on this device. The offline build inlines the same bytes.
export async function asset(name) {
  const data = document.getElementById(name)?.textContent
  if (data) {
    const binary = atob(data),
      bytes = new Uint8Array(binary.length)
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes.buffer
  }
  const result = await fetch('./local/' + name + '.mp3')
  if (!result.ok || !result.headers.get('content-type')?.startsWith('audio/'))
    throw Error('Missing local audio')
  return result.arrayBuffer()
}

const reactions = [
  // Start, end, recording offset, gain, attack
  [0, 6.6, 0.52, 0.43, 0.35],
  [18.8, 23.8, 8.15, 0.25, 0.7],
  [45.15, 49.4, 1.68, 0.32, 0.5],
  [57.8, 63.12, 7.4, 0.46, 1.45],
  [63.18, 71.9, 0, 0.86, 0.27],
  [81.6, 88, 2.8, 0.25, 0.64],
  [99.2, 105, 8.7, 0.4, 0.45],
  [116.8, 120.9, 3.7, 0.34, 0.6],
  [128.5, 131.92, 7, 0.4, 0.64],
  [131.93, 139.6, 0.14, 0.72, 0.25],
  [150.5, 155.6, 10.4, 0.36, 0.42],
  [177, 183, 4.7, 0.31, 0.9],
  [185.3, 192.6, 0.85, 0.61, 0.65],
  [197.4, 201.7, 8.3, 0.46, 0.67],
  [201.72, 211, 0.05, 0.85, 0.35],
  [219.3, 225.4, 5.3, 0.46, 1.2],
  [225.37, 230.73, 0.22, 0.66, 0.21],
  [230.73, 240.12, 0, 1, 0.3],
]
export function fillVenue(ctx, track, output) {
  const bus = ctx.createGain(),
    wet = ctx.createGain(),
    cheers = ctx.createGain()
  bus.gain.value = 0
  cheers.gain.value = 0
  bus.connect(output)
  cheers.connect(bus)
  // Different early reflections for the left and right sides of the hall.
  const verb = ctx.createConvolver(),
    ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.38), ctx.sampleRate)
  let seed = 37
  for (let n = 0; n < 2; n++) {
    const d = ir.getChannelData(n)
    for (let i = Math.floor(0.027 * ctx.sampleRate); i < d.length; i++) {
      seed = (seed * 16807) % 2147483647
      d[i] = (seed / 1073741823 - 1) * Math.exp((-6.9 * i) / d.length)
    }
    for (const t of [0.046, 0.082, 0.117]) d[Math.floor(ctx.sampleRate * (t + n * 0.007))] = 3.6
  }
  verb.buffer = ir
  wet.gain.value = 0.31
  track.connect(verb).connect(wet).connect(bus)
  let buffer, source, active, start, offset
  asset('audience')
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => (buffer = decoded))
    .catch(() => console.warn('Audience recording unavailable.'))
  function stop() {
    if (source) {
      source.stop()
      source.disconnect()
      source = null
    }
    active = null
  }
  return (t, playing, mix) => {
    const now = ctx.currentTime
    const amount = playing ? mix : 0
    if (bus.gain.value !== amount) bus.gain.setTargetAtTime(amount, now, 0.025)
    const cue = amount && buffer && reactions.find(([a, b]) => t >= a && t < b)
    if (!cue) {
      if (source) stop()
      return
    }
    const [from, to, at, level, attack] = cue
    const position = t - from + at
    if (cue !== active || Math.abs(now - start + offset - position) > 0.13) {
      stop()
      active = cue
      start = now
      offset = position
      source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(cheers)
      source.start(now, position)
    }
    const env = gate(t, from, to, attack) * Math.min(1, (to - t) / 1.42)
    cheers.gain.setTargetAtTime(level * env * 0.62, now, 0.045)
  }
}
