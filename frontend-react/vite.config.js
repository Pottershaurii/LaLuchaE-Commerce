import react from '@vitejs/plugin-react'
import { copyFile, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { defineConfig } from 'vite'

// Mejora 2 del APF3: la tienda se sirve comprimida.
// Al terminar el build se crea una copia .gz y otra .br de cada archivo de texto
// (JS, CSS, HTML, SVG, JSON) y se copia server.mjs dentro de dist/, para que la
// carpeta dist/ se despliegue sola y arranque con "node server.mjs".
const COMPRIMIBLES = /\.(js|mjs|css|html|svg|json|txt)$/
const MINIMO_BYTES = 1024

async function archivos(carpeta) {
  const lista = []
  for (const nombre of await readdir(carpeta)) {
    const ruta = join(carpeta, nombre)
    if ((await stat(ruta)).isDirectory()) lista.push(...(await archivos(ruta)))
    else lista.push(ruta)
  }
  return lista
}

function precomprimir() {
  let salida = 'dist'
  return {
    name: 'lalucha-precomprimir',
    apply: 'build',
    configResolved(config) {
      salida = config.build.outDir
    },
    async closeBundle() {
      let original = 0
      let gzip = 0
      for (const ruta of await archivos(salida)) {
        if (!COMPRIMIBLES.test(ruta)) continue
        const contenido = await readFile(ruta)
        if (contenido.length < MINIMO_BYTES) continue
        const gz = gzipSync(contenido, { level: 9 })
        const br = brotliCompressSync(contenido, {
          params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
        })
        await writeFile(`${ruta}.gz`, gz)
        await writeFile(`${ruta}.br`, br)
        original += contenido.length
        gzip += gz.length
      }
      await copyFile('server.mjs', join(salida, 'server.mjs'))
      const kb = (n) => `${(n / 1024).toFixed(1)} kB`
      console.log(`[precomprimir] ${kb(original)} de texto -> ${kb(gzip)} con gzip (+ versiones .br)`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), precomprimir()],
})
