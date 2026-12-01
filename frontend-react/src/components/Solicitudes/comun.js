// Utilidades compartidas del módulo de solicitudes de servicio (Semana 10 / mejora 3 del APF3)

export const CATEGORIAS_CONSULTA = [
  { valor: 'ESTADO_PEDIDO', texto: 'Estado de mi pedido' },
  { valor: 'PRODUCTO_ALERGENOS', texto: 'Producto o alérgenos' },
  { valor: 'HORARIO_DELIVERY', texto: 'Horario y delivery' }
]

export const ESTADOS = ['VALIDADA', 'APROBADA', 'RECHAZADA', 'RESUELTA', 'CERRADA']

export const COLOR_ESTADO = {
  REGISTRADA: 'secondary',
  VALIDADA: 'info',
  APROBADA: 'primary',
  RECHAZADA: 'danger',
  RESUELTA: 'success',
  CERRADA: 'dark'
}

export const SLA = {
  EN_PLAZO: { color: 'success', texto: 'En plazo' },
  VENCIDO: { color: 'danger', texto: 'SLA vencido' },
  CUMPLIDO: { color: 'success', texto: 'SLA cumplido' },
  INCUMPLIDO: { color: 'warning', texto: 'SLA incumplido' }
}

export const ACCION = {
  APROBADA: { texto: 'Aprobar', variante: 'primary', pideComentario: false },
  RECHAZADA: { texto: 'Rechazar', variante: 'outline-danger', pideComentario: true },
  RESUELTA: { texto: 'Resolver', variante: 'success', pideComentario: false }
}

export function leerRol() {
  try {
    return JSON.parse(localStorage.getItem('lalucha_user'))?.rol || ''
  } catch {
    return ''
  }
}

export function formatearFecha(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

export function mensajeDeError(error, porDefecto) {
  const datos = error.response?.data
  if (datos?.errores) return Object.values(datos.errores).join(' ')
  return datos?.message || porDefecto
}

/** Fecha de hoy (Lima) en formato AAAA-MM-DD, para el mínimo de los campos de fecha. */
export function hoyIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
}
