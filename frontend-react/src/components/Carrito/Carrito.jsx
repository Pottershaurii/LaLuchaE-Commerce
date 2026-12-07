import { useState } from 'react'
import { Alert, Button, Offcanvas } from 'react-bootstrap'
import { LuMinus, LuPlus, LuShoppingBag, LuTrash2 } from 'react-icons/lu'

import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'

const soles = (monto) => `S/ ${monto.toFixed(2)}`

// Panel lateral del carrito. La confirmación del pedido y el pago en línea
// corresponden a HU-08 y HU-09; mientras tanto se informa al cliente con claridad.
function Carrito({ onLogin }) {
  const { isAuthenticated } = useAuth()
  const { items, total, cantidadTotal, abierto, cerrar, cambiarCantidad, quitar, vaciar } = useCart()
  const [aviso, setAviso] = useState('')

  const confirmar = () => {
    if (!isAuthenticated) {
      cerrar()
      onLogin()
      return
    }
    setAviso(
      'Tu carrito quedó guardado. La confirmación del pedido y el pago en línea estarán disponibles muy pronto; ' +
      'si tienes una consulta sobre tu pedido, escríbenos desde el Centro de ayuda.'
    )
  }

  const alCerrar = () => {
    setAviso('')
    cerrar()
  }

  return (
    <Offcanvas show={abierto} onHide={alCerrar} placement="end" className="carrito-panel">
      <Offcanvas.Header closeButton closeLabel="Cerrar carrito">
        <Offcanvas.Title>
          Tu pedido {cantidadTotal > 0 && <small>({cantidadTotal})</small>}
        </Offcanvas.Title>
      </Offcanvas.Header>

      <Offcanvas.Body className="d-flex flex-column">
        {items.length === 0 ? (
          <div className="carrito-vacio">
            <LuShoppingBag />
            <p>Tu carrito está vacío.</p>
            <Button className="btn-lalucha" href="#catalogo" onClick={alCerrar}>
              Ver la carta
            </Button>
          </div>
        ) : (
          <>
            <ul className="carrito-lista">
              {items.map((item) => (
                <li key={item.id} className="carrito-item">
                  <img src={item.imagen} alt="" className="carrito-item-img" />

                  <div className="carrito-item-info">
                    <span className="carrito-item-nombre">{item.nombre}</span>
                    <span className="carrito-item-precio">{soles(item.precio)}</span>

                    <div className="carrito-cantidad">
                      <button
                        type="button"
                        aria-label={`Quitar una unidad de ${item.nombre}`}
                        onClick={() => cambiarCantidad(item.id, -1)}
                      >
                        <LuMinus />
                      </button>
                      <span aria-live="polite">{item.cantidad}</span>
                      <button
                        type="button"
                        aria-label={`Agregar una unidad de ${item.nombre}`}
                        onClick={() => cambiarCantidad(item.id, 1)}
                      >
                        <LuPlus />
                      </button>
                    </div>
                  </div>

                  <div className="carrito-item-lado">
                    <span className="carrito-item-subtotal">{soles(item.precio * item.cantidad)}</span>
                    <button
                      type="button"
                      className="carrito-quitar"
                      aria-label={`Eliminar ${item.nombre} del carrito`}
                      onClick={() => quitar(item.id)}
                    >
                      <LuTrash2 />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="carrito-resumen mt-auto">
              <div className="carrito-total">
                <span>Total</span>
                <strong>{soles(total)}</strong>
              </div>

              {aviso && (
                <Alert variant="info" className="carrito-aviso" onClose={() => setAviso('')} dismissible>
                  {aviso}
                </Alert>
              )}

              <Button className="btn-lalucha w-100" size="lg" onClick={confirmar}>
                {isAuthenticated ? 'Confirmar pedido' : 'Inicia sesión para continuar'}
              </Button>

              <Button variant="link" className="carrito-vaciar" onClick={vaciar}>
                Vaciar carrito
              </Button>
            </div>
          </>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  )
}

export default Carrito
