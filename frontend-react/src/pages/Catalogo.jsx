import { Alert, Col, Container, Form, Row, Spinner } from 'react-bootstrap'
import { LuSearch } from 'react-icons/lu'
import { useState } from 'react'

import ProductCard from '../components/Navbar/ProductCard/ProductCard.jsx'

// Quita tildes y mayúsculas para que "sanguche" encuentre "Sánguche"
const normalizar = (texto) =>
  (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Catalogo({ productos, cargando, error, categoria, onCategoria }) {
  const [busqueda, setBusqueda] = useState('')

  // Categorías presentes en la carta, en el orden definido en la base de datos
  const categorias = []
  productos.forEach((p) => {
    if (!categorias.some((c) => c.codigo === p.categoria.codigo)) categorias.push(p.categoria)
  })
  categorias.sort((a, b) => a.orden - b.orden)

  const termino = normalizar(busqueda.trim())
  const visibles = productos.filter((p) =>
    (categoria === 'TODOS' || p.categoria.codigo === categoria) &&
    (!termino || normalizar(`${p.nombre} ${p.descripcion}`).includes(termino))
  )
  const grupos = categorias
    .map((c) => ({ ...c, productos: visibles.filter((p) => p.categoria.codigo === c.codigo) }))
    .filter((g) => g.productos.length > 0)

  return (
    <div className="catalogo py-5">
      <Container>

        <div className="text-center mb-4">
          <p className="catalogo-subtitulo">
            LA LUCHA SANGUCHERÍA CRIOLLA
          </p>

          <h2 className="catalogo-titulo">Nuestra Carta</h2>

          <p>
            Sánguches criollos, combos, bebidas, extras y postres preparados al momento.
          </p>
        </div>

        <div className="catalogo-filtros">
          <div className="catalogo-chips" role="group" aria-label="Filtrar por categoría">
            {[{ codigo: 'TODOS', nombre: 'Todos' }, ...categorias].map((c) => (
              <button
                key={c.codigo}
                type="button"
                className={`btn ${categoria === c.codigo ? 'btn-lalucha' : 'btn-outline-secondary'}`}
                aria-pressed={categoria === c.codigo}
                onClick={() => onCategoria(c.codigo)}
              >
                {c.nombre}
              </button>
            ))}
          </div>

          <div className="catalogo-buscador">
            <LuSearch aria-hidden="true" />
            <Form.Control
              id="buscar-producto"
              type="search"
              placeholder="Buscar en la carta"
              aria-label="Buscar en la carta"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        {cargando && (
          <div className="text-center py-5">
            <Spinner animation="border" role="status" />
            <p className="mt-2">Cargando la carta...</p>
          </div>
        )}

        {error && <Alert variant="warning">{error}</Alert>}

        {!cargando && !error && grupos.length === 0 && (
          <p className="text-center text-muted py-4">
            No encontramos productos con esa búsqueda.
          </p>
        )}

        {grupos.map((grupo) => (
          <section key={grupo.codigo} className="catalogo-grupo" aria-labelledby={`cat-${grupo.codigo}`}>
            <h3 id={`cat-${grupo.codigo}`} className="catalogo-grupo-titulo">{grupo.nombre}</h3>

            <Row className="g-4">
              {grupo.productos.map((producto) => (
                <Col key={producto.id} xs={12} sm={6} lg={4} xl={3}>
                  <ProductCard producto={producto} />
                </Col>
              ))}
            </Row>
          </section>
        ))}

      </Container>
    </div>
  )
}

export default Catalogo
