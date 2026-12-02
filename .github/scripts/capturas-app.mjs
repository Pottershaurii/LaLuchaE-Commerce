// Evidencias del informe final (mejoras 2 y 3 del APF3), tomadas con Playwright sobre la
// aplicacion completa levantada en CI: BD PostgreSQL + API Spring Boot + tienda servida
// con server.mjs. Cada captura lleva una franja con fecha, hora de Lima, commit y usuario.
//
// Variables: WEB_URL, API_URL, PROD_URL (opcional, para medir el "antes"), CLAVE_DEMO,
// SALIDA (carpeta), GITHUB_SHA.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const WEB = process.env.WEB_URL ?? 'http://localhost:5173'
const API = process.env.API_URL ?? 'http://localhost:8080/api'
const PROD = process.env.PROD_URL ?? ''
const SALIDA = process.env.SALIDA ?? 'evidencias-app'
const COMMIT = (process.env.GITHUB_SHA ?? 'local').slice(0, 7)
const CLAVE = process.env.CLAVE_DEMO
if (!CLAVE) throw new Error('Define CLAVE_DEMO (clave de los usuarios demo del seed)')

const USUARIOS = {
  cliente: 'juan.perez@example.com',
  staff: 'lucia.staff@example.net',
  admin: 'ivan.p@example.net',
  admin2: 'soporte.ti@example.net',
  nuevo: 'nuevo.colaborador@example.org',
}

const ahoraLima = () =>
  new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'medium' })
const resumen = []

async function login(email) {
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: CLAVE }),
  })
  if (!r.ok) throw new Error(`login ${email}: HTTP ${r.status}`)
  return r.json()
}

async function sesion(browser, email) {
  const contexto = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-PE', timezoneId: 'America/Lima' })
  if (email) {
    const datos = await login(email)
    await contexto.addInitScript(([token, usuario]) => {
      localStorage.setItem('token', token)
      localStorage.setItem('lalucha_user', usuario)
    }, [datos.token, JSON.stringify({ email: datos.email, nombre: datos.nombre, rol: datos.rol })])
  }
  const pagina = await contexto.newPage()
  return { contexto, pagina, email }
}

async function captura({ pagina, email }, nombre, titulo, opciones = {}) {
  // En capturas de pagina completa la franja va al final del documento (no fija), para no tapar el contenido
  await pagina.evaluate(([texto, fija]) => {
    document.getElementById('franja-evidencia')?.remove()
    const f = document.createElement('div')
    f.id = 'franja-evidencia'
    f.textContent = texto
    Object.assign(f.style, {
      position: fija ? 'fixed' : 'static', left: 0, right: 0, bottom: 0, zIndex: 2147483647, padding: '6px 12px',
      background: 'rgba(20,20,20,.88)', color: '#fff', font: '13px/1.4 monospace',
    })
    document.body.appendChild(f)
  }, [`${titulo} · ${ahoraLima()} (Lima) · commit ${COMMIT} · ${email ?? 'sin sesion'} · ${await pagina.title()}`, !opciones.fullPage])
  await pagina.waitForTimeout(300)
  await pagina.screenshot({ path: `${SALIDA}/${nombre}.png`, ...opciones })
  resumen.push(`${nombre}.png  ${titulo}`)
  console.log(`captura ${nombre}: ${titulo}`)
}

/** Renderiza un texto (salida de terminal) como imagen con la misma franja. */
async function capturaTexto(browser, nombre, titulo, texto) {
  const s = await sesion(browser, null)
  const html = `<!doctype html><meta charset="utf-8"><title>${titulo}</title>
    <body style="margin:0;background:#0d1117;color:#e6edf3">
    <pre style="font:14px/1.45 monospace;padding:20px;margin:0;white-space:pre-wrap">${texto
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre></body>`
  await s.pagina.setContent(html)
  await s.pagina.setViewportSize({ width: 1200, height: 200 })
  await captura(s, nombre, titulo, { fullPage: true })
  await writeFile(`${SALIDA}/${nombre}.txt`, texto)
  await s.contexto.close()
}

/** Carga la portada y mide lo que viaja por la red (bytes transferidos vs. bytes reales). */
async function medirRed(browser, url) {
  const s = await sesion(browser, null)
  const filas = []
  s.pagina.on('response', async (r) => {
    try {
      const tamanos = await r.request().sizes()
      const cuerpo = await r.body()
      filas.push({
        url: new URL(r.url()).pathname,
        tipo: r.headers()['content-type']?.split(';')[0] ?? '',
        encoding: r.headers()['content-encoding'] ?? '-',
        transferido: tamanos.responseBodySize,
        real: cuerpo.length,
        servidor: r.headers()['x-powered-by'] ?? r.headers().server ?? '-',
      })
    } catch {
      // respuestas sin cuerpo (redirecciones)
    }
  })
  await s.pagina.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
  await s.pagina.waitForTimeout(1000)
  const titulo = await s.pagina.title()
  await s.contexto.close()
  const mismoSitio = filas.filter((f) => !f.url.startsWith('/api'))
  return { url, titulo, filas: mismoSitio }
}

function tablaRed({ url, titulo, filas }) {
  const kb = (n) => `${(n / 1024).toFixed(1).padStart(8)} kB`
  const lineas = filas
    .sort((a, b) => b.real - a.real)
    .map((f) => `${f.url.slice(0, 46).padEnd(47)}${f.encoding.padEnd(8)}${kb(f.transferido)}${kb(f.real)}`)
  const tTransf = filas.reduce((a, f) => a + f.transferido, 0)
  const tReal = filas.reduce((a, f) => a + f.real, 0)
  return [
    `$ portada: ${url}`,
    `Titulo de la pestana: "${titulo}"`,
    `Servidor: ${filas[0]?.servidor ?? '-'}`,
    '',
    `${'recurso'.padEnd(47)}${'encoding'.padEnd(8)}${'transferido'.padStart(11)}${'real'.padStart(11)}`,
    ...lineas,
    `${'TOTAL'.padEnd(55)}${kb(tTransf)}${kb(tReal)}`,
  ].join('\n') + '\n'
}

async function apiTexto(metodo, ruta, token, cuerpo) {
  const r = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  return `HTTP ${r.status}  ${await r.text()}`
}

async function main() {
  await mkdir(SALIDA, { recursive: true })
  const browser = await chromium.launch()

  // ---------------- Mejora 2: titulo de la pestana, WebP y compresion ----------------
  const despues = await medirRed(browser, WEB)
  let red = '== DESPUES (esta rama, servida con server.mjs) ==\n' + tablaRed(despues)
  if (PROD) {
    try {
      const antes = await medirRed(browser, PROD)
      red = '== ANTES (produccion actual en Azure) ==\n' + tablaRed(antes) + '\n' + red
    } catch (e) {
      red = `== ANTES: no se pudo medir ${PROD} (${e.message}) ==\n\n` + red
    }
  }
  await capturaTexto(browser, '02-red-antes-despues', 'Mejora 2 - peso de la portada antes y despues', red)

  const visitante = await sesion(browser, null)
  await visitante.pagina.goto(WEB, { waitUntil: 'networkidle' })
  await captura(visitante, '01-portada-titulo-webp', 'Mejora 2 - portada con titulo corregido e imagenes WebP')
  await visitante.contexto.close()

  // ---------------- Mejora 3: consulta REQ-INFO-01 de punta a punta ----------------
  const cliente = await sesion(browser, USUARIOS.cliente)
  await cliente.pagina.goto(`${WEB}/#ayuda`, { waitUntil: 'networkidle' })
  await cliente.pagina.selectOption('#solicitud-tipo', 'REQ-INFO-01')
  await cliente.pagina.selectOption('#solicitud-categoria', 'PRODUCTO_ALERGENOS')
  await cliente.pagina.fill('#solicitud-pedido', '1045')
  await cliente.pagina.fill('#solicitud-asunto', 'Alergenos del sanguche de chicharron')
  await cliente.pagina.fill('#solicitud-detalle', 'Soy alergico al gluten. Quisiera saber si el pan del sanguche de chicharron lo contiene.')
  await cliente.pagina.getByRole('button', { name: 'Registrar solicitud' }).click()
  const aviso = cliente.pagina.locator('.alert-success', { hasText: 'registrada' })
  await aviso.waitFor()
  const codigoInfo = (await aviso.textContent()).match(/REQ-INFO-01-\d{4}/)[0]
  await cliente.pagina.locator('#ayuda').scrollIntoViewIfNeeded()
  await cliente.pagina.locator('#ayuda h2').scrollIntoViewIfNeeded()
  await captura(cliente, '03-cliente-registra-consulta', `Mejora 3 - cliente registra ${codigoInfo} (VALIDADA, SLA calculado)`)

  const staff = await sesion(browser, USUARIOS.staff)
  await staff.pagina.goto(`${WEB}/#ayuda`, { waitUntil: 'networkidle' })
  const filaStaff = staff.pagina.locator('tr', { hasText: codigoInfo })
  await filaStaff.scrollIntoViewIfNeeded()
  await filaStaff.getByRole('button', { name: 'Resolver' }).click()
  await staff.pagina.fill('#comentario-solicitud', 'El pan del chicharron contiene gluten. Tenemos pan sin gluten a pedido, solicitalo en tu proxima compra.')
  await captura(staff, '04-staff-responde-consulta', `Mejora 3 - STAFF responde ${codigoInfo} desde la bandeja`)
  await staff.pagina.getByRole('button', { name: 'Confirmar' }).click()
  await staff.pagina.locator('.alert-success', { hasText: 'RESUELTA' }).waitFor()
  await filaStaff.scrollIntoViewIfNeeded()
  await captura(staff, '05-staff-consulta-resuelta', `Mejora 3 - ${codigoInfo} RESUELTA dentro del SLA`)
  await staff.contexto.close()

  await cliente.pagina.reload({ waitUntil: 'networkidle' })
  const filaCliente = cliente.pagina.locator('tr', { hasText: codigoInfo })
  await filaCliente.scrollIntoViewIfNeeded()
  await filaCliente.getByRole('button', { name: 'Calificar' }).click()
  await cliente.pagina.getByRole('button', { name: '5 de 5' }).click()
  await cliente.pagina.getByPlaceholder('Comentario opcional').fill('Respuesta rapida y clara, gracias.')
  await captura(cliente, '06-cliente-encuesta', `Mejora 3 - encuesta de satisfaccion de ${codigoInfo}`)
  await cliente.pagina.getByRole('button', { name: 'Enviar y cerrar solicitud' }).click()
  await cliente.pagina.locator('.modal .badge', { hasText: 'CERRADA' }).waitFor()
  await cliente.pagina.locator('.solicitud-historial').scrollIntoViewIfNeeded()
  await captura(cliente, '07-cliente-historial-cerrada', `Mejora 3 - ${codigoInfo} CERRADA con historial de estados`)
  await cliente.contexto.close()

  // ---------------- Mejora 3: acceso REQ-ACC-01 con segregacion de funciones ----------------
  const nuevo = await sesion(browser, USUARIOS.nuevo)
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
  await nuevo.pagina.goto(`${WEB}/#ayuda`, { waitUntil: 'networkidle' })
  await nuevo.pagina.selectOption('#solicitud-tipo', 'REQ-ACC-01')
  await nuevo.pagina.selectOption('#solicitud-rol', 'STAFF')
  await nuevo.pagina.fill('#solicitud-area', 'Atencion al cliente')
  await nuevo.pagina.fill('#solicitud-supervisor', 'Rodrigo Bello')
  await nuevo.pagina.fill('#solicitud-desde', hoy)
  await nuevo.pagina.fill('#solicitud-asunto', 'Acceso a la bandeja de consultas')
  await nuevo.pagina.fill('#solicitud-detalle', 'Ingreso como agente de atencion y necesito responder las consultas de los clientes.')
  await nuevo.pagina.getByRole('button', { name: 'Registrar solicitud' }).click()
  const avisoAcc = nuevo.pagina.locator('.alert-success', { hasText: 'registrada' })
  await avisoAcc.waitFor()
  const codigoAcc = (await avisoAcc.textContent()).match(/REQ-ACC-01-\d{4}/)[0]
  await nuevo.pagina.locator('#ayuda h2').scrollIntoViewIfNeeded()
  await captura(nuevo, '08-colaborador-pide-acceso', `Mejora 3 - colaborador pide rol STAFF (${codigoAcc})`)
  await nuevo.contexto.close()

  const admin = await sesion(browser, USUARIOS.admin)
  await admin.pagina.goto(`${WEB}/admin`, { waitUntil: 'networkidle' })
  await admin.pagina.getByRole('button', { name: 'Solicitudes' }).waitFor({ timeout: 15000 })
  await captura(admin, '09a-admin-productos', 'Integracion de capas - panel ADMIN con productos leidos del API y la BD')
  await admin.pagina.getByRole('button', { name: 'Solicitudes' }).click()
  const filaAdmin = admin.pagina.locator('tr', { hasText: codigoAcc })
  await filaAdmin.waitFor()
  await captura(admin, '09-admin-bandeja-aprobar', `Mejora 3 - ADMIN (aprobador) ve ${codigoAcc} para aprobar o rechazar`)
  await filaAdmin.getByRole('button', { name: 'Aprobar' }).click()
  await admin.pagina.fill('#comentario-solicitud', 'Aprobado: ingreso confirmado por el supervisor.')
  await admin.pagina.getByRole('button', { name: 'Confirmar' }).click()
  await admin.pagina.locator('.alert-success', { hasText: 'APROBADA' }).waitFor()
  await captura(admin, '10-admin-aprobada-sin-ejecutar', `Mejora 3 - ${codigoAcc} APROBADA: el aprobador no tiene el boton Ejecutar (SoD)`)

  // Intentos por API que la segregacion de funciones debe bloquear
  const id = Number(await filaAdmin.getAttribute('data-id'))
  const tokenAdmin = (await login(USUARIOS.admin)).token
  const tokenStaff = (await login(USUARIOS.staff)).token
  const tokenCliente = (await login(USUARIOS.cliente)).token
  const pruebas = [
    `# ${codigoAcc} (id ${id}) fue aprobada por ${USUARIOS.admin}`,
    `$ PATCH /api/admin/solicitudes/${id}/estado {"estado":"RESUELTA"}   (el mismo ADMIN que aprobo)`,
    await apiTexto('PATCH', `/admin/solicitudes/${id}/estado`, tokenAdmin, { estado: 'RESUELTA' }),
    '',
    `$ PATCH /api/admin/solicitudes/${id}/estado {"estado":"RECHAZADA"}  (STAFF intenta decidir un acceso)`,
    await apiTexto('PATCH', `/admin/solicitudes/${id}/estado`, tokenStaff, { estado: 'RECHAZADA', comentario: 'x' }),
    '',
    '$ GET /api/admin/solicitudes   (CLIENTE intenta abrir la bandeja del personal)',
    await apiTexto('GET', '/admin/solicitudes', tokenCliente),
    '',
    '$ POST /api/cliente/solicitudes   (sin sesion)',
    await apiTexto('POST', '/cliente/solicitudes', null, { tipo: 'REQ-INFO-01', asunto: 'x', detalle: 'x' }),
  ].join('\n')
  await capturaTexto(browser, '11-api-segregacion-funciones', 'Mejora 3 - controles de acceso y SoD en el API', pruebas)
  await admin.contexto.close()

  const admin2 = await sesion(browser, USUARIOS.admin2)
  await admin2.pagina.goto(`${WEB}/admin`, { waitUntil: 'networkidle' })
  await admin2.pagina.getByRole('button', { name: 'Solicitudes' }).click()
  const filaAdmin2 = admin2.pagina.locator('tr', { hasText: codigoAcc })
  await filaAdmin2.getByRole('button', { name: 'Ejecutar' }).click()
  await admin2.pagina.fill('#comentario-solicitud', 'Rol STAFF asignado con vigencia indicada por el supervisor.')
  await captura(admin2, '12-admin2-ejecuta-acceso', `Mejora 3 - un segundo ADMIN ejecuta ${codigoAcc}`)
  await admin2.pagina.getByRole('button', { name: 'Confirmar' }).click()
  await admin2.pagina.locator('.alert-success', { hasText: 'RESUELTA' }).waitFor()
  await filaAdmin2.getByRole('button', { name: 'Ver' }).click()
  await admin2.pagina.locator('.solicitud-hash').first().waitFor()
  await admin2.pagina.locator('.solicitud-hash').first().scrollIntoViewIfNeeded()
  await captura(admin2, '13-acceso-auditoria-sha256', `Mejora 3 - rol asignado y auditoria SHA-256 de ${codigoAcc}`)
  await admin2.contexto.close()

  await browser.close()
  await writeFile(`${SALIDA}/indice.txt`, `Evidencias La Lucha - commit ${COMMIT} - ${ahoraLima()} (Lima)\n\n${resumen.join('\n')}\n`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
