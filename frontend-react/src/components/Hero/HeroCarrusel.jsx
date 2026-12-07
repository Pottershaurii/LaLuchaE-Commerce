import { useEffect, useState } from 'react'

import heroSanguche from '../../assets/images/hero-sanguche.webp'
import chicharron from '../../assets/images/chicharron.webp'
import asado from '../../assets/images/asado.webp'
import lechon from '../../assets/images/lechon.webp'

// Fotos del carrusel de la portada; "posicion" ajusta el encuadre de cada foto
const DIAPOSITIVAS = [
  { src: heroSanguche, alt: 'Sánguche criollo La Lucha', titulo: 'Sánguche La Lucha', posicion: 'center 60%' },
  { src: chicharron, alt: 'Sánguche de chicharrón con sarza criolla', titulo: 'Chicharrón con camote', posicion: 'center 55%' },
  { src: asado, alt: 'Sánguche de asado de res', titulo: 'Asado de res al jugo', posicion: 'center 55%' },
  { src: lechon, alt: 'Sánguche de lechón', titulo: 'Lechón al horno', posicion: 'center 50%' }
]

const INTERVALO_MS = 5000

function HeroCarrusel() {
  const [actual, setActual] = useState(0)
  const [pausado, setPausado] = useState(false)

  const total = DIAPOSITIVAS.length
  const ir = (indice) => setActual((indice + total) % total)

  // Avance automático; se detiene mientras el cursor o el foco están sobre el carrusel
  useEffect(() => {
    if (pausado) return undefined
    const temporizador = setTimeout(() => setActual((i) => (i + 1) % total), INTERVALO_MS)
    return () => clearTimeout(temporizador)
  }, [actual, pausado, total])

  return (
    <div
      className="hero-carrusel"
      role="region"
      aria-roledescription="carrusel"
      aria-label="Especialidades de la casa"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className="hero-image-container">
        <div className="hero-slides">
          {DIAPOSITIVAS.map((d, i) => (
            <figure
              key={d.titulo}
              className={`hero-slide ${i === actual ? 'is-activa' : ''}`}
              aria-hidden={i !== actual}
            >
              <img src={d.src} alt={d.alt} style={{ objectPosition: d.posicion }} />
              <figcaption>{d.titulo}</figcaption>
            </figure>
          ))}
        </div>

        <button
          type="button"
          className="hero-arrow hero-arrow-left"
          aria-label="Imagen anterior"
          onClick={() => ir(actual - 1)}
        >
          ‹
        </button>

        <button
          type="button"
          className="hero-arrow hero-arrow-right"
          aria-label="Imagen siguiente"
          onClick={() => ir(actual + 1)}
        >
          ›
        </button>
      </div>

      <div className="hero-dots">
        {DIAPOSITIVAS.map((d, i) => (
          <button
            key={d.titulo}
            type="button"
            className={`hero-dot ${i === actual ? 'active' : ''}`}
            aria-label={`Ver ${d.titulo}`}
            aria-current={i === actual}
            onClick={() => ir(i)}
          />
        ))}
      </div>
    </div>
  )
}

export default HeroCarrusel
