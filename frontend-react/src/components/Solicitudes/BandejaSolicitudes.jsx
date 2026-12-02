import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Form, Modal, Table } from 'react-bootstrap'

import api from '../../services/api'
import DetalleSolicitud from './DetalleSolicitud'
import { ACCION, COLOR_ESTADO, ESTADOS, SLA, formatearFecha, mensajeDeError } from './comun'
import '../../styles/incidentes.css'
import '../../styles/solicitudes.css'

// Bandeja del personal (STAFF: consultas; ADMIN: todas). Los botones que aparecen
// los decide el API según el rol y la segregación de funciones (campo "acciones").

const ACTUALIZAR_CADA_MS = 30000

function BandejaSolicitudes() {
  const [solicitudes, setSolicitudes] = useState([])
  const [estado, setEstado] = useState('')
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState(null)
  const [detalle, setDetalle] = useState(null)
  const [pendiente, setPendiente] = useState(null)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let vigente = true
    api.get('/admin/solicitudes', { params: estado ? { estado } : {} })
      .then(({ data }) => {
        if (vigente) setSolicitudes(data)
      })
      .catch((e) => {
        if (vigente) setAviso({ tipo: 'warning', texto: mensajeDeError(e, 'No se pudo cargar la bandeja.') })
      })
    return () => {
      vigente = false
    }
  }, [estado, version])

  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), ACTUALIZAR_CADA_MS)
    return () => clearInterval(intervalo)
  }, [])

  const abrirAccion = (solicitud, nuevoEstado) => {
    setComentario('')
    setPendiente({ solicitud, nuevoEstado })
  }

  const confirmar = async () => {
    const { solicitud, nuevoEstado } = pendiente
    setEnviando(true)
    try {
      const { data } = await api.patch(`/admin/solicitudes/${solicitud.id}/estado`, {
        estado: nuevoEstado,
        comentario
      })
      setAviso({ tipo: 'success', texto: `${data.codigo} pasó a ${data.estado}.` })
      setPendiente(null)
      setVersion((v) => v + 1)
    } catch (e) {
      setAviso({ tipo: 'danger', texto: mensajeDeError(e, 'No se pudo actualizar la solicitud.') })
      setPendiente(null)
    } finally {
      setEnviando(false)
    }
  }

  const esConsulta = pendiente?.solicitud.categoria === 'INFORMACION'
  const textoComentario = !pendiente
    ? ''
    : pendiente.nuevoEstado === 'RECHAZADA'
      ? 'Motivo del rechazo (obligatorio)'
      : pendiente.nuevoEstado === 'RESUELTA' && esConsulta
        ? 'Respuesta para el cliente (obligatoria)'
        : 'Comentario (opcional)'
  const comentarioObligatorio = pendiente?.nuevoEstado === 'RECHAZADA'
    || (pendiente?.nuevoEstado === 'RESUELTA' && esConsulta)

  return (
    <div className="incidentes-card">
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <h3 className="mb-0">Bandeja de solicitudes ({solicitudes.length})</h3>
        <div className="d-flex gap-2">
          <Form.Select
            size="sm"
            aria-label="Filtrar por estado"
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
          >
            <option value="">Todos los estados</option>
            {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
          </Form.Select>
          <Button variant="outline-secondary" size="sm" onClick={() => setVersion((v) => v + 1)}>
            Actualizar
          </Button>
        </div>
      </div>

      {aviso && (
        <Alert variant={aviso.tipo} dismissible onClose={() => setAviso(null)}>{aviso.texto}</Alert>
      )}

      {solicitudes.length === 0 ? (
        <p className="text-muted mb-0">No hay solicitudes en esta vista.</p>
      ) : (
        <Table responsive hover size="sm" className="incidentes-tabla mb-0">
          <thead>
            <tr>
              <th>Código</th>
              <th>Solicitud</th>
              <th>Estado</th>
              <th>SLA</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {solicitudes.map((s) => (
              <tr key={s.id} data-id={s.id}>
                <td className="fw-semibold text-nowrap">{s.codigo}</td>
                <td>
                  {s.asunto}
                  <div className="incidentes-detalle">{s.solicitante} · {formatearFecha(s.fechaRegistro)}</div>
                </td>
                <td><Badge bg={COLOR_ESTADO[s.estado]}>{s.estado}</Badge></td>
                <td className="text-nowrap">
                  <Badge bg={SLA[s.estadoSla]?.color}>{SLA[s.estadoSla]?.texto}</Badge>
                  <div className="incidentes-detalle">hasta {formatearFecha(s.venceSla)}</div>
                </td>
                <td>
                  <div className="d-flex flex-wrap gap-1">
                    <Button size="sm" variant="outline-secondary" onClick={() => setDetalle(s.id)}>Ver</Button>
                    {s.acciones.filter((a) => ACCION[a]).map((a) => (
                      <Button key={a} size="sm" variant={ACCION[a].variante} onClick={() => abrirAccion(s, a)}>
                        {a === 'RESUELTA' && s.categoria === 'ACCESO' ? 'Ejecutar' : ACCION[a].texto}
                      </Button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {detalle && (
        <DetalleSolicitud
          id={detalle}
          ruta="/admin/solicitudes"
          onClose={() => setDetalle(null)}
          onCambio={() => setVersion((v) => v + 1)}
        />
      )}

      <Modal show={pendiente !== null} onHide={() => setPendiente(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            {pendiente && `${ACCION[pendiente.nuevoEstado].texto} ${pendiente.solicitud.codigo}`}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">{pendiente?.solicitud.asunto}</p>
          {pendiente?.solicitud.categoria === 'ACCESO' && pendiente.nuevoEstado === 'RESUELTA' && (
            <Alert variant="info" className="py-2">
              Se asignará el rol {pendiente.solicitud.rolSolicitado} y quedará registrado en la auditoría de accesos.
            </Alert>
          )}
          <Form.Label htmlFor="comentario-solicitud">{textoComentario}</Form.Label>
          <Form.Control
            id="comentario-solicitud"
            as="textarea"
            rows={3}
            maxLength={1000}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setPendiente(null)}>Cancelar</Button>
          <Button
            className="btn-hero-primary"
            disabled={enviando || (comentarioObligatorio && !comentario.trim())}
            onClick={confirmar}
          >
            {enviando ? 'Guardando…' : 'Confirmar'}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default BandejaSolicitudes
