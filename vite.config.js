import { defineConfig } from 'vite'

import { readFile } from 'node:fs/promises'
export default defineConfig({
  plugins: [
    {
      name: 'private-recording',
      apply: 'build',
      async generateBundle() {
        for (const fileName of ['local/musica.mp3', 'local/audience.mp3']) {
          this.emitFile({ type: 'asset', fileName, source: await readFile(fileName) })
        }
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js/ },
            { name: 'three-renderer', test: /three[\\/]build[\\/]three\.module\.js/ },
          ],
        },
      },
    },
  },
})
