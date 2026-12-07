import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Form, Modal, Table } from 'react-bootstrap'

import api from '../services/api'
import {
  COLOR_ESTADO,
  NOMBRE_ESTADO,
  fechaHora,
  hora,
  mensajeDeError,
  soles
} from '../components/Checkout/pago'

const ACTUALIZAR_CADA_MS = 20000

const SEDES = [
  { codigo: '', nombre: 'Todas las sedes' },
  { codigo: 'LIM-SALAVERRY', nombre: 'Lima - Real Plaza Salaverry' },
  { codigo: 'AQP-MERCADERES', nombre: 'Arequipa - Calle Mercaderes' }
]

const FILTROS = [
  { codigo: 'ACTIVOS', nombre: 'Por atender' },
  { codigo: 'ENTREGADO', nombre: 'Entregados' },
  { codigo: 'CANCELADO', nombre: 'Cancelados' },
  { codigo: 'TODOS', nombre: 'Todos' }
]

// Botón principal según el estado actual: el personal avanza el pedido paso a paso
const SIGUIENTE = {
  PAGADO: { estado: 'EN_PREPARACION', texto: 'Empezar a preparar', variante: 'warning' },
  EN_PREPARACION: { estado: 'LISTO', texto: 'Marcar listo y avisar', variante: 'success' },
  LISTO: { estado: 'ENTREGADO', texto: 'Entregar (pedir código)', variante: 'primary' }
}

// Bandeja de pedidos por sede para el personal (STAFF o ADMIN)
function PedidosAdmin() {
  const [sede, setSede] = useState('')
  const [filtro, setFiltro] = useState('ACTIVOS')
  const [pedidos, setPedidos] = useState([])
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [version, setVersion] = useState(0)
  const [dialogo, setDialogo] = useState(null)
  const [valor, setValor] = useState('')
  const [errorDialogo, setErrorDialogo] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let vigente = true
    api.get('/admin/pedidos', { params: { sede: sede || undefined, estado: filtro } })
      .then(({ data }) => {
        if (!vigente) return
        setPedidos(data)
        setError('')
      })
      .catch((e) => {
        if (vigente) setError(mensajeDeError(e, 'No se pudo cargar la bandeja de pedidos.'))
      })
    return () => {
      vigente = false
    }
  }, [sede, filtro, version])

  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), ACTUALIZAR_CADA_MS)
    return () => clearInterval(intervalo)
  }, [])

  const cambiar = async (pedido, cambio) => {
    setEnviando(true)
    try {
      const { data } = await api.patch(`/admin/pedidos/${pedido.id}/estado`, cambio)
      setAviso(`${data.codigo}: ${NOMBRE_ESTADO[data.estado]}.`)
      setDialogo(null)
      setVersion((v) => v + 1)
      return true
    } catch (e) {
      const mensaje = mensajeDeError(e, 'No se pudo actualizar el pedido.')
      if (dialogo) setErrorDialogo(mensaje)
      else setError(mensaje)
      return false
    } finally {
      setEnviando(false)
    }
  }

  const avanzar = (pedido) => {
    const siguiente = SIGUIENTE[pedido.estado]
    if (siguiente.estado === 'ENTREGADO') {
      abrirDialogo('ENTREGAR', pedido)
      return
    }
    cambiar(pedido, { estado: siguiente.estado })
  }

  const abrirDialogo = (tipo, pedido) => {
    setDialogo({ tipo, pedido })
    setValor('')
    setErrorDialogo('')
  }

  const confirmarDialogo = (e) => {
    e.preventDefault()
    const { tipo, pedido } = dialogo
    if (tipo === 'ENTREGAR') {
      cambiar(pedido, { estado: 'ENTREGADO', codigoRecojo: valor.trim() })
    } else {
      if (valor.trim().length < 5) {
        setErrorDialogo('Escribe el motivo; el cliente lo recibirá por correo.')
        return
      }
      cambiar(pedido, { estado: 'CANCELADO', comentario: valor.trim() })
    }
  }

  const contar = (estado) => pedidos.filter((p) => p.estado === estado).length

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <h2 style={{ margin: 0 }}>Pedidos en tienda</h2>
          <small className="text-muted">Se actualiza solo cada 20 segundos. Atiende de arriba hacia abajo (el más antiguo primero).</small>
        </div>
        <div className="d-flex gap-2">
          <Form.Select size="sm" aria-label="Sede" value={sede} onChange={(e) => setSede(e.target.value)}>
            {SEDES.map((s) => <option key={s.codigo} value={s.codigo}>{s.nombre}</option>)}
          </Form.Select>
          <Form.Select size="sm" aria-label="Estado" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            {FILTROS.map((f) => <option key={f.codigo} value={f.codigo}>{f.nombre}</option>)}
          </Form.Select>
        </div>
      </div>

      {filtro === 'ACTIVOS' && (
        <div className="d-flex flex-wrap gap-2 mb-3">
          {['PAGADO', 'EN_PREPARACION', 'LISTO'].map((estado) => (
            <Badge key={estado} bg={COLOR_ESTADO[estado]} className="p-2">
              {NOMBRE_ESTADO[estado]}: {contar(estado)}
            </Badge>
          ))}
        </div>
      )}

      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
      {aviso && <Alert variant="success" dismissible onClose={() => setAviso('')}>{aviso}</Alert>}

      {pedidos.length === 0 ? (
        <p className="text-muted">No hay pedidos en esta vista.</p>
      ) : (
        <Table responsive hover size="sm" className="bg-white">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th>Detalle</th>
              <th>Sede</th>
              <th>Total</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.codigo}</strong>
                  <div><small>{fechaHora(p.creadoEn)}</small></div>
                  {['PAGADO', 'EN_PREPARACION'].includes(p.estado) && (
                    <div><small>Prometido: {hora(p.recojoEstimado)}</small></div>
                  )}
                </td>
                <td>
                  {p.cliente}
                  <div><small>{p.clienteTelefono || p.clienteEmail}</small></div>
                </td>
                <td>
                  {p.detalle.map((d) => <div key={d.producto}><small>{d.cantidad} × {d.producto}</small></div>)}
                  {p.notas && <div><small><em>Nota: {p.notas}</em></small></div>}
                </td>
                <td><small>{p.sedeNombre}</small></td>
                <td>
                  {soles(p.total)}
                  <div><small>{p.referenciaPago}</small></div>
                </td>
                <td>
                  <Badge bg={COLOR_ESTADO[p.estado] || 'secondary'}>{NOMBRE_ESTADO[p.estado]}</Badge>
                  {p.motivoCancelacion && <div><small>{p.motivoCancelacion}</small></div>}
                </td>
                <td className="text-nowrap">
                  {SIGUIENTE[p.estado] && (
                    <Button size="sm" variant={SIGUIENTE[p.estado].variante} disabled={enviando}
                      onClick={() => avanzar(p)}>
                      {SIGUIENTE[p.estado].texto}
                    </Button>
                  )}{' '}
                  {p.siguientesEstados.includes('CANCELADO') && (
                    <Button size="sm" variant="outline-danger" disabled={enviando}
                      onClick={() => abrirDialogo('CANCELAR', p)}>
                      Cancelar
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal show={dialogo !== null} onHide={() => setDialogo(null)} centered>
        <Form onSubmit={confirmarDialogo}>
          <Modal.Header closeButton>
            <Modal.Title>
              {dialogo?.tipo === 'ENTREGAR' ? `Entregar ${dialogo?.pedido.codigo}` : `Cancelar ${dialogo?.pedido.codigo}`}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {dialogo?.tipo === 'ENTREGAR' ? (
              <Form.Group controlId="codigo-recojo">
                <Form.Label>Pídele al cliente su código de recojo (4 dígitos)</Form.Label>
                <Form.Control autoFocus inputMode="numeric" maxLength={4} value={valor}
                  onChange={(e) => { setValor(e.target.value.replace(/\D/g, '')); setErrorDialogo('') }} />
              </Form.Group>
            ) : (
              <Form.Group controlId="motivo-cancelacion">
                <Form.Label>Motivo de la cancelación (se envía al cliente)</Form.Label>
                <Form.Control as="textarea" rows={3} autoFocus maxLength={255} value={valor}
                  onChange={(e) => { setValor(e.target.value); setErrorDialogo('') }} />
                <Form.Text>El pago quedará marcado como reembolsado.</Form.Text>
              </Form.Group>
            )}
            {errorDialogo && <Alert variant="danger" className="mt-3 mb-0">{errorDialogo}</Alert>}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setDialogo(null)}>Volver</Button>
            <Button type="submit" variant={dialogo?.tipo === 'ENTREGAR' ? 'primary' : 'danger'}
              disabled={enviando || (dialogo?.tipo === 'ENTREGAR' && valor.length !== 4)}>
              {dialogo?.tipo === 'ENTREGAR' ? 'Confirmar entrega' : 'Cancelar pedido'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  )
}

export default PedidosAdmin
