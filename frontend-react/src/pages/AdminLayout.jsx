import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import Categorias from './Categorias.jsx'
import ProductosAdmin from './ProductosAdmin.jsx'
import BandejaSolicitudes from '../components/Solicitudes/BandejaSolicitudes.jsx'
import PedidosAdmin from './PedidosAdmin.jsx'

function AdminLayout() {
  const { user, rol, logout } = useAuth()
  const esAdmin = rol === 'ADMIN'
  // El ADMIN entra a Productos; el personal de tienda (STAFF) entra directo a Pedidos
  const [seccion, setSeccion] = useState(esAdmin ? 'productos' : 'pedidos')
  const navigate = useNavigate()

  const salir = () => {
    logout()
    navigate('/')
  }

  const boton = (id, texto) => (
    <button
      onClick={() => setSeccion(id)}
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        background: seccion === id ? '#c45c26' : 'transparent',
        color: '#fff',
        border: 'none',
        padding: '0.75rem 1rem',
        marginBottom: '0.25rem',
        borderRadius: '6px',
        cursor: 'pointer',
        fontSize: '0.95rem'
      }}
    >
      {texto}
    </button>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <aside style={{
        width: '240px',
        background: '#1a1a1a',
        color: '#fff',
        padding: '1.5rem 1rem',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ marginBottom: '2rem', paddingLeft: '0.5rem' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>La Lucha</div>
          <div style={{ fontSize: '0.75rem', color: '#999' }}>{esAdmin ? 'Panel de administración' : 'Pedidos de la tienda'}</div>
        </div>
        <nav>
          {boton('pedidos', 'Pedidos')}
          {esAdmin && boton('productos', 'Productos')}
          {esAdmin && boton('categorias', 'Categorías')}
          {boton('solicitudes', 'Solicitudes')}
        </nav>
        <div style={{ marginTop: 'auto', paddingTop: '1.5rem', borderTop: '1px solid #333', fontSize: '0.85rem' }}>
          <div style={{ color: '#ccc', marginBottom: '0.75rem', paddingLeft: '0.5rem', wordBreak: 'break-all' }}>
            {user?.nombre || user?.email}
          </div>
          <Link to="/" style={{ display: 'block', color: '#e8b04e', padding: '0.5rem', textDecoration: 'none' }}>
            ← Volver a la tienda
          </Link>
          <button
            type="button"
            onClick={salir}
            style={{ background: 'transparent', border: 'none', color: '#ccc', padding: '0.5rem', cursor: 'pointer' }}
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main style={{ flex: 1, padding: '2rem', background: '#faf8f5' }}>
        {seccion === 'pedidos' && <PedidosAdmin />}
        {esAdmin && seccion === 'productos' && <ProductosAdmin />}
        {esAdmin && seccion === 'categorias' && <Categorias />}
        {seccion === 'solicitudes' && <BandejaSolicitudes />}
      </main>
    </div>
  )
}

export default AdminLayout