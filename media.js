const $ = (id) => document.getElementById(id)
const clamp = (x) => Math.min(1, Math.max(0, x))
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
export const shiftLabel = (s) => s.toFixed(1) + ' s'

export function connectTimeline(audio) {
  const seek = $('seek'),
    canvas = $('bars'),
    tip = $('tip'),
    jump = $('jump')
  let peaks = null,
    renderKey = '',
    version = 0,
    drag = null
  const duration = () => (Number.isFinite(audio.duration) ? audio.duration : 0)
  async function analyze(file) {
    const ticket = ++version
    peaks = null
    // Use a low sample rate for the waveform.
    if (file.size > 120 * 1024 * 1024) return
    try {
      const offline = new OfflineAudioContext(2, 1, 8000)
      const decoded = await offline.decodeAudioData(await file.arrayBuffer())
      if (ticket !== version) return
      const samples = decoded.getChannelData(0),
        n = 640,
        step = Math.max(1, Math.floor(samples.length / n))
      const values = Array.from({ length: n }, (_, i) => {
        let sum = 0
        for (let j = i * step; j < Math.min(samples.length, (i + 1) * step); j += 2) sum += samples[j] ** 2
        return Math.sqrt(sum / step)
      })
      const peak = Math.max(...values) || 1
      peaks = values.map((v) => v / peak)
      return vocalEnvelope(
        samples,
        decoded.getChannelData(Math.min(decoded.numberOfChannels - 1, 1)),
        decoded.sampleRate,
      )
    } catch {
      /* Seeking still works if waveform decoding fails. */
    }
  }
  function bars(progress) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(devicePixelRatio, 2)
    const key = [w, h, ratio, Math.floor(progress * w), version, !!peaks].join()
    if (key === renderKey || !w) return
    renderKey = key
    canvas.width = w * ratio
    canvas.height = h * ratio
    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    const n = Math.ceil(w / 3.5)
    for (let i = 0; i < n; i++) {
      const value = peaks?.[Math.floor((i / n) * peaks.length)] || 0
      const height = Math.max(3, Math.round(value * h * 0.94))
      ctx.fillStyle = i / n < progress ? '#ff504b' : '#ffffff80'
      ctx.fillRect((i * w) / n, (h - height) / 2, 2, height)
    }
  }
  function render() {
    const d = duration(),
      fraction = drag ?? clamp(d ? audio.currentTime / d : 0)
    if (drag === null) seek.value = fraction
    const elapsed = clock(fraction * d)
    if ($('elapsed').textContent !== elapsed) {
      $('elapsed').textContent = elapsed
      seek.setAttribute('aria-valuetext', elapsed)
    }
    if ($('duration').textContent !== clock(d)) $('duration').textContent = clock(d)
    $('needle').style.left = fraction * 100 + '%'
    bars(fraction)
  }
  function go(time) {
    if (duration()) audio.currentTime = Math.min(duration(), Math.max(0, time))
    render()
  }
  function preview(e) {
    const box = seek.getBoundingClientRect(),
      f = clamp((e.clientX - box.left) / box.width)
    tip.hidden = false
    tip.style.left = f * 100 + '%'
    tip.textContent = clock(duration() * f)
    if (seek.hasPointerCapture(e.pointerId)) {
      drag = f
      seek.value = f
      render()
    }
  }
  seek.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    seek.setPointerCapture(e.pointerId)
    preview(e)
  }
  seek.onpointermove = preview
  seek.onpointerup = (e) => {
    if (drag === null) return
    preview(e)
    go(drag * duration())
    drag = null
    tip.hidden = true
  }
  seek.onpointercancel = () => {
    drag = null
    tip.hidden = true
  }
  seek.onpointerleave = () => {
    if (drag === null) tip.hidden = true
  }
  seek.oninput = () => go(+seek.value * duration())
  seek.onkeydown = (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    go(audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5))
  }
  $('elapsed').onclick = () => {
    $('minutes').value = Math.floor(audio.currentTime / 60)
    $('seconds').value = Math.floor(audio.currentTime % 60)
    $('shareNote').textContent = 'The link opens the selected stage and camera on this device.'
    jump.showModal()
  }
  jump.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    go(+$('minutes').value * 60 + +$('seconds').value)
    jump.close()
  }
  return { analyze, render, go }
}

// Estimate foreground syllables from the local stereo master, with a moving
// noise floor so a louder chorus does not hold the jaw open continuously.
function vocalEnvelope(left, right, rate) {
  const frames = 30,
    hop = Math.round(rate / frames)
  const values = new Float32Array(Math.floor(left.length / hop))
  let lo = 0,
    hi = 0
  for (let i = 0; i < values.length; i++) {
    let mid = 0,
      side = 0
    for (let j = i * hop; j < (i + 1) * hop; j++) {
      const sum = (left[j] + right[j]) * 0.5
      lo += (sum - lo) * 0.18
      hi += (sum - hi) * 0.83
      mid += (hi - lo) ** 2
      side += ((left[j] - right[j]) * 0.5) ** 2
    }
    values[i] = Math.max(0, Math.sqrt(mid / hop) - 0.21 * Math.sqrt(side / hop))
  }
  const shape = values.map((v, i) => {
    const window = values.slice(Math.max(0, i - 22), i + 22).sort()
    const floor = window[Math.floor(0.12 * window.length)],
      peak = window[Math.floor(0.94 * window.length)]
    return clamp((v - floor) / Math.max(0.012, peak - floor))
  })
  return (time) => {
    const f = (time * rate) / hop,
      i = Math.floor(f)
    return (shape[i] || 0) * (1 - f + i) + (shape[i + 1] || 0) * (f - i)
  }
}
