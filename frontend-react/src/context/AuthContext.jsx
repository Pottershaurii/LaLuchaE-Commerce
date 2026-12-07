import { createContext, useContext, useState } from 'react'
import {
  loginUser,
  logoutUser,
  getCurrentUser,
  isAuthenticated as checkIsAuthenticated
} from '../services/authService'

const AuthContext = createContext(null)

// El rol llega como "ROLE_ADMIN" o "ADMIN" según la versión del backend;
// se normaliza para que el resto de la tienda compare siempre lo mismo.
function normalizarRol(rol) {
  return (rol || '').replace(/^ROLE_/, '')
}

// Si hay un token vigente pero no se guardaron los datos del usuario,
// se reconstruyen desde el propio token para no perder la sesión.
function usuarioDesdeToken() {
  try {
    const base64 = localStorage.getItem('token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    return { email: payload.sub || '', nombre: payload.nombre || '', rol: payload.rol || payload.role || '' }
  } catch {
    return { email: '', nombre: '', rol: '' }
  }
}

function sesionInicial() {
  if (!checkIsAuthenticated()) return null
  return getCurrentUser() || usuarioDesdeToken()
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(sesionInicial)

  const login = async (correo, password) => {
    const data = await loginUser(correo, password)

    setUser(data.user)

    return data
  }

  const logout = () => {
    logoutUser()
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: user !== null,
        user,
        rol: normalizarRol(user?.rol),
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// El hook vive junto al Provider a propósito; la regla de Fast Refresh solo
// aplica a archivos que exportan componentes.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth debe utilizarse dentro de AuthProvider'
    )
  }

  return context
}
