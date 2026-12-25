import { asset } from './venue.js'
import { Sound } from './audio.js'
import { parse, at } from './captions.js'
import englishSrt from './local/Take-Me-Out.en.srt?raw'
import { saveCaptions, savedCaptions, clearCaptions } from './store.js'
import { makeStage } from './stage.js'
import { icon } from './icons.js'
import { makeChannels } from './channels.js'
import { connectDesk } from './mixer.js'
import { connectTimeline, clock, shiftLabel } from './media.js'

const $ = (id) => document.getElementById(id)
const sound = new Sound(),
  audio = sound.el,
  canvas = $('stage')
const timeline = connectTimeline(audio)
const channels = makeChannels(sound)
const updateDesk = connectDesk(sound, $('desk'))
let stage
try {
  stage = makeStage(canvas)
} catch (error) {
  console.error(error)
  $('loading').textContent = 'This stage requires WebGL 2. Check hardware acceleration in your browser.'
}
const pref = (key, fallback) => {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {}
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const angles = ['Director', 'Floor', 'Front row', 'Balcony', 'On stage', 'Arena']
const params = new URLSearchParams(location.hash.slice(1))
let camera = params.has('cam') ? Number(params.get('cam')) : reduced ? 1 : 0
let mode = params.get('stage') === 'pyramid' ? 'pyramid' : 'band'
let idle, messageTimer, lock
function notify(message) {
  clearTimeout(messageTimer)
  $('message').textContent = message
  $('message').hidden = false
  messageTimer = setTimeout(() => ($('message').hidden = true), 4200)
}
function wake() {
  clearTimeout(idle)
  document.body.classList.remove('idle')
  if (!audio.paused)
    idle = setTimeout(() => {
      if (
        document.querySelector('dialog[open]') ||
        !$('angles').hidden ||
        (tabFocus && document.querySelector('.controls :focus-visible'))
      )
        return
      document.body.classList.add('idle')
    }, 3400)
}
async function stayAwake() {
  if (document.hidden || audio.paused) {
    lock?.release()
    lock = null
    return
  }
  if (!lock || lock.released)
    try {
      lock = await navigator.wakeLock?.request('screen')
    } catch {}
}
document.addEventListener('visibilitychange', stayAwake)
for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(event, wake)
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close()
  dialog.onclose = wake
  dialog.addEventListener('click', (e) => {
    const rect = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    )
      dialog.close()
  })
}
$('settings').onclick = () => $('options').showModal()
$('mixer').onclick = () => $('desk').showModal()
let lastAmbience = 32
$('roomLevel').value = pref('ambience', '32')
$('roomLevel').oninput = () => {
  const v = Number($('roomLevel').value)
  if (v) lastAmbience = v
  $('roomReadout').textContent = v + '%'
  $('roomLevel').style.setProperty('--fill', v + '%')
  $('roomLevel').setAttribute('aria-valuetext', v + '%')
  $('roomMute').setAttribute('aria-label', (v ? 'Mute' : 'Unmute') + ' live ambience')
  $('roomMute').classList.toggle('off', !v)
  icon($('roomMute'), v ? 'crowd' : 'muted')
  sound.ambience = v / 100
  remember('ambience', v)
}
$('roomMute').onclick = () => {
  $('roomLevel').value = +$('roomLevel').value ? 0 : lastAmbience
  $('roomLevel').oninput()
}
$('roomLevel').oninput()
function switchStage(value) {
  mode = value === 'band' ? 'band' : 'pyramid'
  for (const key of ['pyramid', 'band']) $(key).setAttribute('aria-pressed', key === mode)

  stage?.recenter()
}
for (const key of ['pyramid', 'band']) $(key).onclick = () => switchStage(key)
switchStage(mode)
function menu(open) {
  $('angles').hidden = !open
  $('angle').setAttribute('aria-expanded', open)
  wake()
}
function changeCamera(value) {
  camera = angles[value] ? value : 1

  $('cameraName').textContent = angles[camera]
  $('angle').title = 'Camera · ' + angles[camera]
  Array.from($('angles').children).forEach((button, i) => button.setAttribute('aria-pressed', camera === i))
  stage?.recenter()
  menu(false)
}
angles.forEach((label, i) => {
  const button = document.createElement('button')
  button.innerHTML = label + '<kbd>' + i + '</kbd>'
  button.onclick = () => changeCamera(i)
  $('angles').append(button)
})
$('angle').onclick = () => menu($('angles').hidden)
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.camera')) menu(false)
})

changeCamera(camera)

const english = parse(englishSrt)
const download = URL.createObjectURL(new Blob([englishSrt], { type: 'application/x-subrip;charset=utf-8' }))
$('downloadCap').href = download
let captions = english
let shift = Number(pref('englishShift', 0)) || 0
let capOn = pref('captionsOn', 'true') === 'true'
function labels() {
  const name = captions === english ? 'English captions' : 'Custom captions'
  $('captionSource').textContent = name
  $('cc').setAttribute('aria-label', name)
  $('cc').setAttribute('aria-pressed', capOn)
  $('cc').title = (capOn ? 'Hide' : 'Show') + ' captions (C)'
  $('cap').checked = capOn
  $('restoreCap').hidden = captions === english
  $('sync').hidden = !capOn
  $('shift').textContent = shiftLabel(shift)
}
function showCaptions(on) {
  capOn = on
  remember('captionsOn', capOn)
  labels()
}
function moveCaption(delta) {
  shift = Math.round((shift + delta) * 10) / 10
  remember(captions === english ? 'englishShift' : 'capShift', shift)
  labels()
}
function captionMessage(message) {
  $('captionNote').textContent = message
  if (!$('options').open) notify(message)
}
let captionVersion = 0
async function readCaptions(file) {
  if (!file || !sound.file) return
  const version = ++captionVersion
  try {
    const text = await file.text()
    if (captionVersion !== version) return
    captions = parse(text)
    shift = 0
    remember('capShift', shift)
    showCaptions(true)
    captionMessage('Loaded ' + file.name + '. The download contains the original English captions.')
    await saveCaptions(sound.file, text).catch(() =>
      captionMessage('Custom captions are active for this session only.'),
    )
  } catch (error) {
    captionMessage(error.message)
  }
}
$('cc').onclick = () => showCaptions(!capOn)
$('cap').onchange = () => showCaptions($('cap').checked)
$('restoreCap').onclick = async () => {
  captionVersion++
  captions = english
  shift = Number(pref('englishShift', 0)) || 0
  showCaptions(true)
  $('captionNote').textContent = 'English captions restored.'
  await clearCaptions(sound.file).catch(() =>
    captionMessage('Could not clear saved captions on this device.'),
  )
}
$('replaceCap').onclick = () => $('capFile').click()
$('capFile').onchange = (e) => {
  readCaptions(e.target.files[0])
  e.target.value = ''
}
$('early').onclick = () => moveCaption(-0.1)
$('late').onclick = () => moveCaption(0.1)
labels()

function updatePlay() {
  const paused = audio.paused,
    action = paused ? 'Play' : 'Pause'
  $('play').setAttribute('aria-label', action)
  $('play').title = action + ' (Space)'
  icon($('play'), paused ? 'play' : 'pause')
  $('deskPlay').setAttribute('aria-label', action)
  icon($('deskPlay'), paused ? 'play' : 'pause')
  wake()
  stayAwake()
}
async function play() {
  try {
    const playing = sound.play()
    channels.apply()
    await playing
  } catch (err) {
    if (err.name !== 'AbortError') notify('Playback failed. Check the local recording.')
  }
}
async function boot() {
  const file = new File([await asset('musica')], 'Take Me Out.mp3', { type: 'audio/mpeg' })
  sound.prepare(file)
  channels.reset()
  timeline.analyze(file).then((envelope) => (sound.envelope = envelope))
  const text = await savedCaptions(file).catch(() => null)
  if (text && !captionVersion) {
    try {
      captions = parse(text)
      shift = Number(pref('capShift', 0)) || 0
      $('captionNote').textContent =
        'Using a saved file. The download contains the original English captions.'
      labels()
    } catch {
      captionMessage('Saved captions could not be read. Using English captions.')
    }
  }
}
audio.onplay = audio.onpause = updatePlay
audio.onloadedmetadata = () => {
  $('play').disabled = $('deskPlay').disabled = false
  if (params.has('t') && Number.isFinite(+params.get('t'))) timeline.go(+params.get('t'))
}
audio.onerror = () => notify('Could not decode the local recording.')
$('deskPlay').onclick = $('play').onclick = () => (audio.paused ? play() : audio.pause())
$('copyCue').onclick = async () => {
  const t = Number($('minutes').value) * 60 + Number($('seconds').value)
  if (!$('jump').querySelector('form').reportValidity()) return
  const params = new URLSearchParams({
    stage: mode,
    cam: camera,
    t: Math.min(audio.duration || 240, t).toFixed(2),
  })
  const url = new URL(location.href)
  url.hash = params.toString()
  try {
    await navigator.clipboard.writeText(url.href)
    $('shareNote').textContent = 'Local link copied.'
  } catch {
    $('shareNote').textContent = url.href
  }
}
$('level').oninput = (e) => {
  const value = +e.target.value
  sound.setVolume(value, value === 0)
  updateVolume()
}
function updateVolume() {
  icon($('mute'), sound.muted ? 'muted' : 'volume')
  $('mute').setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute')
  $('mute').title = (sound.muted ? 'Unmute' : 'Mute') + ' (M)'
  $('level').value = sound.muted ? 0 : sound.volume
}
$('mute').onclick = () => {
  sound.setVolume(sound.volume || 0.8, !sound.muted)
  updateVolume()
}
$('loop').onclick = () => {
  audio.loop = !audio.loop
  $('loop').setAttribute('aria-pressed', audio.loop)
}
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = async () => {
  try {
    document.fullscreenElement
      ? await document.exitFullscreen()
      : await document.documentElement.requestFullscreen()
  } catch {
    notify('Full screen is unavailable in this browser.')
  }
}
document.onfullscreenchange = () => {
  icon($('full'), document.fullscreenElement ? 'exit' : 'fullscreen')
  $('full').setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'Full screen')
}
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => {
  e.preventDefault()
  const files = [...e.dataTransfer.files]
  readCaptions(files.find((f) => /\.(lrc|srt|vtt)$/i.test(f.name)))
})
const touches = new Map()
let gap = 0,
  lastTap = 0
const spread = () => {
  const [a, b] = [...touches.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  gap = touches.size === 2 ? spread() : 0
  if (e.pointerType === 'touch' && touches.size === 1) {
    if (e.timeStamp - lastTap < 300) stage?.recenter()
    lastTap = e.timeStamp
  }
}
canvas.onpointermove = (e) => {
  const prev = touches.get(e.pointerId)
  if (!prev) return
  const dx = e.clientX - prev.x,
    dy = e.clientY - prev.y
  prev.x = e.clientX
  prev.y = e.clientY
  if (touches.size === 1) stage?.look(dx, dy)
  else if (touches.size === 2) {
    const n = spread()
    if (gap && n) stage?.zoom(gap / n)
    gap = n
  }
}
canvas.onlostpointercapture = (e) => {
  touches.delete(e.pointerId)
  gap = 0
}
canvas.onwheel = (e) => {
  e.preventDefault()
  stage?.zoom(Math.exp(e.deltaY * 0.001))
}
canvas.ondblclick = () => stage?.recenter()
let tabFocus = false
addEventListener('pointerdown', () => (tabFocus = false))
addEventListener('keydown', (e) => {
  if (e.key === 'Tab') tabFocus = true
  if (e.code === 'Space' && $('desk').open && !e.target.matches('input,select') && !tabFocus) {
    e.preventDefault()
    if (!e.repeat) $('play').click()
    return
  }
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.key === 'Escape') {
    menu(false)
    return
  }
  if (e.target.matches('input,select')) return
  if (e.code === 'Space' && tabFocus && e.target.closest('button')) return
  const key = e.key.toLowerCase()
  if (/^[0-5]$/.test(key)) {
    changeCamera(+key)
    return
  }
  if (['arrowleft', 'arrowright'].includes(key)) {
    e.preventDefault()
    timeline.go(audio.currentTime + (key === 'arrowleft' ? -5 : 5))
    return
  }
  const button = {
    d: 'mixer',
    c: 'cc',
    m: 'mute',
    r: 'loop',
    f: 'full',
    ' ': 'play',
    p: mode === 'band' ? 'pyramid' : 'band',
  }[key]
  if (button && !$(button).hidden && !e.repeat) {
    e.preventDefault()
    $(button).click()
  }
})
let last = performance.now(),
  first = true
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  sound.update(now / 1000, dt)
  stage?.draw(dt, sound, { mode, camera, soft: reduced })
  if (stage && first) {
    $('loading').hidden = true
    first = false
  }
  const line = capOn ? at(captions, audio.currentTime - shift) : ''
  if ($('caption').textContent !== line) {
    $('caption').textContent = line
    $('caption').hidden = !line
  }
  timeline.render()
  channels.sync()
  if ($('desk').open) {
    updateDesk(dt)
    if ($('deskTime').textContent !== clock(audio.currentTime))
      $('deskTime').textContent = clock(audio.currentTime)
  }
  requestAnimationFrame(frame)
}
boot().catch((error) => {
  console.error(error)
  $('message').textContent = 'Take Me Out is missing. Restore local/musica.mp3 and reload.'
  $('message').hidden = false
})
requestAnimationFrame(frame)
if (import.meta.env.DEV) {
  window.__sound = sound
  window.__stage = stage
}
