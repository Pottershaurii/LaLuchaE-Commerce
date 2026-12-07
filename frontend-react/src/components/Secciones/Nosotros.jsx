import { Col, Container, Row } from 'react-bootstrap'
import { LuChefHat, LuFlame, LuHeartHandshake } from 'react-icons/lu'

import imagenLocal from '../../assets/images/la-lucha.webp'

const PILARES = [
  {
    icono: <LuFlame />,
    titulo: 'Preparado al momento',
    texto: 'Chicharrón, lechón y pavo cocidos a diario y servidos recién hechos.'
  },
  {
    icono: <LuChefHat />,
    titulo: 'Receta criolla',
    texto: 'Pan crocante, carnes jugosas y la infaltable sarza criolla de la casa.'
  },
  {
    icono: <LuHeartHandshake />,
    titulo: 'Atención cercana',
    texto: 'Respondemos tus consultas desde el Centro de ayuda con tiempos de atención definidos.'
  }
]

function Nosotros() {
  return (
    <div className="seccion-tienda seccion-nosotros py-5">
      <Container>
        <Row className="align-items-center g-5">
          <Col xs={12} lg={6}>
            <img
              src={imagenLocal}
              alt="Sánguche criollo de La Lucha"
              className="nosotros-imagen"
              loading="lazy"
            />
          </Col>

          <Col xs={12} lg={6}>
            <span className="seccion-etiqueta">NOSOTROS</span>
            <h2>Sabor que nos une</h2>
            <p>
              La Lucha Sanguchería Criolla es un negocio arequipeño con una propuesta clara:
              sánguches criollos de chicharrón, lechón y pavo preparados al momento. Esta tienda
              en línea nace para que puedas conocer nuestra carta, armar tu pedido y comunicarte
              con nosotros sin intermediarios.
            </p>

            <div className="nosotros-pilares">
              {PILARES.map((pilar) => (
                <div key={pilar.titulo} className="nosotros-pilar">
                  <div className="nosotros-pilar-icono" aria-hidden="true">{pilar.icono}</div>
                  <div>
                    <h3>{pilar.titulo}</h3>
                    <p>{pilar.texto}</p>
                  </div>
                </div>
              ))}
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  )
}

export default Nosotros
