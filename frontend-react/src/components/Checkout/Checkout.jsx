import { useEffect, useState } from 'react'
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { LuCreditCard, LuMapPin, LuCircleCheck, LuShieldCheck, LuSmartphone } from 'react-icons/lu'

import api from '../../services/api'
import { useCart } from '../../context/CartContext'
import {
  TARJETAS_DE_PRUEBA,
  formatearNumero,
  formatearVencimiento,
  hora,
  marcaDeTarjeta,
  mensajeDeError,
  soles,
  soloDigitos,
  validarTarjeta,
  validarYape
} from './pago'

const TARJETA_VACIA = { numero: '', titular: '', vencimiento: '', cvv: '' }
const YAPE_VACIO = { celular: '', codigo: '' }

// Checkout en tres pasos: 1) sede de recojo, 2) pago (pasarela simulada), 3) confirmación.
// Se monta solo cuando el cliente confirma el pedido, así cada compra empieza desde cero.
function Checkout({ onClose, onVerPedidos }) {
  const { items, total, vaciar } = useCart()

  const [paso, setPaso] = useState(1)
  const [sedes, setSedes] = useState([])
  const [errorSedes, setErrorSedes] = useState('')
  const [sede, setSede] = useState('')
  const [notas, setNotas] = useState('')
  const [metodo, setMetodo] = useState('TARJETA')
  const [tarjeta, setTarjeta] = useState(TARJETA_VACIA)
  const [yape, setYape] = useState(YAPE_VACIO)
  const [error, setError] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [pedido, setPedido] = useState(null)

  useEffect(() => {
    let vigente = true
    api.get('/checkout/sedes')
      .then(({ data }) => {
        if (vigente) setSedes(data)
      })
      .catch((e) => {
        if (vigente) setErrorSedes(mensajeDeError(e, 'No pudimos cargar las sedes de recojo. Intenta de nuevo.'))
      })
    return () => {
      vigente = false
    }
  }, [])

  const sedeElegida = sedes.find((s) => s.codigo === sede)
  const marca = marcaDeTarjeta(tarjeta.numero)

  const cambiarTarjeta = (campo, valor) => {
    const formateado = campo === 'numero' ? formatearNumero(valor)
      : campo === 'vencimiento' ? formatearVencimiento(valor)
        : campo === 'cvv' ? soloDigitos(valor).slice(0, 4)
          : valor.toUpperCase()
    setTarjeta((actual) => ({ ...actual, [campo]: formateado }))
    setError('')
  }

  const pagar = async (e) => {
    e.preventDefault()
    const problema = metodo === 'TARJETA' ? validarTarjeta(tarjeta, new Date()) : validarYape(yape)
    if (problema) {
      setError(problema)
      return
    }

    const pago = metodo === 'TARJETA'
      ? { metodo, marca, ultimos4: soloDigitos(tarjeta.numero).slice(-4), titular: tarjeta.titular.trim() }
      : { metodo, celular: soloDigitos(yape.celular), codigoAprobacion: soloDigitos(yape.codigo) }

    setProcesando(true)
    setError('')
    try {
      // Pequeña espera para que se sienta como una pasarela real
      await new Promise((resolver) => setTimeout(resolver, 1200))
      const { data } = await api.post('/checkout', {
        sede,
        notas: notas.trim() || null,
        items: items.map((item) => ({ productoId: item.id, cantidad: item.cantidad })),
        pago
      })
      setPedido(data)
      vaciar()
      setPaso(3)
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos procesar el pago. Revisa tu conexión e inténtalo de nuevo.'))
    } finally {
      setProcesando(false)
    }
  }

  return (
    <Modal show onHide={procesando ? undefined : onClose} centered size="lg" className="checkout-modal"
      backdrop={procesando ? 'static' : true}>
      <Modal.Header closeButton={!procesando}>
        <Modal.Title>
          {paso === 1 && 'Paso 1 de 2 · ¿Dónde recogerás tu pedido?'}
          {paso === 2 && 'Paso 2 de 2 · Pago'}
          {paso === 3 && '¡Pedido confirmado!'}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {paso === 1 && (
          <>
            {errorSedes && <Alert variant="danger">{errorSedes}</Alert>}
            {!errorSedes && sedes.length === 0 && (
              <div className="text-center py-4"><Spinner animation="border" size="sm" /> Cargando sedes…</div>
            )}

            <div className="checkout-sedes" role="radiogroup" aria-label="Sede de recojo">
              {sedes.map((s) => (
                <button
                  key={s.codigo}
                  type="button"
                  role="radio"
                  aria-checked={sede === s.codigo}
                  className={`checkout-sede ${sede === s.codigo ? 'is-elegida' : ''}`}
                  onClick={() => setSede(s.codigo)}
                >
                  <LuMapPin className="checkout-sede-icono" />
                  <span className="checkout-sede-nombre">{s.nombre}</span>
                  <span className="checkout-sede-direccion">{s.direccion}</span>
                  {s.referencia && <small>{s.referencia}</small>}
                  <small className="checkout-sede-tiempo">Listo en unos {s.tiempoPreparacionMin} minutos</small>
                </button>
              ))}
            </div>

            <Form.Group className="mt-3" controlId="checkout-notas">
              <Form.Label>Indicaciones para la cocina (opcional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                maxLength={255}
                placeholder="Ej.: sin ají, salsas aparte"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
              />
            </Form.Group>

            <ResumenCompra items={items} total={total} />
          </>
        )}

        {paso === 2 && (
          <Form onSubmit={pagar} noValidate>
            <Alert variant="warning" className="checkout-prueba">
              <strong>Pasarela de pago simulada.</strong> No se realiza ningún cobro. Tarjetas de prueba:{' '}
              {TARJETAS_DE_PRUEBA.map((t) => `${t.numero} (${t.resultado})`).join(' · ')}. En Yape, el código
              000000 simula un rechazo.
            </Alert>

            <div className="checkout-metodos" role="tablist" aria-label="Medio de pago">
              <button type="button" role="tab" aria-selected={metodo === 'TARJETA'}
                className={metodo === 'TARJETA' ? 'is-activo' : ''}
                onClick={() => { setMetodo('TARJETA'); setError('') }}>
                <LuCreditCard /> Tarjeta
              </button>
              <button type="button" role="tab" aria-selected={metodo === 'YAPE'}
                className={metodo === 'YAPE' ? 'is-activo' : ''}
                onClick={() => { setMetodo('YAPE'); setError('') }}>
                <LuSmartphone /> Yape
              </button>
            </div>

            {metodo === 'TARJETA' ? (
              <div className="checkout-tarjeta">
                <Form.Group controlId="tarjeta-numero">
                  <Form.Label>Número de tarjeta {marca && <span className="checkout-marca">{marca}</span>}</Form.Label>
                  <Form.Control inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000"
                    value={tarjeta.numero} onChange={(e) => cambiarTarjeta('numero', e.target.value)} />
                </Form.Group>
                <Form.Group controlId="tarjeta-titular">
                  <Form.Label>Nombre del titular</Form.Label>
                  <Form.Control autoComplete="cc-name" placeholder="COMO APARECE EN LA TARJETA"
                    value={tarjeta.titular} onChange={(e) => cambiarTarjeta('titular', e.target.value)} />
                </Form.Group>
                <div className="checkout-fila">
                  <Form.Group controlId="tarjeta-vencimiento">
                    <Form.Label>Vencimiento</Form.Label>
                    <Form.Control inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA"
                      value={tarjeta.vencimiento} onChange={(e) => cambiarTarjeta('vencimiento', e.target.value)} />
                  </Form.Group>
                  <Form.Group controlId="tarjeta-cvv">
                    <Form.Label>CVV</Form.Label>
                    <Form.Control inputMode="numeric" autoComplete="cc-csc" placeholder={marca === 'AMEX' ? '0000' : '000'}
                      value={tarjeta.cvv} onChange={(e) => cambiarTarjeta('cvv', e.target.value)} />
                  </Form.Group>
                </div>
              </div>
            ) : (
              <div className="checkout-yape">
                <div className="checkout-yape-qr" aria-hidden="true">
                  <span>QR</span>
                  <small>La Lucha</small>
                </div>
                <div className="checkout-yape-campos">
                  <p className="mb-2">
                    Abre Yape, escanea el QR por <strong>{soles(total)}</strong> y escribe el código de aprobación
                    que te muestra la app.
                  </p>
                  <Form.Group controlId="yape-celular">
                    <Form.Label>Celular registrado en Yape</Form.Label>
                    <Form.Control inputMode="numeric" placeholder="9XXXXXXXX" value={yape.celular}
                      onChange={(e) => { setYape((a) => ({ ...a, celular: soloDigitos(e.target.value).slice(0, 9) })); setError('') }} />
                  </Form.Group>
                  <Form.Group controlId="yape-codigo">
                    <Form.Label>Código de aprobación</Form.Label>
                    <Form.Control inputMode="numeric" placeholder="6 dígitos" value={yape.codigo}
                      onChange={(e) => { setYape((a) => ({ ...a, codigo: soloDigitos(e.target.value).slice(0, 6) })); setError('') }} />
                  </Form.Group>
                </div>
              </div>
            )}

            {error && <Alert variant="danger" className="mt-3 mb-0" role="alert">{error}</Alert>}

            <div className="checkout-recojo-resumen">
              <LuMapPin /> Recojo en <strong>{sedeElegida?.nombre}</strong>
            </div>

            <Button type="submit" className="btn-lalucha w-100 mt-3" size="lg" disabled={procesando}>
              {procesando ? (<><Spinner animation="border" size="sm" /> Procesando pago…</>) : `Pagar ${soles(total)}`}
            </Button>
            <p className="checkout-seguridad"><LuShieldCheck /> El número completo de tu tarjeta no se envía ni se guarda.</p>
          </Form>
        )}

        {paso === 3 && pedido && (
          <div className="checkout-exito">
            <LuCircleCheck className="checkout-exito-icono" />
            <h3>¡Pago aprobado!</h3>
            <p>Pedido <strong>{pedido.codigo}</strong> · {soles(pedido.total)}</p>

            <div className="checkout-codigo">
              <span>Tu código de recojo</span>
              <strong>{pedido.codigoRecojo}</strong>
              <small>Muéstralo en caja al recoger tu pedido.</small>
            </div>

            <ul className="checkout-exito-datos">
              <li><LuMapPin /> {pedido.sedeNombre} · {pedido.sedeDireccion}</li>
              <li>Hora estimada de recojo: <strong>{hora(pedido.recojoEstimado)}</strong></li>
              <li>Te enviamos la confirmación a {pedido.clienteEmail} y te avisaremos cuando esté listo.</li>
            </ul>
          </div>
        )}
      </Modal.Body>

      <Modal.Footer>
        {paso === 1 && (
          <>
            <Button variant="outline-secondary" onClick={onClose}>Seguir comprando</Button>
            <Button className="btn-lalucha" disabled={!sede || items.length === 0} onClick={() => setPaso(2)}>
              Continuar al pago
            </Button>
          </>
        )}
        {paso === 2 && (
          <Button variant="outline-secondary" disabled={procesando} onClick={() => { setPaso(1); setError('') }}>
            Cambiar sede
          </Button>
        )}
        {paso === 3 && (
          <>
            <Button variant="outline-secondary" onClick={onClose}>Seguir comprando</Button>
            <Button className="btn-lalucha" onClick={onVerPedidos}>Ver el estado de mi pedido</Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  )
}

function ResumenCompra({ items, total }) {
  return (
    <div className="checkout-resumen">
      <h4>Tu pedido</h4>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <span>{item.cantidad} × {item.nombre}</span>
            <span>{soles(item.precio * item.cantidad)}</span>
          </li>
        ))}
      </ul>
      <div className="checkout-resumen-total">
        <span>Total a pagar</span>
        <strong>{soles(total)}</strong>
      </div>
      <small>El precio final lo confirma la tienda al momento del pago.</small>
    </div>
  )
}

export default Checkout
