import { existsSync, readFileSync } from 'node:fs'
import { files, openingFiles, photoFile } from './src/samples.js'

// Only use local aerial imagery when the entire pack is ready.
const local = files.every((name) =>
  existsSync('public/aerial/' + photoFile(name)),
)
const pack = local ? 'aerial' : 'art'
export default {
  plugins: [
    {
      // Fetch the opening textures alongside the scripts, not after them.
      name: 'nightshift-preload',
      transformIndexHtml: () =>
        openingFiles.map((name) => ({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            href: './' + pack + '/' + photoFile(name),
          },
          injectTo: 'head',
        })),
    },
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
  define: { __TEXTURE_PACK__: JSON.stringify(pack) },
}
