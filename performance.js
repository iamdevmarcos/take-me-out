// Stage directions in seconds, independent of the frame rate. Every pose can
// be reconstructed at an arbitrary playback position, including during a seek.
const clamp = (x) => Math.max(0, Math.min(1, x))
export const smooth = (x) => {
  const f = clamp(x)
  return f * f * (3 - 2 * f)
}
export const gate = (t, start, end, fade = 0.25) => smooth((t - start) / fade) * smooth((end - t) / fade)
const windows = (t, list, fade) => list.reduce((v, [start, end]) => Math.max(v, gate(t, start, end, fade)), 0)

// Follow the lead vocal in the bundled recording even if the viewer shifts
// or hides the subtitles. Adjacent lines share a window for continuous singing.
const phrases = [
  [5.2, 7.45],
  [8.5, 14.55],
  [15.25, 21.2],
  [21.9, 27.8],
  [28.64, 32.8],
  [33.5, 36.4],
  [40.2, 45.46],
  [45.95, 48.85],
  [82.4, 88.28],
  [90.18, 97.6],
  [99.42, 101.25],
  [109.84, 115.84],
  [117.73, 125.8],
  [126.68, 128.9],
  [132.62, 140.95],
  [141.54, 151.72],
  [159.84, 165.94],
  [167.8, 175.8],
  [176.73, 185.56],
  [186.32, 188.15],
  [201.3, 209.62],
  [210.22, 220.32],
]
export const jumps = [
  // peak, height, performers (bit mask), outward leg extension
  [19.94, 0.23, 5, 0.1],
  [35.4, 0.29, 1, 0.23],
  [45.55, 0.24, 4, 0.15],
  [63.59, 0.52, 7, 0.52],
  [68.14, 0.29, 5, 0.18],
  [72.69, 0.32, 3, 0.31],
  [77.24, 0.25, 4, 0.14],
  [87.53, 0.32, 1, 0.21],
  [96.72, 0.28, 4, 0.18],
  [105.92, 0.4, 7, 0.33],
  [117.5, 0.26, 4, 0.14],
  [132.2, 0.43, 5, 0.46],
  [141.23, 0.26, 1, 0.12],
  [150.72, 0.32, 4, 0.22],
  [155.34, 0.42, 3, 0.38],
  [168.03, 0.35, 4, 0.2],
  [177.26, 0.34, 1, 0.25],
  [185.95, 0.28, 5, 0.25],
  [192.87, 0.39, 3, 0.37],
  [202.06, 0.48, 5, 0.4],
  [211.02, 0.32, 5, 0.22],
  [219.37, 0.25, 4, 0.28],
  [225.81, 0.47, 7, 0.46],
  [230.73, 0.38, 7, 0.28],
]
export function leap(t, i) {
  const delay = [-0.03, 0, 0.044][i]
  for (const [at, height, mask, spread] of jumps) {
    if (!(mask & (1 << i))) continue
    const x = t - at - delay
    if (Math.abs(x) > 0.7) continue
    const half = Math.sqrt((2 * height) / 9.81)
    const flight = Math.max(0, 1 - (x / half) ** 2)
    const compression = x < 0 ? gate(x, -half - 0.31, -half, 0.155) : gate(x, half, half + 0.32, 0.16)
    return { lift: flight * height, dip: compression * 0.19, spread: spread * flight, tuck: flight }
  }
  return { lift: 0, dip: 0, spread: 0, tuck: 0 }
}
export function crowdEnergy(t) {
  return windows(
    t,
    [
      [18.8, 23],
      [44.8, 49.5],
      [62.1, 82],
      [99, 109],
      [127, 143],
      [149, 160],
      [185, 198],
      [200, 221],
      [225, 233],
    ],
    1.25,
  )
}
export function direction(t, i) {
  const singer = i === 1
  const vocals = windows(t, phrases, 0.13)
  const singing = singer
    ? vocals
    : i === 0
      ? windows(
          t,
          [
            [39, 43.4],
            [99, 102],
            [126.8, 129],
            [177, 185.8],
            [136, 137.4],
            [144.9, 146.35],
            [201.2, 219.8],
          ],
          0.2,
        )
      : 0
  const atMic = singer
    ? 1 -
      windows(
        t,
        [
          [35.9, 39.2],
          [49, 82],
          [101.4, 109.5],
          [151.9, 159.4],
          [188.2, 201.28],
          [220.3, 233.7],
        ],
        1,
      )
    : singing
  const wave =
    i === 1
      ? windows(
          t,
          [
            [55.5, 61.9],
            [103.1, 104.9],
            [190.1, 192.2],
            [220.6, 225.1],
            [232, 239.7],
          ],
          0.55,
        )
      : i === 0
        ? windows(
            t,
            [
              [60, 62.8],
              [128.8, 131.9],
              [198, 201.1],
              [232, 236],
            ],
            0.52,
          )
        : 0
  const legKick =
    i === 1
      ? windows(
          t,
          [
            [65.4, 66.25],
            [75.1, 75.91],
            [106.9, 107.7],
            [152.1, 153.1],
            [189.1, 189.9],
            [227.2, 228.1],
          ],
          0.4,
        )
      : i === 0
        ? windows(
            t,
            [
              [73.3, 74.15],
              [133.6, 134.65],
              [186.8, 187.72],
              [212.2, 213],
            ],
            0.4,
          )
        : windows(
            t,
            [
              [69.4, 70.33],
              [156, 157],
              [203.1, 203.92],
            ],
            0.4,
          )
  const breakDown = windows(
    t,
    [
      [50.3, 55.4],
      [61.9, 63.11],
      [128.8, 131.82],
      [197.7, 201.5],
      [229, 230.3],
    ],
    0.55,
  )
  const flourish = windows(
    t,
    [
      [63.3, 81.6],
      [102, 108.8],
      [152.1, 159],
      [188.8, 195.2],
      [225.3, 232],
    ],
    0.4,
  )
  const loose = 1 - atMic
  const { walk, back } = travel(t, i, loose, breakDown, flourish)
  return { ...leap(t, i), walk, back, singing, atMic, wave, legKick, breakDown, flourish }
}
function travel(t, i, loose, breakDown, flourish) {
  const singer = i === 1
  const walk = singer
    ? gate(t, 51, 62, 2) * -1.32 +
      gate(t, 65.7, 79.6, 2.9) * 1.55 -
      gate(t, 101.8, 109.2, 2) * 1.5 +
      gate(t, 152, 159.1, 2.2) * 1.4 -
      gate(t, 188.3, 195.3, 2.1) * 1.58 +
      gate(t, 220, 230, 2) * 1.34
    : (i === 0 ? 1 : -1) *
      loose *
      (gate(t, 52, 82.4, 2.8) * 1.04 +
        gate(t, 105, 115, 2.4) * 0.91 +
        gate(t, 151, 164, 2.5) * 1.11 +
        gate(t, 182, 200, 2.4) * 1.08 +
        gate(t, 222, 233, 2.9) * 1.2)
  const back = singer ? -0.85 * loose - 0.32 * breakDown : 1.06 * flourish - 0.33 * breakDown

  return { walk, back }
}
// Sample a planted foot at the stance midpoint. Only interpolate while that
// foot is off the floor. The opposite foot is always in its support phase.
export function stride(t, i, side, motion) {
  const cycle = 0.84
  const f = (((t / cycle + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1
  const t0 = t + (0.25 - f) * cycle
  const at = (time) => travel(time, i, 1 - motion.atMic, motion.breakDown, motion.flourish)
  const from = at(t0),
    to = at(t0 + cycle)
  const swing = smooth((f - 0.5) * 2)
  const moving = Math.min(1, Math.hypot(to.walk - from.walk, to.back - from.back) * 3)
  return {
    offset: from.walk + (to.walk - from.walk) * swing - motion.walk,
    lift: Math.sin(swing * Math.PI) * moving,
  }
}
// Camera cuts leave room on both sides of a big movement.
const cuts = [
  [0, 1],
  [5.8, 4],
  [15.3, 2],
  [19.2, 1],
  [27.4, 4],
  [34.7, 2],
  [40, 4],
  [45, 1],
  [50.5, 3],
  [54.3, 2],
  [61.9, 1],
  [69.7, 2],
  [76.5, 3],
  [81.5, 4],
  [89, 1],
  [98.7, 4],
  [102, 2],
  [105, 1],
  [109.1, 4],
  [118, 2],
  [126.5, 1],
  [129, 3],
  [131.4, 1],
  [140, 4],
  [149, 2],
  [154.4, 1],
  [159, 4],
  [167, 3],
  [171, 1],
  [177, 4],
  [185, 5],
  [188, 2],
  [192, 1],
  [195, 4],
  [197.9, 3],
  [201.1, 1],
  [207.6, 4],
  [215, 2],
  [219.4, 5],
  [224, 1],
  [231.4, 3],
]
export function bandCamera(t) {
  return cuts.findLast(([start]) => t >= start)?.[1] ?? 1
}
