import test from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../audio.js'
import { SCENES, LENGTH } from '../guide.js'
import { at, parse } from '../captions.js'
import { direction, bandCamera, jumps, leap, stride } from '../performance.js'
import { readFileSync } from 'node:fs'

test('The page starts on Band with a single track and built-in captions', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(page, /<html lang="en"/)
  assert.match(page, /id="band"[^>]+aria-pressed="true"/)
  assert.match(page, /id="name">Take Me Out/)
  assert.match(page, /id="cc"[^>]*aria-pressed="true"/)
  assert.match(page, /download="Take-Me-Out.en.srt"/)
  assert.doesNotMatch(page, /compare|<video|reduce flashes|id="soft"/i)
  assert.doesNotMatch(page, /Show Diagonal|demo|setlist|stabilize|id="still"|mark.svg/i)
})
test('Seeking backwards restores the scene and timing', () => {
  const sound = Object.create(Sound.prototype)
  sound.el = { duration: LENGTH, paused: true }
  sound.reset()
  for (const i of [0, 7, 22, 2, 15, 0]) {
    const [t, art, cam, energy, dark] = SCENES[i]
    sound.clock = t
    sound.guidedScene()
    assert.deepEqual(sound.scene, { art, cam, energy, dark })
    assert.equal(sound.cue, i)
    assert.ok(Number.isFinite(sound.phase))
  }
})
test('The director covers the full track, and poses stay finite after scrubbing', () => {
  for (let i = 0; i <= LENGTH * 12; i++) {
    const t = i / 12
    assert.ok(bandCamera(t) >= 1 && bandCamera(t) <= 5)
    for (let n = 0; n < 3; n++) {
      const pose = direction(t, n)
      assert.ok(Object.values(pose).every(Number.isFinite))
      for (const side of [-1, 1]) assert.ok(Object.values(stride(t, n, side, pose)).every(Number.isFinite))
    }
  }
})
test('Every leap returns to ground. The ensemble jump uses a wide shot.', () => {
  for (const [t, h, m] of jumps) {
    for (let i = 0; i < 3; i++) {
      assert.equal(leap(t + 0.67, i).lift, 0)
      if (m & (1 << i)) assert.ok(leap(t, i).lift > 0.8 * h)
    }
  }
  assert.equal(bandCamera(63.59), 1)
  assert.ok(direction(58.1, 1).wave > 0.9)
  assert.ok(direction(73.74, 0).legKick > 0.9)
})
test('LRC timing offsets, repeated phrases and empty lines', () => {
  const lyrics = parse('[offset:200]\n[00:01.20][00:05.20]Again\n[00:03.20]\n')
  assert.equal(at(lyrics, 0.99), '')
  assert.equal(at(lyrics, 1), 'Again')
  assert.equal(at(lyrics, 3), '')
  assert.equal(at(lyrics, 5), 'Again')
})
test('SRT and WebVTT preserve cue intervals and remove formatting', () => {
  const srt = parse('1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>Test</i>')
  const vtt = parse('WEBVTT\n\n00:01.000 --> 00:02.500 align:start\nTest')
  assert.deepEqual(srt, vtt)
  assert.equal(at(vtt, 2.49), 'Test')
  assert.equal(at(vtt, 2.5), '')
  assert.throws(() => parse('No timestamps'))
})

test('The bundled English subtitles cover the vocals and leave instrumental breaks clear', () => {
  const raw = readFileSync(new URL('../local/Take-Me-Out.en.srt', import.meta.url), 'utf8')
  const cues = parse(raw)
  assert.equal(cues.length, 54)
  let end = 0
  for (const cue of cues) {
    assert.ok(end <= cue.start && cue.end <= LENGTH)
    assert.ok(at(cues, cue.start))
    const t = (cue.end + cue.start) / 2
    if (t < 230) assert.ok(direction(t, 1).singing > 0, 'Lead vocal at ' + t)
    end = cue.end
  }
  for (const time of [0, 3, 38, 51, 63.59, 81, 89, 107, 130, 157, 195, 225, 239]) {
    assert.equal(at(cues, time), '')
    assert.equal(direction(time, 1).singing, 0)
  }
})
