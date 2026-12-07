import { useEffect, useState } from 'react'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')

// Imagen de respaldo para los productos que aún no tienen foto en la base (imagen_url vacío).
// Si el administrador carga una foto desde el panel, esa foto tiene prioridad.
const IMAGEN_POR_SKU = {
  'SA-SAN-08': '/img/lechon.webp',
  'SA-SAN-07': '/img/productos/sanguche-queso.svg',
  'SNGUCHED7711': '/img/productos/sanguche-jamon.svg',
  'SNGUCHED5260': '/img/productos/sanguche-lomo.svg',
  'SG-POL-01': '/img/productos/sanguche-pollo.svg',
  'SG-BUT-01': '/img/productos/sanguche-butifarra.svg',
  'SG-VEG-01': '/img/productos/sanguche-veggie.svg',
  'CB-VEG-01': '/img/productos/combo-veggie.svg',
  'CB-BUT-01': '/img/productos/combo-butifarra.svg',
  'BB-LIM-01': '/img/productos/limonada.svg',
  'BB-MAR-01': '/img/productos/maracuya.svg',
  'BB-CHI-01': '/img/productos/chicha.svg',
  'BB-JUG-01': '/img/productos/jugo.svg',
  'BB-GAS-01': '/img/productos/gaseosa.svg',
  'BB-AGU-01': '/img/productos/agua.svg',
  'BB-CAF-01': '/img/productos/cafe.svg',
  'EX-PAP-01': '/img/productos/papas-huayro.svg',
  'EX-CAM-01': '/img/productos/camote.svg',
  'EX-YUC-01': '/img/productos/yuca.svg',
  'EX-SAL-01': '/img/productos/salsas.svg',
  'EX-SAR-01': '/img/productos/sarza.svg',
  'PS-PIC-01': '/img/productos/picarones.svg',
  'PS-ARR-01': '/img/productos/arroz-con-leche.svg',
  'PS-MAZ-01': '/img/productos/mazamorra.svg',
  'PS-SUS-01': '/img/productos/suspiro.svg',
  'PS-ALF-01': '/img/productos/alfajores.svg'
}

// Para productos nuevos sin foto ni ilustración propia, una imagen de su categoría
const IMAGEN_POR_CATEGORIA = {
  SANGUCHES: '/img/productos/sanguche-pollo.svg',
  COMBOS: '/img/productos/combo-veggie.svg',
  BEBIDAS: '/img/productos/limonada.svg',
  EXTRAS: '/img/productos/papas-huayro.svg',
  POSTRES: '/img/productos/alfajores.svg'
}

function imagenDe(p) {
  return p.imagenUrl || IMAGEN_POR_SKU[p.sku] || IMAGEN_POR_CATEGORIA[p.categoria?.codigo] || ''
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
