import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const result = await build({
  configFile: false,
  publicDir: false,
  build: { write: false, lib: { entry: 'main.js', name: 'Concert', formats: ['iife'] }, minify: true },
})
const code = result[0].output.find((chunk) => chunk.type === 'chunk').code
const [template, css, license, recording, audience] = await Promise.all([
  readFile('index.html', 'utf8'),
  readFile('public/style.css', 'utf8'),
  readFile('node_modules/three/LICENSE', 'utf8'),
  readFile('local/musica.mp3', 'base64'),
  readFile('local/audience.mp3', 'base64'),
])
const html = template
  .replace(/<link rel="stylesheet" href="\/style\.css"\s*\/?>/, () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="/main.js"></script>',
    () =>
      '<script id="musica" type="application/octet-stream">' +
      recording +
      '</script>' +
      '<script id="audience" type="application/octet-stream">' +
      audience +
      '</script>' +
      '<script>\n/*\n' +
      license +
      '*/\n' +
      code.replace(/<\/script/gi, '<\\/script') +
      '\n</script>',
  )
if (html.includes('/main.js') || html.includes('/style.css')) throw Error('Could not inline the player.')
await mkdir('dist', { recursive: true })
await writeFile('dist/Take-Me-Out.html', html)
