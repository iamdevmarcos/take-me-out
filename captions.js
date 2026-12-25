// Read LRC, SRT or VTT as timed text in seconds.
const sec = (s) =>
  s
    .replace(',', '.')
    .split(':')
    .reduce((a, v) => a * 60 + Number(v), 0)
export function parse(raw) {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'),
    out = []
  if (text.includes('-->')) {
    for (const block of text.split(/\n\s*\n/)) {
      const lines = block.split('\n'),
        i = lines.findIndex((l) => l.includes('-->'))
      if (i < 0) continue
      const m = lines[i].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/)
      if (m)
        out.push({
          start: sec(m[1]),
          end: sec(m[2]),
          text: lines
            .slice(i + 1)
            .join('\n')
            .replace(/<[^>]+>/g, '')
            .trim(),
        })
    }
  } else {
    const shift = Number(text.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1] || 0) / 1000
    for (const line of text.split('\n')) {
      const tags = [...line.matchAll(/\[(\d+:\d+(?:[.:]\d+)?)\]/g)]
      const words = line.replace(/\[[^\]]*\]|<\d+:[\d.]+>/g, '').trim()
      for (const [, t] of tags)
        out.push({
          start: Math.max(0, sec(t.replace(/^(\d+:\d+):/, '$1.')) - shift),
          end: Infinity,
          text: words,
        })
    }
    out.sort((a, b) => a.start - b.start)
    out.forEach((c, i) => (c.end = Math.min(c.start + 8, out[i + 1]?.start ?? Infinity)))
  }
  const good = out
    .filter((c) => c.text && isFinite(c.start) && c.end > c.start)
    .sort((a, b) => a.start - b.start)
  if (!good.length) throw Error('No timed captions found. Choose an LRC, SRT or VTT file.')
  return good
}
export const at = (list, t) => list.findLast((c) => c.start <= t && t < c.end)?.text ?? ''
