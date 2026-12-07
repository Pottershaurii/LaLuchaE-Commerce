import { useEffect, useState } from 'react'
import { Card, Button } from 'react-bootstrap'
import { LuCheck } from 'react-icons/lu'

import { useCart } from '../../../context/CartContext'

const PLACEHOLDER = '/placeholder-producto.svg'

function ProductCard({ producto }) {
  const { agregar } = useCart()
  const [agregado, setAgregado] = useState(false)

  const { nombre, descripcion, precio, precioOferta, imagen } = producto
  const enOferta = precioOferta != null && Number(precioOferta) < Number(precio)
  const precioFinal = enOferta ? Number(precioOferta) : Number(precio)

  // Confirmación breve en el botón después de agregar
  useEffect(() => {
    if (!agregado) return undefined
    const temporizador = setTimeout(() => setAgregado(false), 1200)
    return () => clearTimeout(temporizador)
  }, [agregado])

  const alAgregar = () => {
    agregar({ ...producto, precio: precioFinal })
    setAgregado(true)
  }

  return (
    <Card className="h-100 product-card">
      <Card.Img
        variant="top"
        src={imagen || PLACEHOLDER}
        alt={nombre}
        className="product-card-img"
        loading="lazy"
        onError={(e) => {
          if (!e.currentTarget.src.endsWith(PLACEHOLDER)) e.currentTarget.src = PLACEHOLDER
        }}
      />

      <Card.Body className="d-flex flex-column">
        <Card.Title>{nombre}</Card.Title>

        <Card.Text className="flex-grow-1">
          {descripcion}
        </Card.Text>

        <div className="d-flex justify-content-between align-items-center mt-3">
          <span className="fw-bold fs-5">
            S/ {precioFinal.toFixed(2)}
            {enOferta && (
              <small className="product-card-antes">S/ {Number(precio).toFixed(2)}</small>
            )}
          </span>

          <Button
            className={`btn-lalucha ${agregado ? 'is-agregado' : ''}`}
            onClick={alAgregar}
            aria-label={`Agregar ${nombre} al carrito`}
          >
            {agregado ? <><LuCheck /> Agregado</> : 'Agregar'}
          </Button>
        </div>
      </Card.Body>
    </Card>
  )
}

export default ProductCard
