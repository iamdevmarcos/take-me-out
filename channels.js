import { icon } from './icons.js'

// Stream the stems and follow the master clock without buffering entire tracks.
export function makeChannels(sound) {
  const $ = (id) => document.getElementById(id),
    master = sound.el,
    parts = []
  const list = $('partsList'),
    error = $('partError')
  let backing = 1
  function update() {
    $('levels').classList.toggle('withStems', parts.length > 0)
    $('mixTitle').textContent = parts.length ? 'Channels (' + (parts.length + 2) + ')' : 'Channels'
    $('addPart').title = parts.length + ' of 8 local stems added'
    $('addPart').disabled = parts.length === 8
  }
  function row(title, initial, apply, remove) {
    const line = document.createElement('div'),
      name = document.createElement('span')
    const slider = document.createElement('input'),
      mute = document.createElement('button'),
      percent = document.createElement('output')
    line.className = 'channel'
    name.textContent = title
    name.title = title
    Object.assign(slider, { type: 'range', min: '0', max: '1', step: '.01', value: initial })
    slider.setAttribute('aria-label', 'Volume for ' + title)
    let muted = false
    function value() {
      icon(mute, muted ? 'muted' : 'volume')
      mute.classList.toggle('off', muted)
      mute.setAttribute('aria-label', (muted ? 'Unmute ' : 'Mute ') + title)
      percent.textContent = Math.round(slider.value * 100) + '%'
      slider.style.setProperty('--fill', percent.textContent)
      slider.setAttribute('aria-valuetext', percent.textContent)
      line.classList.toggle('muted', muted)
      apply(muted ? 0 : +slider.value)
    }
    mute.onclick = () => {
      muted = !muted
      value()
    }
    slider.oninput = () => {
      muted = false
      value()
    }
    line.append(mute, name, slider, percent)
    if (remove) {
      const btn = document.createElement('button')
      icon(btn, 'close')
      btn.setAttribute('aria-label', 'Remove ' + title)
      btn.className = 'removePart'
      btn.onclick = remove
      line.append(btn)
    }
    list.append(line)
    value()
    return line
  }
  function remove(part) {
    const i = parts.indexOf(part)
    if (i === -1) return
    parts.splice(i, 1)
    const { el, source, gain, url, node } = part
    el.onerror = null
    el.pause()
    el.removeAttribute('src')
    el.load()
    source.disconnect()
    gain.disconnect()
    URL.revokeObjectURL(url)
    node.remove()
    update()
  }
  function reset() {
    for (const part of [...parts]) remove(part)
    list.replaceChildren()
    error.hidden = true
    row('Take Me Out', 1, (v) => {
      backing = v
      sound.backing?.gain.setTargetAtTime(v, sound.ctx.currentTime, 0.015)
    })
    update()
  }
  function sync(force = false) {
    const t = master.currentTime
    for (const part of parts) {
      const { el } = part
      if (!Number.isFinite(el.duration)) continue
      if (t >= el.duration || master.paused || master.seeking) {
        if (!el.paused) el.pause()
        if (force) el.currentTime = Math.min(t, el.duration)
        continue
      }
      if (force || (!el.seeking && Math.abs(t - el.currentTime) > 0.075)) el.currentTime = t
      if (el.paused && !part.starting) {
        part.starting = true
        el.play()
          .catch((err) => {
            if (err.name !== 'AbortError' && parts.includes(part)) part.fail()
          })
          .finally(() => (part.starting = false))
      }
    }
  }
  for (const name of ['play', 'pause', 'seeking', 'seeked']) master.addEventListener(name, () => sync(true))
  $('addPart').onclick = () => $('parts').click()
  $('parts').onchange = (e) => {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (!files.length) return
    sound.init()
    sound.backing.gain.value = backing
    error.hidden = files.length <= 8 - parts.length
    error.textContent = 'The mixer supports up to eight additional stems.'
    for (const file of files.slice(0, 8 - parts.length)) {
      const el = new Audio(),
        url = URL.createObjectURL(file)
      const source = sound.ctx.createMediaElementSource(el),
        gain = sound.ctx.createGain()
      source.connect(gain).connect(sound.input)
      const part = { el, url, source, gain }
      parts.push(part)
      part.node = row(
        file.name,
        0.5,
        (v) => gain.gain.setTargetAtTime(v, sound.ctx.currentTime, 0.012),
        () => remove(part),
      )
      part.fail = () => {
        error.hidden = false
        error.textContent = 'Could not play ' + file.name + '.'
        remove(part)
      }
      el.onerror = part.fail
      el.onloadedmetadata = () => sync(true)
      el.src = url
      el.preload = 'auto'
    }
    update()
    $('levels').scrollTop = $('levels').scrollHeight
  }
  return {
    sync,
    reset,
    apply() {
      if (sound.backing) sound.backing.gain.value = backing
    },
  }
}
