// Utilidades de la pasarela de pago simulada (HU-08).
// El número completo de la tarjeta nunca sale del navegador: al servidor solo van la marca
// y los últimos 4 dígitos. No hay cobro real.

export const TARJETAS_DE_PRUEBA = [
  { numero: '4111 1111 1111 1111', resultado: 'Aprobada' },
  { numero: '5555 5555 5555 4444', resultado: 'Aprobada' },
  { numero: '4000 0000 0000 0002', resultado: 'Rechazada (fondos insuficientes)' }
]

export const soles = (monto) => `S/ ${Number(monto || 0).toFixed(2)}`

export const soloDigitos = (texto) => (texto || '').replace(/\D/g, '')

export function marcaDeTarjeta(numero) {
  const n = soloDigitos(numero)
  if (/^4/.test(n)) return 'VISA'
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)) return 'MASTERCARD'
  if (/^3[47]/.test(n)) return 'AMEX'
  if (/^3(0[0-5]|[68])/.test(n)) return 'DINERS'
  return null
}

// Agrupa de 4 en 4 (AMEX: 4-6-5) mientras el cliente escribe
export function formatearNumero(texto) {
  const n = soloDigitos(texto).slice(0, 16)
  if (marcaDeTarjeta(n) === 'AMEX') {
    return [n.slice(0, 4), n.slice(4, 10), n.slice(10, 15)].filter(Boolean).join(' ')
  }
  return n.replace(/(\d{4})(?=\d)/g, '$1 ')
}

export function formatearVencimiento(texto) {
  const n = soloDigitos(texto).slice(0, 4)
  return n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n
}

// Algoritmo de Luhn: el mismo control que hacen las pasarelas reales
export function luhnValido(numero) {
  const n = soloDigitos(numero)
  if (n.length < 13) return false
  let suma = 0
  let doble = false
  for (let i = n.length - 1; i >= 0; i -= 1) {
    let d = Number(n[i])
    if (doble) {
      d *= 2
      if (d > 9) d -= 9
    }
    suma += d
    doble = !doble
  }
  return suma % 10 === 0
}

// Devuelve el primer problema encontrado en los datos de la tarjeta, o '' si están bien.
// "hoy" se recibe desde fuera para no leer el reloj durante el render.
export function validarTarjeta({ numero, titular, vencimiento, cvv }, hoy) {
  const marca = marcaDeTarjeta(numero)
  if (!marca) return 'No reconocemos la tarjeta. Aceptamos Visa, Mastercard, American Express y Diners.'
  if (!luhnValido(numero)) return 'El número de la tarjeta no es válido. Revísalo e inténtalo de nuevo.'
  if ((titular || '').trim().length < 3) return 'Escribe el nombre del titular tal como aparece en la tarjeta.'
  const [mes, anio] = (vencimiento || '').split('/').map(Number)
  if (!mes || !anio || mes < 1 || mes > 12) return 'La fecha de vencimiento debe tener el formato MM/AA.'
  const vence = new Date(2000 + anio, mes, 0, 23, 59, 59)
  if (vence < hoy) return 'La tarjeta está vencida.'
  const largoCvv = marca === 'AMEX' ? 4 : 3
  if (soloDigitos(cvv).length !== largoCvv) return `El código de seguridad (CVV) tiene ${largoCvv} dígitos.`
  return ''
}

export function validarYape({ celular, codigo }) {
  if (!/^9\d{8}$/.test(soloDigitos(celular))) return 'El celular de Yape debe tener 9 dígitos y empezar con 9.'
  if (!/^\d{6}$/.test(soloDigitos(codigo))) return 'El código de aprobación de Yape tiene 6 dígitos.'
  return ''
}

export const ESTADOS_PEDIDO = ['PAGADO', 'EN_PREPARACION', 'LISTO', 'ENTREGADO']

export const NOMBRE_ESTADO = {
  PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación',
  LISTO: 'Listo para recoger',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado'
}

export const COLOR_ESTADO = {
  PAGADO: 'primary',
  EN_PREPARACION: 'warning',
  LISTO: 'success',
  ENTREGADO: 'secondary',
  CANCELADO: 'danger'
}

export function hora(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}

export function fechaHora(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
}

export function mensajeDeError(error, porDefecto) {
  return error?.response?.data?.message || porDefecto
}
