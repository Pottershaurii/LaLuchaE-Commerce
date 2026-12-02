import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Form, Modal } from 'react-bootstrap'

import api from '../../services/api'
import { COLOR_ESTADO, SLA, formatearFecha, mensajeDeError } from './comun'

// Detalle de una solicitud: datos, respuesta, historial de estados, auditoría (ADMIN)
// y la encuesta de satisfacción cuando la solicitud ya fue resuelta.

function DetalleSolicitud({ id, ruta, onClose, onCambio }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [calificacion, setCalificacion] = useState(0)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let vigente = true
    api.get(`${ruta}/${id}`)
      .then(({ data }) => {
        if (vigente) setDatos(data)
      })
      .catch((e) => {
        if (vigente) setError(mensajeDeError(e, 'No se pudo cargar la solicitud.'))
      })
    return () => {
      vigente = false
    }
  }, [id, ruta])

  const enviarEncuesta = async () => {
    setEnviando(true)
    try {
      await api.post(`/cliente/solicitudes/${id}/encuesta`, { calificacion, comentario })
      const { data } = await api.get(`${ruta}/${id}`)
      setDatos(data)
      onCambio?.()
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo registrar la encuesta.'))
    } finally {
      setEnviando(false)
    }
  }

  const s = datos?.solicitud

  return (
    <Modal show onHide={onClose} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>{s ? `${s.codigo} · ${s.asunto}` : 'Solicitud'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        {!s && !error && <p className="text-muted mb-0">Cargando…</p>}
        {s && (
          <>
            <div className="solicitud-etiquetas mb-3">
              <Badge bg={COLOR_ESTADO[s.estado]}>{s.estado}</Badge>
              <Badge bg={SLA[s.estadoSla]?.color}>{SLA[s.estadoSla]?.texto}</Badge>
              <Badge bg="light" text="dark">{s.tipo} · Prioridad {s.prioridad}</Badge>
            </div>

            <dl className="solicitud-datos">
              <dt>Tipo</dt><dd>{s.tipoNombre}</dd>
              <dt>Solicitante</dt><dd>{s.solicitante}</dd>
              <dt>Registrada</dt><dd>{formatearFecha(s.fechaRegistro)}</dd>
              <dt>Primera respuesta hasta</dt><dd>{formatearFecha(s.venceRespuesta)}</dd>
              <dt>Solución hasta (SLA)</dt><dd>{formatearFecha(s.venceSla)}</dd>
              {s.numeroPedido && (<><dt>N.° de pedido</dt><dd>{s.numeroPedido}</dd></>)}
              {s.rolSolicitado && (<><dt>Rol solicitado</dt><dd>{s.rolSolicitado}</dd></>)}
              {s.area && (<><dt>Área</dt><dd>{s.area}</dd></>)}
              {s.supervisor && (<><dt>Supervisor</dt><dd>{s.supervisor}</dd></>)}
              {s.vigenciaDesde && (
                <><dt>Vigencia</dt><dd>{s.vigenciaDesde}{s.vigenciaHasta ? ` al ${s.vigenciaHasta}` : ' (sin fecha de fin)'}</dd></>
              )}
              {s.aprobador && (<><dt>Aprobó</dt><dd>{s.aprobador}</dd></>)}
              {s.ejecutor && (<><dt>Atendió</dt><dd>{s.ejecutor}</dd></>)}
            </dl>

            <p className="solicitud-texto">{s.detalle}</p>
            {s.respuesta && (
              <Alert variant={s.estado === 'RECHAZADA' ? 'danger' : 'success'}>
                <strong>Respuesta:</strong> {s.respuesta}
              </Alert>
            )}

            <h6 className="mt-4">Historial de estados</h6>
            <ol className="solicitud-historial">
              {datos.historial.map((h, i) => (
                <li key={i}>
                  <span className="fw-semibold">{h.estadoAnterior ? `${h.estadoAnterior} → ` : ''}{h.estadoNuevo}</span>
                  <span className="text-muted"> · {formatearFecha(h.fecha)} · {h.usuario}</span>
                  {h.comentario && <div className="incidentes-detalle">{h.comentario}</div>}
                </li>
              ))}
            </ol>

            {datos.auditoria?.length > 0 && (
              <>
                <h6 className="mt-4">Auditoría de accesos (SHA-256 encadenado)</h6>
                {datos.auditoria.map((a) => (
                  <div key={a.hash} className="solicitud-hash">
                    {a.rolAnterior} → {a.rolNuevo} · {formatearFecha(a.fecha)}
                    <code>{a.hash}</code>
                  </div>
                ))}
              </>
            )}

            {s.acciones.includes('ENCUESTA') && (
              <div className="solicitud-encuesta">
                <h6>¿Cómo te atendimos?</h6>
                <div className="solicitud-estrellas" role="radiogroup" aria-label="Calificación de 1 a 5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      size="sm"
                      variant={n <= calificacion ? 'warning' : 'outline-secondary'}
                      aria-label={`${n} de 5`}
                      onClick={() => setCalificacion(n)}
                    >
                      ★
                    </Button>
                  ))}
                </div>
                <Form.Control
                  as="textarea"
                  rows={2}
                  maxLength={300}
                  className="mt-2"
                  placeholder="Comentario opcional"
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                />
                <Button
                  className="btn-hero-primary mt-2"
                  disabled={!calificacion || enviando}
                  onClick={enviarEncuesta}
                >
                  {enviando ? 'Enviando…' : 'Enviar y cerrar solicitud'}
                </Button>
              </div>
            )}
            {s.calificacion && (
              <p className="mt-3 mb-0">
                Calificación del cliente: <strong>{s.calificacion}/5</strong>
                {s.comentarioEncuesta && ` · “${s.comentarioEncuesta}”`}
              </p>
            )}
          </>
        )}
      </Modal.Body>
    </Modal>
  )
}

export default DetalleSolicitud
