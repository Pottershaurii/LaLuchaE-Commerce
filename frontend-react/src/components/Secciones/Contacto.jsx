import { Button, Col, Container, Row } from 'react-bootstrap'
import { LuClock, LuMessageCircleQuestion, LuWrench } from 'react-icons/lu'

// Canales de contacto que ofrece la propia tienda (sin datos inventados de dirección o teléfono)
function Contacto() {
  return (
    <div className="seccion-tienda seccion-contacto py-5">
      <Container>
        <div className="seccion-encabezado">
          <span className="seccion-etiqueta">CONTACTO</span>
          <h2>Estamos para ayudarte</h2>
          <p>Elige el canal que mejor se adapte a lo que necesitas.</p>
        </div>

        <Row className="g-4">
          <Col xs={12} md={4}>
            <div className="contacto-tarjeta">
              <LuMessageCircleQuestion className="contacto-icono" aria-hidden="true" />
              <h3>Consultas</h3>
              <p>
                Pregúntanos por ingredientes, alérgenos o tu pedido desde el Centro de ayuda.
                Te mostramos el plazo de respuesta al registrar tu consulta.
              </p>
              <Button className="btn-lalucha" href="#ayuda">Ir al Centro de ayuda</Button>
            </div>
          </Col>

          <Col xs={12} md={4}>
            <div className="contacto-tarjeta">
              <LuWrench className="contacto-icono" aria-hidden="true" />
              <h3>Problemas con la tienda</h3>
              <p>
                Si algo no funciona en la página, repórtalo en Soporte y nuestro equipo
                técnico le dará seguimiento con un número de ticket.
              </p>
              <Button className="btn-lalucha" href="#soporte">Reportar un problema</Button>
            </div>
          </Col>

          <Col xs={12} md={4}>
            <div className="contacto-tarjeta">
              <LuClock className="contacto-icono" aria-hidden="true" />
              <h3>Horario de atención</h3>
              <p>
                Atendemos las consultas de lunes a sábado, de 9:00 a 18:00.
                Los plazos de respuesta se cuentan dentro de ese horario.
              </p>
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default Contacto
