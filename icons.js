// Shared 24 by 24 control icons.
const paths = {
  pyramid: 'M12 3 2 20h20zm0 7-4 7h8z',
  band: 'M14 4l-3 8-4-1q-3-1-4 3t4 6q5 2 6-2l1-3 5-10zm1 0 1-2 4 1-1 3m-9 9-2-1m11-3 2 2m-4 2h4',
  sliders: 'M5 3v9m0 4v5m7-18v3m0 4v11m7-18v12m0 4v2M2 14h6m1-6h6m1 9h6',
  list: 'M3 5h18M3 12h9m-9 7h7M16 10l6 4-6 4z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  crowd:
    'M8.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0M6 20v-2q0-5 6-5t6 5v2M5 6q-4 1 0 5m14-5q4 1 0 5M2 19v-2q0-3 3-3m17 5v-2q0-3-3-3',
  reset: 'M4 4v6h6M4 10a8.4 8.4 0 1 1 1.3 7',
  triangle: 'M2 12l5-8 10 16 5-8',
  sine: 'M2 12C4 1 10 1 12 12S20 23 22 12',
  sawtooth: 'M2 18 11 5v14L21 5v13',
  camera:
    'M3 8V5q0-1 1-1h4m8 0h4q1 0 1 1v3m0 8v3q0 1-1 1h-4m-8 0H4q-1 0-1-1v-3m13-4a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  down: 'M6 9l6 6 6-6',
  settings:
    'M10 2h4l.6 2.4 2.4 1.4 2.4-.6 2 3.5-1.8 1.8v3l1.8 1.8-2 3.5-2.4-.6-2.4 1.4L14 22h-4l-.6-2.4L7 18.2l-2.4.6-2-3.5 1.8-1.8v-3L2.6 8.7l2-3.5 2.4.6 2.4-1.4zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  previous: 'M5 5h1v14H5zm13 1L9 12l9 6z',
  next: 'M18 5h1v14h-1zM6 6l9 6-9 6z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  repeat: 'M3 11V9q0-3 3-3h14m-3-3 3 3-3 3m4 4v2q0 3-3 3H4m3-3-3 3 3 3',
  volume: 'M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q6 7 0 14',
  muted: 'M3 9h4l5-4v14l-5-4H3zm13 1 5 5m-5 0 5-5',
  fullscreen: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  exit: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  plus: 'M5 12h14m-7-7v14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M6 18 18 6',
  captions: 'M2 5h20v14H2zm8 5H6v4h4m8-4h-4v4h4',
  tab: 'M3 5h18v13H3zm0 4h18m-12 12h6',
}
export function icon(node, name) {
  node.querySelector(':scope > svg')?.remove()
  const fill = ['play', 'pause', 'previous', 'next'].includes(name) ? 'currentColor' : 'none'
  node.insertAdjacentHTML(
    'afterbegin',
    `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`,
  )
}
document.querySelectorAll('[data-icon]').forEach((el) => icon(el, el.dataset.icon))
