import {
  Container,
  Dropdown,
  Nav,
  Navbar as BootstrapNavbar
} from 'react-bootstrap'
import { Link } from 'react-router-dom'

import {
  LuSearch,
  LuUserRound,
  LuShoppingBag,
  LuLayoutDashboard,
  LuLifeBuoy,
  LuLogOut
} from 'react-icons/lu'

import logo from '../../../assets/images/logo.webp'
import { useAuth } from '../../../context/AuthContext'
import { useCart } from '../../../context/CartContext'

const NOMBRE_ROL = {
  ADMIN: 'Administrador',
  STAFF: 'Personal de tienda',
  CLIENTE: 'Cliente'
}

// Primer nombre para el saludo; si el backend no envió el nombre, se usa el correo
function nombreCorto(user) {
  const nombre = (user?.nombre || '').trim()
  if (nombre) return nombre.split(/\s+/)[0]
  return (user?.email || 'Mi cuenta').split('@')[0]
}

function irABuscador() {
  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })
  setTimeout(() => document.getElementById('buscar-producto')?.focus(), 400)
}

function Navbar({ onOpenAuth, onMisPedidos }) {
  const { isAuthenticated, user, rol, logout } = useAuth()
  const { cantidadTotal, abrir } = useCart()

  return (
    <BootstrapNavbar
      expand="lg"
      className="lalucha-navbar"
    >
      <Container className="navbar-container">

        {/* ================= MARCA ================= */}
        <BootstrapNavbar.Brand
          href="#inicio"
          className="lalucha-brand"
        >
          <img
            src={logo}
            alt="La Lucha Sanguchería Criolla"
            className="navbar-logo-img"
          />

          <div className="navbar-brand-text">
            <span className="navbar-brand-title">
              LA LUCHA
            </span>

            <span className="navbar-brand-subtitle">
              SANGUCHERÍA CRIOLLA
            </span>
          </div>
        </BootstrapNavbar.Brand>

        {/* ================= RESPONSIVE ================= */}
        <BootstrapNavbar.Toggle
          aria-controls="lalucha-navbar"
          className="navbar-toggle"
        />

        <BootstrapNavbar.Collapse id="lalucha-navbar">

          {/* ================= MENÚ ================= */}
          <Nav className="navbar-menu mx-auto">
            <Nav.Link href="#inicio" className="navbar-link">Inicio</Nav.Link>
            <Nav.Link href="#catalogo" className="navbar-link">Menú</Nav.Link>
            <Nav.Link href="#promociones" className="navbar-link">Promociones</Nav.Link>
            <Nav.Link href="#nosotros" className="navbar-link">Nosotros</Nav.Link>
            <Nav.Link href="#contacto" className="navbar-link">Contacto</Nav.Link>
            <Nav.Link href="#ayuda" className="navbar-link">Ayuda</Nav.Link>
            <Nav.Link href="#soporte" className="navbar-link">Soporte</Nav.Link>
            {(rol === 'ADMIN' || rol === 'STAFF') && (
              <Nav.Link as={Link} to="/admin" className="navbar-link navbar-link-admin">
                <LuLayoutDashboard /> Panel
              </Nav.Link>
            )}
          </Nav>

          {/* ================= ACCIONES ================= */}
          <div className="navbar-actions">

            <button
              type="button"
              className="navbar-icon-button"
              aria-label="Buscar en la carta"
              onClick={irABuscador}
            >
              <LuSearch />
            </button>

            {isAuthenticated ? (
              <Dropdown align="end">
                <Dropdown.Toggle
                  as="button"
                  type="button"
                  className="navbar-login-button navbar-user-toggle"
                  id="menu-usuario"
                >
                  <LuUserRound className="navbar-user-icon" />
                  <span>Hola, {nombreCorto(user)}</span>
                </Dropdown.Toggle>

                <Dropdown.Menu className="navbar-user-menu">
                  <Dropdown.Header>
                    <strong>{user?.nombre || nombreCorto(user)}</strong>
                    <small>{user?.email}</small>
                    {NOMBRE_ROL[rol] && (
                      <span className="navbar-user-rol">{NOMBRE_ROL[rol]}</span>
                    )}
                  </Dropdown.Header>

                  <Dropdown.Divider />

                  {(rol === 'ADMIN' || rol === 'STAFF') && (
                    <Dropdown.Item as={Link} to="/admin">
                      <LuLayoutDashboard /> {rol === 'ADMIN' ? 'Panel de administración' : 'Pedidos de la tienda'}
                    </Dropdown.Item>
                  )}

                  {rol !== 'STAFF' && (
                    <Dropdown.Item as="button" type="button" onClick={onMisPedidos}>
                      <LuShoppingBag /> Mis pedidos
                    </Dropdown.Item>
                  )}

                  <Dropdown.Item href="#ayuda">
                    <LuLifeBuoy /> {rol === 'CLIENTE' ? 'Mis solicitudes' : 'Bandeja de solicitudes'}
                  </Dropdown.Item>

                  <Dropdown.Divider />

                  <Dropdown.Item as="button" type="button" onClick={logout}>
                    <LuLogOut /> Cerrar sesión
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            ) : (
              <button
                type="button"
                className="navbar-login-button"
                onClick={onOpenAuth}
              >
                <LuUserRound className="navbar-user-icon" />
                <span>Ingresar</span>
              </button>
            )}

            <button
              type="button"
              className="navbar-cart-button"
              aria-label={`Carrito: ${cantidadTotal} producto(s)`}
              onClick={abrir}
            >
              <LuShoppingBag />

              {cantidadTotal > 0 && (
                <span key={cantidadTotal} className="navbar-cart-count">
                  {cantidadTotal}
                </span>
              )}
            </button>

          </div>

        </BootstrapNavbar.Collapse>

      </Container>
    </BootstrapNavbar>
  )
}

export default Navbar
