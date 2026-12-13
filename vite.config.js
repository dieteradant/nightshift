import { existsSync, readFileSync } from 'node:fs'
import { files, photoFile } from './src/samples.js'

// Only use local aerial imagery when the entire pack is ready.
const local = files.every((name) =>
  existsSync('public/aerial/' + photoFile(name)),
)
export default {
  plugins: [
    {
      name: 'nightshift-font-licenses',
      generateBundle() {
        const source = ['barlow', 'barlow-condensed']
          .map((font) =>
            readFileSync(
              'node_modules/@fontsource/' + font + '/LICENSE',
              'utf8',
            ),
          )
          .join('\n')
        this.emitFile({ type: 'asset', fileName: 'FONT-LICENSES.txt', source })
      },
    },
  ],
  define: { __TEXTURE_PACK__: JSON.stringify(local ? 'aerial' : 'art') },
}
