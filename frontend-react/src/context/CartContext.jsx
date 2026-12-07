import { createContext, useContext, useEffect, useState } from 'react'

// Carrito de compras del lado del navegador (HU-07).
// Se guarda en localStorage para que no se pierda al recargar la página.
// La confirmación del pedido y el pago (HU-08 y HU-09) se conectarán al backend.

const CLAVE = 'lalucha_carrito'

const CartContext = createContext(null)

function leerCarrito() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE))
    return Array.isArray(guardado) ? guardado : []
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(leerCarrito)
  const [abierto, setAbierto] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(items))
    } catch {
      // Navegación privada o almacenamiento lleno: el carrito sigue funcionando en memoria
    }
  }, [items])

  const agregar = (producto) => {
    setItems((actuales) => {
      const existente = actuales.find((item) => item.id === producto.id)
      if (existente) {
        return actuales.map((item) =>
          item.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item
        )
      }
      return [
        ...actuales,
        {
          id: producto.id,
          nombre: producto.nombre,
          precio: Number(producto.precio),
          imagen: producto.imagen,
          cantidad: 1
        }
      ]
    })
  }

  const cambiarCantidad = (id, diferencia) => {
    setItems((actuales) =>
      actuales
        .map((item) => (item.id === id ? { ...item, cantidad: item.cantidad + diferencia } : item))
        .filter((item) => item.cantidad > 0)
    )
  }

  const quitar = (id) => {
    setItems((actuales) => actuales.filter((item) => item.id !== id))
  }

  const vaciar = () => setItems([])

  const cantidadTotal = items.reduce((suma, item) => suma + item.cantidad, 0)
  const total = items.reduce((suma, item) => suma + item.precio * item.cantidad, 0)

  return (
    <CartContext.Provider
      value={{
        items,
        cantidadTotal,
        total,
        abierto,
        abrir: () => setAbierto(true),
        cerrar: () => setAbierto(false),
        agregar,
        cambiarCantidad,
        quitar,
        vaciar
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error('useCart debe utilizarse dentro de CartProvider')
  }

  return context
}
