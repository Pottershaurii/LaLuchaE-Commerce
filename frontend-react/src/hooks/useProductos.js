import { useEffect, useState } from 'react'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')

// Convierte el producto del API al formato que usa la tienda
function mapear(p) {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: Number(p.precio),
    precioOferta: p.precioOferta != null ? Number(p.precioOferta) : null,
    imagen: p.imagenUrl || '',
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
