import { useEffect, useState } from 'react'
import { Button, Col, Container, Row, Toast, ToastContainer } from 'react-bootstrap'
import { Routes, Route, Navigate } from 'react-router-dom'
import AdminLayout from './pages/AdminLayout.jsx'

import {
  LuSandwich,
  LuUtensils,
  LuCupSoda,
  LuIceCreamCone
} from 'react-icons/lu'

import { PiDrop } from 'react-icons/pi'

import Navbar from './components/Navbar/Navbar/Navbar.jsx'
import Login from './pages/Login.jsx'
import RegisterForm from './components/Auth/RegisterForm.jsx'
import EmailVerificationNotice from './components/Auth/EmailVerificationNotice.jsx'
import Catalogo from './pages/Catalogo.jsx'
import Carrito from './components/Carrito/Carrito.jsx'
import Promociones from './components/Secciones/Promociones.jsx'
import Nosotros from './components/Secciones/Nosotros.jsx'
import Contacto from './components/Secciones/Contacto.jsx'
import { useProductos } from './hooks/useProductos.js'
import Incidentes from './pages/Incidentes.jsx'
import Solicitudes from './pages/Solicitudes.jsx'
import HeroCarrusel from './components/Hero/HeroCarrusel.jsx'
import Checkout from './components/Checkout/Checkout.jsx'
import MisPedidos from './components/Pedidos/MisPedidos.jsx'
import { useAuth } from './context/AuthContext.jsx'

// Accesos rápidos de la franja "Categorías"; los códigos son los de la tabla categorias
const CATEGORIAS_RAPIDAS = [
  { codigo: 'SANGUCHES', nombre: 'Sánguches', Icono: LuSandwich },
  { codigo: 'COMBOS', nombre: 'Combos', Icono: LuUtensils },
  { codigo: 'BEBIDAS', nombre: 'Bebidas', Icono: LuCupSoda },
  { codigo: 'EXTRAS', nombre: 'Extras', Icono: PiDrop },
  { codigo: 'POSTRES', nombre: 'Postres', Icono: LuIceCreamCone }
]

// El panel se abre con una sesión de administrador o de personal de tienda (el rol viene del token)
function RutaAdmin({ children }) {
  const { isAuthenticated, rol } = useAuth()
  if (!isAuthenticated || !['ADMIN', 'STAFF'].includes(rol)) return <Navigate to="/" replace />
  return children
}

// Las secciones informativas aparecen con un desvanecido suave al llegar a ellas con el scroll.
// La carta, el Centro de ayuda y Soporte quedan fuera: se ven siempre de inmediato.
function useAparecerAlDesplazar() {
  useEffect(() => {
    const secciones = document.querySelectorAll('#promociones, #nosotros, #contacto')
    if (!('IntersectionObserver' in window)) return undefined
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible')
          observador.unobserve(e.target)
        }
      })
    }, { threshold: 0.08 })
    secciones.forEach((s) => {
      s.classList.add('aparecer')
      observador.observe(s)
    })
    return () => observador.disconnect()
  }, [])
}

function App() {
  const [authView, setAuthView] = useState(null)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [categoria, setCategoria] = useState('TODOS')
  const { productos, cargando, error } = useProductos()
  const { avisoSesion, cerrarAviso } = useAuth()
  const [checkoutAbierto, setCheckoutAbierto] = useState(false)
  const [pedidosAbierto, setPedidosAbierto] = useState(false)
  useAparecerAlDesplazar()

  // Desde la franja de categorías: filtra la carta y baja hasta ella
  const elegirCategoria = (codigo) => {
    setCategoria(codigo)
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })
  }

  // =========================
  // ABRIR LOGIN
  // =========================

  const handleOpenAuth = () => {
    setAuthView('login')
    setRegisteredEmail('')
  }

  // =========================
  // CERRAR AUTENTICACIÓN
  // =========================

  const handleCloseAuth = () => {
    setAuthView(null)
    setRegisteredEmail('')
  }

  // =========================
  // ABRIR REGISTRO
  // =========================

  const handleOpenRegister = () => {
    setAuthView('register')
    setRegisteredEmail('')
  }

  // =========================
  // REGRESAR AL LOGIN
  // =========================

  const handleOpenLogin = () => {
    setAuthView('login')
  }

  // =========================
  // REGISTRO EXITOSO
  // =========================

  const handleRegisterSuccess = (email) => {
    setRegisteredEmail(email)
    setAuthView('verify')
  }

  // =========================
  // CORREO VERIFICADO
  // =========================

  const handleVerificationSuccess = () => {
    setAuthView('login')
  }

  return (
    <Routes>
      <Route path="/admin" element={
        <RutaAdmin>
          <AdminLayout />
        </RutaAdmin>
      } />
      <Route path="/*" element={
        <>
        
          {/* ================= NAVBAR ================= */}

          <Navbar onOpenAuth={handleOpenAuth} onMisPedidos={() => setPedidosAbierto(true)} />

          <main>
            {/* ================= HERO ================= */}

            <section id="inicio" className="hero-section">
              <Container>
                <Row className="align-items-center g-5">
                  <Col xs={12} lg={6}>
                    <span className="hero-badge">
                      ESPECIALIDAD LA LUCHA
                    </span>

                    <h1 className="hero-title">
                      SÁNGUCHES
                      <br />
                      CRIOLLOS
                    </h1>

                    <h2 className="hero-script">
                      Hechos como en casa
                    </h2>

                    <p className="hero-description">
                      Tradición criolla horneada diariamente, carnes jugosas
                      seleccionadas y la infaltable sarza criolla.
                    </p>

                    <div className="d-flex flex-wrap gap-3">
                      <Button
                        href="#catalogo"
                        className="btn-hero-primary"
                      >
                        Ver menú
                      </Button>

                      <Button
                        href="#promociones"
                        className="btn-hero-secondary"
                      >
                        Promociones del día
                      </Button>
                    </div>
                  </Col>

                  <Col xs={12} lg={6}>
                    <HeroCarrusel />
                  </Col>
                </Row>
              </Container>
            </section>

            {/* ================= CATEGORÍAS ================= */}

            <section className="categorias-section">
              <Container>
                <div className="categorias-header">
                  <h2>Categorías</h2>

                  <button type="button" className="categorias-ver-todas" onClick={() => elegirCategoria('TODOS')}>
                    Ver todas
                  </button>
                </div>

                <div className="categorias-list">
                  {CATEGORIAS_RAPIDAS.map(({ codigo, nombre, Icono }) => (
                    <button
                      key={codigo}
                      type="button"
                      className={`categoria-item ${categoria === codigo ? 'active' : ''}`}
                      aria-pressed={categoria === codigo}
                      onClick={() => elegirCategoria(codigo)}
                    >
                      <div className="categoria-icon">
                        <Icono />
                      </div>

                      <span>{nombre}</span>
                    </button>
                  ))}
                </div>
              </Container>
            </section>

            {/* ================= CATÁLOGO ================= */}

            <section id="catalogo">
              <Catalogo
                productos={productos}
                cargando={cargando}
                error={error}
                categoria={categoria}
                onCategoria={setCategoria}
              />
            </section>

            {/* ================= PROMOCIONES ================= */}

            <section id="promociones">
              <Promociones productos={productos} cargando={cargando} />
            </section>

            {/* ================= NOSOTROS ================= */}

            <section id="nosotros">
              <Nosotros />
            </section>

            {/* ================= CONTACTO ================= */}

            <section id="contacto">
              <Contacto />
            </section>

            {/* ================= CENTRO DE AYUDA: SOLICITUDES ================= */}

            <section id="ayuda">
              <Solicitudes onLogin={handleOpenAuth} />
            </section>

            {/* ================= SOPORTE: INCIDENTES ================= */}

            <section id="soporte">
              <Incidentes onLogin={handleOpenAuth} />
            </section>
          </main>

          <footer className="tienda-footer">
            <span>LA LUCHA SANGUCHERÍA CRIOLLA © 2026</span>
            <span>Sánguches criollos preparados al momento</span>
          </footer>

          {/* ================= CARRITO ================= */}

          <Carrito onLogin={handleOpenAuth} onCheckout={() => setCheckoutAbierto(true)} />

          {/* ================= CHECKOUT Y SEGUIMIENTO ================= */}

          {checkoutAbierto && (
            <Checkout
              onClose={() => setCheckoutAbierto(false)}
              onVerPedidos={() => { setCheckoutAbierto(false); setPedidosAbierto(true) }}
            />
          )}

          {pedidosAbierto && <MisPedidos onClose={() => setPedidosAbierto(false)} />}

          {/* ================= AVISO DE SESIÓN VENCIDA ================= */}

          <ToastContainer position="top-center" containerPosition="fixed" className="p-3 aviso-sesion">
            <Toast show={Boolean(avisoSesion)} onClose={cerrarAviso} delay={8000} autohide>
              <Toast.Header>
                <strong className="me-auto">Sesión</strong>
              </Toast.Header>
              <Toast.Body>
                {avisoSesion}{' '}
                <button type="button" className="aviso-sesion-ingresar" onClick={() => { cerrarAviso(); handleOpenAuth() }}>
                  Ingresar
                </button>
              </Toast.Body>
            </Toast>
          </ToastContainer>

          {/* ================= LOGIN ================= */}

          {authView === 'login' && (
            <Login
              onClose={handleCloseAuth}
              onRegister={handleOpenRegister}
            />
          )}

          {/* ================= REGISTRO ================= */}

          {authView === 'register' && (
            <div className="auth-overlay">
              <RegisterForm
                onSuccess={handleRegisterSuccess}
                onClose={handleCloseAuth}
                onLogin={handleOpenLogin}
              />
            </div>
          )}

          {/* ================= VERIFICACIÓN ================= */}

          {authView === 'verify' && registeredEmail && (
            <div className="auth-overlay">
              <div className="auth-verification-modal">
                <button
                  type="button"
                  className="auth-close-button"
                  onClick={handleCloseAuth}
                  aria-label="Cerrar verificación"
                >
                  ×
                </button>

                <EmailVerificationNotice
                  email={registeredEmail}
                  onVerified={handleVerificationSuccess}
                />
              </div>
            </div>
          )}
        </>
      
      } />
    </Routes>
  )

}

export default App
