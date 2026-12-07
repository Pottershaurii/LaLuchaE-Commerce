import { useState } from 'react'
import { Button, Col, Container, Row } from 'react-bootstrap'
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

import heroImg from './assets/images/hero-sanguche.webp'

// Accesos rápidos de la franja "Categorías"; los códigos son los de la tabla categorias
const CATEGORIAS_RAPIDAS = [
  { codigo: 'SANGUCHES', nombre: 'Sánguches', Icono: LuSandwich },
  { codigo: 'COMBOS', nombre: 'Combos', Icono: LuUtensils },
  { codigo: 'BEBIDAS', nombre: 'Bebidas', Icono: LuCupSoda },
  { codigo: 'EXTRAS', nombre: 'Extras', Icono: PiDrop },
  { codigo: 'POSTRES', nombre: 'Postres', Icono: LuIceCreamCone }
]

// Lee el rol del JWT guardado (viene en base64url) y descarta sesiones vencidas.
// Va fuera del componente: Date.now() no puede llamarse durante el render (react-hooks/purity).
function esSesionAdmin() {
  const token = localStorage.getItem('token')
  if (!token) return false
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    if (payload.exp && payload.exp * 1000 < Date.now()) return false
    const rol = payload.rol || payload.role
    return rol === 'ADMIN' || rol === 'ROLE_ADMIN'
  } catch {
    return false
  }
}

function RutaAdmin({ children }) {
  if (!esSesionAdmin()) return <Navigate to="/" replace />
  return children
}

function App() {
  const [authView, setAuthView] = useState(null)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [categoria, setCategoria] = useState('TODOS')
  const { productos, cargando, error } = useProductos()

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

          <Navbar onOpenAuth={handleOpenAuth} />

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
                    <div className="hero-image-container">
                      <img
                        src={heroImg}
                        alt="Sánguche criollo La Lucha"
                        className="hero-image"
                      />

                      <button
                        type="button"
                        className="hero-arrow hero-arrow-left"
                        aria-label="Imagen anterior"
                      >
                        ‹
                      </button>

                      <button
                        type="button"
                        className="hero-arrow hero-arrow-right"
                        aria-label="Imagen siguiente"
                      >
                        ›
                      </button>
                    </div>

                    <div className="hero-dots">
                      <span className="hero-dot active"></span>
                      <span className="hero-dot"></span>
                      <span className="hero-dot"></span>
                    </div>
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

          <Carrito onLogin={handleOpenAuth} />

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
