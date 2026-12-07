import { Col, Container, Row } from 'react-bootstrap'

import ProductCard from '../Navbar/ProductCard/ProductCard.jsx'

// Promociones del día: combos y productos con precio de oferta registrados en la carta
function Promociones({ productos, cargando }) {
  const promociones = productos.filter(
    (p) => p.esCombo || (p.precioOferta != null && p.precioOferta < p.precio)
  )

  return (
    <div className="seccion-tienda seccion-promociones py-5">
      <Container>
        <div className="seccion-encabezado">
          <span className="seccion-etiqueta">PROMOCIONES DEL DÍA</span>
          <h2>Combos para compartir</h2>
          <p>
            Tu sánguche favorito con su acompañamiento y bebida, a un precio especial.
          </p>
        </div>

        {!cargando && promociones.length === 0 && (
          <p className="text-center text-muted">Pronto publicaremos nuevas promociones.</p>
        )}

        <Row className="g-4 justify-content-center">
          {promociones.map((producto) => (
            <Col key={producto.id} xs={12} sm={6} lg={4} xl={3}>
              <ProductCard producto={producto} />
            </Col>
          ))}
        </Row>
      </Container>
    </div>
  )
}

export default Promociones
