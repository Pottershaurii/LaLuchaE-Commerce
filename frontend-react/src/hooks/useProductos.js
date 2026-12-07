import { useEffect, useState } from 'react'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')

// Fotos de la carta en WebP (800x600), guardadas en public/img/productos.
// Créditos y licencia en public/img/productos/CREDITOS.md
const FOTO = (nombre) => `/img/productos/${nombre}.webp`

const FOTO_POR_SKU = {
  'SA-SAN-08': FOTO('sanguche-lechon'),
  'SG-PAV-01': FOTO('sanguche-pavo'),
  'SG-ASA-01': FOTO('sanguche-asado'),
  'SA-SAN-07': FOTO('sanguche-queso'),
  'SNGUCHED7711': FOTO('sanguche-jamon'),
  'SNGUCHED5260': FOTO('sanguche-lomo'),
  'SG-POL-01': FOTO('sanguche-pollo'),
  'SG-BUT-01': FOTO('sanguche-butifarra'),
  'SG-VEG-01': FOTO('sanguche-veggie'),
  'CB-CHI-01': FOTO('combo-chicharron'),
  'CB-LEC-01': FOTO('combo-lechon'),
  'CB-PAV-01': FOTO('combo-pavo'),
  'CB-DUO-01': FOTO('combo-duo'),
  'CB-FAM-01': FOTO('combo-familiar'),
  'CB-VEG-01': FOTO('combo-veggie'),
  'CB-BUT-01': FOTO('combo-butifarra'),
  'BB-LIM-01': FOTO('limonada'),
  'BB-MAR-01': FOTO('maracuya'),
  'BB-CHI-01': FOTO('chicha'),
  'BB-JUG-01': FOTO('jugo'),
  'BB-GAS-01': FOTO('gaseosa'),
  'BB-AGU-01': FOTO('agua'),
  'BB-CAF-01': FOTO('cafe'),
  'EX-PAP-01': FOTO('papas-huayro'),
  'EX-CAM-01': FOTO('camote'),
  'EX-YUC-01': FOTO('yuca'),
  'EX-SAL-01': FOTO('salsas'),
  'EX-SAR-01': FOTO('sarza'),
  'PS-PIC-01': FOTO('picarones'),
  'PS-ARR-01': FOTO('arroz-con-leche'),
  'PS-MAZ-01': FOTO('mazamorra'),
  'PS-SUS-01': FOTO('suspiro'),
  'PS-ALF-01': FOTO('alfajores')
}

// Para productos nuevos sin foto propia, una foto de su categoría
const FOTO_POR_CATEGORIA = {
  SANGUCHES: FOTO('sanguche-pollo'),
  COMBOS: FOTO('combo-duo'),
  BEBIDAS: FOTO('limonada'),
  EXTRAS: FOTO('papas-huayro'),
  POSTRES: FOTO('alfajores')
}

// Las rutas /img/... vienen de los scripts de carga inicial; para esos productos se usa la foto
// curada de la carta. Si el administrador registra otra URL desde el panel, esa tiene prioridad.
function imagenDe(p) {
  const deCargaInicial = !p.imagenUrl || p.imagenUrl.startsWith('/img/')
  if (!deCargaInicial) return p.imagenUrl
  return FOTO_POR_SKU[p.sku] || p.imagenUrl || FOTO_POR_CATEGORIA[p.categoria?.codigo] || ''
}

// Convierte el producto del API al formato que usa la tienda
function mapear(p) {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: Number(p.precio),
    precioOferta: p.precioOferta != null ? Number(p.precioOferta) : null,
    imagen: imagenDe(p),
    esCombo: Boolean(p.esCombo),
    categoria: {
      codigo: p.categoria?.codigo || 'OTROS',
      nombre: p.categoria?.nombre || 'Otros',
      orden: p.categoria?.orden ?? 99
    }
  }
}

// Carga una sola vez la carta activa (GET /api/productos es público)
export function useProductos() {
  const [estado, setEstado] = useState({ productos: [], cargando: true, error: '' })

  useEffect(() => {
    let vigente = true
    fetch(`${API}/api/productos`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => {
        if (!vigente) return
        const productos = (Array.isArray(data) ? data : []).map(mapear)
        setEstado({ productos, cargando: false, error: '' })
      })
      .catch(() => {
        if (vigente) setEstado({ productos: [], cargando: false, error: 'No pudimos cargar la carta. Intenta de nuevo en unos minutos.' })
      })
    return () => { vigente = false }
  }, [])

  return estado
}
