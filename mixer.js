const $ = (id) => document.getElementById(id)

export function connectDesk(sound, desk) {
  const sliders = ['Bass', 'Midrange', 'Treble'].map((name, i) => {
    const label = document.createElement('label'),
      slider = document.createElement('input'),
      value = document.createElement('output')
    Object.assign(slider, { type: 'range', min: -12, max: 12, step: 1, value: 0 })
    slider.setAttribute('aria-label', name)
    slider.oninput = () => {
      const gain = Number(slider.value)
      value.textContent = (gain > 0 ? '+' : '') + gain + ' dB'
      slider.setAttribute('aria-valuetext', value.textContent)
      slider.style.setProperty('--gain', gain / 24)
      value.classList.toggle('boost', gain !== 0)
      sound.setEQ(i, gain)
    }
    slider.oninput()
    label.append(value, slider, name)
    $('eq').append(label)
    return slider
  })
  $('flat').onclick = () =>
    sliders.forEach((slider) => {
      slider.value = 0
      slider.oninput()
    })

  const waves = [...$('synth').children]
  let waveform = waves[0].dataset.icon
  for (const button of waves) {
    button.onclick = () => {
      waveform = button.dataset.icon
      for (const wave of waves) wave.setAttribute('aria-pressed', wave === button)
    }
  }

  const notes = new Map()
  const keyMap = 'awsedftgyhujk'
  const pitches = ['C4', 'C♯4', 'D4', 'D♯4', 'E4', 'F4', 'F♯4', 'G4', 'G♯4', 'A4', 'A♯4', 'B4', 'C5']
  let whites = 0
  const buttons = pitches.map((pitch, step) => {
    const el = document.createElement('button')
    el.textContent = keyMap[step].toUpperCase()
    el.setAttribute('aria-label', pitch)
    el.setAttribute('aria-keyshortcuts', keyMap[step])
    el.title = pitch + ' (' + el.textContent + ')'
    if (pitch.includes('♯')) {
      el.className = 'sharp'
      el.style.left = whites * 12.5 + '%'
    } else whites++
    $('keys').append(el)
    let held = 0
    function down(source) {
      if (notes.has(source)) return
      const stop = sound.note(261.6256 * 2 ** (step / 12), waveform)
      held++
      notes.set(source, () => {
        if (--held === 0) el.classList.remove('pressed')
        stop()
        notes.delete(source)
      })
      el.classList.add('pressed')
    }
    el.onpointerdown = (e) => {
      if (e.button !== 0) return
      el.setPointerCapture(e.pointerId)
      down(e.pointerId)
    }
    el.onlostpointercapture = (e) => notes.get(e.pointerId)?.()
    el.onclick = (e) => {
      if (e.detail === 0) {
        down(el)
        setTimeout(() => notes.get(el)?.(), 170)
      }
    }
    return down
  })
  desk.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const i = keyMap.indexOf(e.key.toLowerCase())
    if (i >= 0 && !e.repeat) {
      e.preventDefault()
      buttons[i](e.code)
    }
  })
  addEventListener('keyup', (e) => notes.get(e.code)?.())
  const release = () => notes.forEach((stop) => stop())
  desk.addEventListener('close', release)
  addEventListener('blur', release)
  return spectrum($('spectrum'), sound)
}

// Sample the same post-EQ signal that drives the lighting, including synth notes.
function spectrum(canvas, sound) {
  const ctx = canvas.getContext('2d')
  const bars = new Float32Array(64)
  const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0)
  gradient.addColorStop(0, '#dc343d')
  gradient.addColorStop(0.6, '#ff645a')
  gradient.addColorStop(1, '#ffbb95')
  return function paint(dt) {
    const samples = sound.data
    const limit = samples ? Math.min(samples.length, (16000 * 2048) / sound.ctx.sampleRate) : 0
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    let start = 1
    for (let i = 0; i < bars.length; i++) {
      const end = Math.round(limit * ((i + 1) / bars.length) ** 2.2) + 1
      let peak = 0
      if (samples)
        for (let bin = start; bin < Math.max(start + 1, end); bin++) peak = Math.max(peak, samples[bin] || 0)
      start = end
      bars[i] = Math.max(peak / 255, bars[i] - dt * 1.45)
      const n = Math.round(10 * bars[i] ** 2)
      ctx.fillStyle = '#ffffff26'
      ctx.fillRect(i * 10, 74, 7, 5)
      ctx.fillStyle = gradient
      for (let j = 0; j < n; j++) ctx.fillRect(i * 10, 74 - 8 * j, 7, 5)
    }
  }
}
