import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Offcanvas, Spinner } from 'react-bootstrap'
import { LuMapPin } from 'react-icons/lu'

import api from '../../services/api'
import {
  COLOR_ESTADO,
  ESTADOS_PEDIDO,
  NOMBRE_ESTADO,
  fechaHora,
  hora,
  mensajeDeError,
  soles
} from '../Checkout/pago'

const ACTUALIZAR_CADA_MS = 20000

// Seguimiento de pedidos del cliente: estado, código de recojo y sede.
// Se refresca solo mientras el panel está abierto, para ver cuándo el pedido queda listo.
function MisPedidos({ onClose }) {
  const [pedidos, setPedidos] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let vigente = true
    api.get('/checkout/pedidos')
      .then(({ data }) => {
        if (!vigente) return
        setPedidos(data)
        setError('')
      })
      .catch((e) => {
        if (vigente) setError(mensajeDeError(e, 'No pudimos cargar tus pedidos.'))
      })
    return () => {
      vigente = false
    }
  }, [version])

  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), ACTUALIZAR_CADA_MS)
    return () => clearInterval(intervalo)
  }, [])

  return (
    <Offcanvas show onHide={onClose} placement="end" className="pedidos-panel">
      <Offcanvas.Header closeButton closeLabel="Cerrar mis pedidos">
        <Offcanvas.Title>Mis pedidos</Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        {pedidos === null && !error && (
          <div className="text-center py-4"><Spinner animation="border" size="sm" /> Cargando…</div>
        )}
        {pedidos?.length === 0 && (
          <p className="text-muted">Todavía no tienes pedidos. Cuando pagues uno, aquí verás su avance.</p>
        )}

        {pedidos?.map((p) => (
          <article key={p.id} className="pedido-tarjeta">
            <header>
              <strong>{p.codigo}</strong>
              <Badge bg={COLOR_ESTADO[p.estado] || 'secondary'}>{NOMBRE_ESTADO[p.estado] || p.estado}</Badge>
            </header>

            {p.estado !== 'CANCELADO' ? (
              <ol className="pedido-avance" aria-label="Avance del pedido">
                {ESTADOS_PEDIDO.map((estado, i) => (
                  <li key={estado} className={i <= ESTADOS_PEDIDO.indexOf(p.estado) ? 'is-hecho' : ''}>
                    {NOMBRE_ESTADO[estado]}
                  </li>
                ))}
              </ol>
            ) : (
              <Alert variant="danger" className="py-2">
                Cancelado: {p.motivoCancelacion}. El pago queda registrado para su devolución.
              </Alert>
            )}

            {['PAGADO', 'EN_PREPARACION', 'LISTO'].includes(p.estado) && (
              <div className="pedido-codigo">
                Código de recojo <strong>{p.codigoRecojo}</strong>
                {p.estado === 'LISTO'
                  ? <span className="pedido-listo">¡Ya puedes recogerlo!</span>
                  : <span>Estimado: {hora(p.recojoEstimado)}</span>}
              </div>
            )}

            <p className="pedido-sede"><LuMapPin /> {p.sedeNombre} · {p.sedeDireccion}</p>
            <ul className="pedido-items">
              {p.detalle.map((d) => (
                <li key={d.producto}><span>{d.cantidad} × {d.producto}</span><span>{soles(d.subtotal)}</span></li>
              ))}
            </ul>
            <footer>
              <small>{fechaHora(p.creadoEn)} · {p.metodoPago === 'YAPE' ? 'Yape' : 'Tarjeta'}</small>
              <strong>{soles(p.total)}</strong>
            </footer>
          </article>
        ))}

        {pedidos?.length > 0 && (
          <Button variant="link" className="p-0" onClick={() => setVersion((v) => v + 1)}>Actualizar</Button>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  )
}

export default MisPedidos
