import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Col, Container, Form, Row, Table } from 'react-bootstrap'

import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import BandejaSolicitudes from '../components/Solicitudes/BandejaSolicitudes'
import DetalleSolicitud from '../components/Solicitudes/DetalleSolicitud'
import {
  CATEGORIAS_CONSULTA,
  COLOR_ESTADO,
  SLA,
  formatearFecha,
  hoyIso,
  leerRol,
  mensajeDeError
} from '../components/Solicitudes/comun'
import '../styles/incidentes.css'
import '../styles/solicitudes.css'

// Centro de ayuda (sección #ayuda): gestión de solicitudes de servicio.
// Diseño de la Semana 10 llevado a código como mejora 3 del APF3.

const FORMULARIO_VACIO = {
  tipo: 'REQ-INFO-01',
  categoriaConsulta: '',
  numeroPedido: '',
  rolSolicitado: 'STAFF',
  area: '',
  supervisor: '',
  vigenciaDesde: '',
  vigenciaHasta: '',
  asunto: '',
  detalle: ''
}

const ACTUALIZAR_CADA_MS = 30000

function Solicitudes({ onLogin }) {
  const { isAuthenticated } = useAuth()

  const [catalogo, setCatalogo] = useState([])
  const [mias, setMias] = useState([])
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO)
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [errorCarga, setErrorCarga] = useState('')
  const [version, setVersion] = useState(0)
  const [detalle, setDetalle] = useState(null)
  const [hoy] = useState(hoyIso)

  const rol = isAuthenticated ? leerRol() : ''
  const esPersonal = rol === 'ROLE_ADMIN' || rol === 'ROLE_STAFF'
  const tipo = catalogo.find((t) => t.codigo === formulario.tipo)

  useEffect(() => {
    if (!isAuthenticated) return undefined
    let vigente = true
    Promise.all([api.get('/cliente/solicitudes/catalogo'), api.get('/cliente/solicitudes')])
      .then(([respuestaCatalogo, respuestaMias]) => {
        if (!vigente) return
        setCatalogo(respuestaCatalogo.data)
        setMias(respuestaMias.data)
        setErrorCarga('')
      })
      .catch(() => {
        if (vigente) setErrorCarga('No se pudo conectar con el centro de ayuda.')
      })
    return () => {
      vigente = false
    }
  }, [isAuthenticated, version])

  useEffect(() => {
    if (!isAuthenticated) return undefined
    const intervalo = setInterval(() => setVersion((v) => v + 1), ACTUALIZAR_CADA_MS)
    return () => clearInterval(intervalo)
  }, [isAuthenticated])

  const cambiarCampo = (e) => {
    const { name, value } = e.target
    setFormulario((actual) => ({ ...actual, [name]: value }))
  }

  const cambiarTipo = (e) => {
    setFormulario({ ...FORMULARIO_VACIO, tipo: e.target.value })
    setAviso(null)
  }

  const registrar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    setAviso(null)
    const datos = Object.fromEntries(
      Object.entries(formulario).map(([clave, valor]) => [clave, valor === '' ? null : valor])
    )
    try {
      const { data } = await api.post('/cliente/solicitudes', datos)
      setAviso({
        tipo: 'success',
        texto: `Solicitud ${data.codigo} registrada y ${data.estado.toLowerCase()}. `
          + `Te responderemos hasta el ${formatearFecha(data.venceRespuesta)} `
          + `y la solución está comprometida hasta el ${formatearFecha(data.venceSla)}.`
      })
      setFormulario({ ...FORMULARIO_VACIO, tipo: formulario.tipo })
      setVersion((v) => v + 1)
    } catch (error) {
      setAviso({ tipo: 'danger', texto: mensajeDeError(error, 'No se pudo registrar la solicitud.') })
    } finally {
      setEnviando(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="incidentes-section solicitudes-section">
        <Container>
          <div className="incidentes-encabezado">
            <h2>Centro de ayuda</h2>
            <p>Inicia sesión para hacer una consulta sobre tu pedido o seguir tus solicitudes.</p>
            <Button className="btn-hero-primary" onClick={onLogin}>Iniciar sesión</Button>
          </div>
        </Container>
      </div>
    )
  }

  return (
    <div className="incidentes-section solicitudes-section">
      <Container>
        <div className="incidentes-encabezado">
          <h2>Centro de ayuda</h2>
          <p>
            Registra una consulta o solicitud y síguela hasta su cierre. Cada tipo tiene un tiempo
            de respuesta comprometido en horas laborables (lunes a sábado, de 9:00 a 18:00).
          </p>
        </div>

        {errorCarga && <Alert variant="warning">{errorCarga}</Alert>}

        <Row className="g-4">
          <Col xs={12} lg={5}>
            <Form className="incidentes-card" onSubmit={registrar}>
              <h3>Nueva solicitud</h3>

              <Form.Group className="mb-3" controlId="solicitud-tipo">
                <Form.Label>¿Qué necesitas?</Form.Label>
                <Form.Select name="tipo" value={formulario.tipo} onChange={cambiarTipo}>
                  {catalogo.filter((t) => t.disponible).map((t) => (
                    <option key={t.codigo} value={t.codigo}>{t.nombre}</option>
                  ))}
                </Form.Select>
                {tipo && (
                  <Form.Text>
                    {tipo.codigo} · Prioridad {tipo.prioridad.toLowerCase()} · primera respuesta en {tipo.horasRespuesta} h
                    y solución en {tipo.horasSla} h laborables
                    {tipo.requiereAprobacion ? ' · requiere aprobación de un administrador' : ''}
                  </Form.Text>
                )}
              </Form.Group>

              {formulario.tipo === 'REQ-INFO-01' && (
                <Row className="g-2 mb-3">
                  <Col sm={7}>
                    <Form.Group controlId="solicitud-categoria">
                      <Form.Label>Tema</Form.Label>
                      <Form.Select name="categoriaConsulta" value={formulario.categoriaConsulta} onChange={cambiarCampo} required>
                        <option value="">Elige un tema</option>
                        {CATEGORIAS_CONSULTA.map((c) => <option key={c.valor} value={c.valor}>{c.texto}</option>)}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col sm={5}>
                    <Form.Group controlId="solicitud-pedido">
                      <Form.Label>N.° de pedido (opcional)</Form.Label>
                      <Form.Control name="numeroPedido" value={formulario.numeroPedido} onChange={cambiarCampo}
                        maxLength={30} pattern="[A-Za-z0-9\-]*" placeholder="Ej. 1045" />
                    </Form.Group>
                  </Col>
                </Row>
              )}

              {formulario.tipo === 'REQ-ACC-01' && (
                <Row className="g-2 mb-3">
                  <Col sm={6}>
                    <Form.Group controlId="solicitud-rol">
                      <Form.Label>Rol que necesitas</Form.Label>
                      <Form.Select name="rolSolicitado" value={formulario.rolSolicitado} onChange={cambiarCampo}>
                        <option value="STAFF">STAFF (atención)</option>
                        <option value="ADMIN">ADMIN (administración)</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col sm={6}>
                    <Form.Group controlId="solicitud-area">
                      <Form.Label>Área</Form.Label>
                      <Form.Control name="area" value={formulario.area} onChange={cambiarCampo} maxLength={40} required />
                    </Form.Group>
                  </Col>
                  <Col xs={12}>
                    <Form.Group controlId="solicitud-supervisor">
                      <Form.Label>Supervisor que respalda el acceso</Form.Label>
                      <Form.Control name="supervisor" value={formulario.supervisor} onChange={cambiarCampo} maxLength={120} required />
                    </Form.Group>
                  </Col>
                  <Col sm={6}>
                    <Form.Group controlId="solicitud-desde">
                      <Form.Label>Desde</Form.Label>
                      <Form.Control type="date" name="vigenciaDesde" min={hoy} value={formulario.vigenciaDesde} onChange={cambiarCampo} required />
                    </Form.Group>
                  </Col>
                  <Col sm={6}>
                    <Form.Group controlId="solicitud-hasta">
                      <Form.Label>Hasta (opcional)</Form.Label>
                      <Form.Control type="date" name="vigenciaHasta" min={formulario.vigenciaDesde || hoy} value={formulario.vigenciaHasta} onChange={cambiarCampo} />
                    </Form.Group>
                  </Col>
                </Row>
              )}

              {formulario.tipo === 'REQ-ACC-02' && (
                <Form.Group className="mb-3" controlId="solicitud-area-producto">
                  <Form.Label>Área que lo propone</Form.Label>
                  <Form.Control name="area" value={formulario.area} onChange={cambiarCampo} maxLength={40} placeholder="Ej. Cocina" />
                </Form.Group>
              )}

              <Form.Group className="mb-3" controlId="solicitud-asunto">
                <Form.Label>Asunto</Form.Label>
                <Form.Control name="asunto" value={formulario.asunto} onChange={cambiarCampo} maxLength={100} required
                  placeholder={formulario.tipo === 'REQ-ACC-02' ? 'Ej. Alta del combo Lechón familiar' : 'Resume tu solicitud en una línea'} />
              </Form.Group>

              <Form.Group className="mb-3" controlId="solicitud-detalle">
                <Form.Label>
                  {formulario.tipo === 'REQ-ACC-01' ? 'Justificación' : 'Detalle'}
                  <span className="text-muted ms-2 small">{formulario.detalle.length}/500</span>
                </Form.Label>
                <Form.Control as="textarea" rows={4} name="detalle" value={formulario.detalle} onChange={cambiarCampo}
                  maxLength={500} required />
              </Form.Group>

              <Button type="submit" className="btn-hero-primary w-100" disabled={enviando || catalogo.length === 0}>
                {enviando ? 'Registrando…' : 'Registrar solicitud'}
              </Button>

              {aviso && <Alert variant={aviso.tipo} className="mt-3 mb-0">{aviso.texto}</Alert>}
            </Form>
          </Col>

          <Col xs={12} lg={7}>
            <div className="incidentes-card">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h3 className="mb-0">Mis solicitudes ({mias.length})</h3>
                <Button variant="outline-secondary" size="sm" onClick={() => setVersion((v) => v + 1)}>
                  Actualizar
                </Button>
              </div>
              {mias.length === 0 ? (
                <p className="text-muted mb-0">Aún no registras solicitudes.</p>
              ) : (
                <Table responsive hover size="sm" className="incidentes-tabla mb-0">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Asunto</th>
                      <th>Estado</th>
                      <th>SLA</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {mias.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold text-nowrap">{s.codigo}</td>
                        <td>
                          {s.asunto}
                          <div className="incidentes-detalle">{formatearFecha(s.fechaRegistro)}</div>
                        </td>
                        <td><Badge bg={COLOR_ESTADO[s.estado]}>{s.estado}</Badge></td>
                        <td className="text-nowrap">
                          <Badge bg={SLA[s.estadoSla]?.color}>{SLA[s.estadoSla]?.texto}</Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant={s.acciones.includes('ENCUESTA') ? 'warning' : 'outline-secondary'}
                            onClick={() => setDetalle(s.id)}
                          >
                            {s.acciones.includes('ENCUESTA') ? 'Calificar' : 'Ver'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </Col>

          {esPersonal && (
            <Col xs={12}>
              <BandejaSolicitudes />
            </Col>
          )}
        </Row>
      </Container>

      {detalle && (
        <DetalleSolicitud
          id={detalle}
          ruta="/cliente/solicitudes"
          onClose={() => setDetalle(null)}
          onCambio={() => setVersion((v) => v + 1)}
        />
      )}
    </div>
  )
}

export default Solicitudes
