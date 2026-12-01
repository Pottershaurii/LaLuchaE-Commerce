// Servidor de produccion de la tienda (Mejora 2 del APF3), sin dependencias externas.
//
//   node server.mjs            (Azure App Service: comando de inicio "node server.mjs")
//
// - Sirve los archivos del build de Vite. Si el navegador acepta brotli o gzip, entrega la
//   copia .br o .gz que genero el build (Content-Encoding), sin comprimir en cada peticion.
// - Archivos con hash en /assets: cache de un ano (immutable). index.html: siempre se revalida.
// - Rutas de la SPA (/admin, etc.): devuelve index.html.
// - Cabeceras de seguridad basicas y sin X-Powered-By.
// Carpeta servida: STATIC_DIR, o ./dist si existe, o la carpeta de este archivo (dist/ desplegado).
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(
  process.env.STATIC_DIR ?? (existsSync(join(AQUI, 'dist', 'index.html')) ? join(AQUI, 'dist') : AQUI),
)
const PUERTO = Number(process.env.PORT ?? 8080)

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

const SEGURIDAD = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

function archivo(ruta) {
  try {
    const info = statSync(ruta)
    return info.isFile() ? info : null
  } catch {
    return null
  }
}

/** Ruta pedida dentro de RAIZ, o null si intenta salir de la carpeta. */
function rutaSegura(url) {
  let camino
  try {
    camino = decodeURIComponent(new URL(url, 'http://local').pathname)
  } catch {
    return null
  }
  const completa = normalize(join(RAIZ, camino))
  return completa === RAIZ || completa.startsWith(RAIZ + sep) ? completa : null
}

function codificacion(aceptadas, ruta) {
  const acepta = (tipo) => new RegExp(`\\b${tipo}\\b`).test(aceptadas ?? '')
  if (acepta('br') && archivo(`${ruta}.br`)) return ['br', `${ruta}.br`]
  if (acepta('gzip') && archivo(`${ruta}.gz`)) return ['gzip', `${ruta}.gz`]
  return [null, ruta]
}

function responder(req, res, ruta, estado = 200) {
  const tipo = TIPOS[extname(ruta).toLowerCase()] ?? 'application/octet-stream'
  const [encoding, servido] = codificacion(req.headers['accept-encoding'], ruta)
  const info = archivo(servido)
  const enAssets = ruta.startsWith(join(RAIZ, 'assets') + sep)
  const cabeceras = {
    ...SEGURIDAD,
    'Content-Type': tipo,
    'Content-Length': info.size,
    'Cache-Control': enAssets
      ? 'public, max-age=31536000, immutable'
      : tipo.startsWith('text/html')
        ? 'no-cache'
        : 'public, max-age=3600',
    Vary: 'Accept-Encoding',
  }
  if (encoding) cabeceras['Content-Encoding'] = encoding
  res.writeHead(estado, cabeceras)
  if (req.method === 'HEAD') return res.end()
  createReadStream(servido).pipe(res)
}

const servidor = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...SEGURIDAD, Allow: 'GET, HEAD' })
    return res.end()
  }
  const ruta = rutaSegura(req.url)
  const propio = ruta && /\.(mjs|gz|br)$/.test(ruta) && !ruta.startsWith(join(RAIZ, 'assets') + sep)
  if (!ruta || propio) {
    res.writeHead(404, { ...SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('No encontrado')
  }
  if (archivo(ruta)) return responder(req, res, ruta)
  if (archivo(join(ruta, 'index.html'))) return responder(req, res, join(ruta, 'index.html'))
  // Rutas de React Router: sin extension -> la SPA decide; con extension -> 404 real
  if (!extname(ruta)) return responder(req, res, join(RAIZ, 'index.html'))
  res.writeHead(404, { ...SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('No encontrado')
})

servidor.listen(PUERTO, () => {
  console.log(`La Lucha (tienda) sirviendo ${RAIZ} en el puerto ${PUERTO}`)
})
