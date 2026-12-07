import { createContext, useContext, useEffect, useState } from 'react'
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

// Evento que dispara services/api.js cuando el backend responde 401
const EVENTO_SESION_VENCIDA = 'lalucha:sesion-vencida'

function leerToken() {
  try {
    const base64 = localStorage.getItem('token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

// El token es la fuente de verdad del rol: es lo que valida el backend en cada petición.
// Si el usuario guardado no coincide (por ejemplo, tras un cambio de rol), se corrige.
function sesionInicial() {
  if (!checkIsAuthenticated()) return null
  const payload = leerToken() || {}
  const guardado = getCurrentUser() || {}
  const user = {
    email: guardado.email || payload.sub || '',
    nombre: guardado.nombre || payload.nombre || '',
    rol: payload.rol || payload.role || guardado.rol || ''
  }
  localStorage.setItem('lalucha_user', JSON.stringify(user))
  return user
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(sesionInicial)
  const [avisoSesion, setAvisoSesion] = useState('')

  // Si el backend rechaza el token (vencido o inválido), la tienda vuelve a "Ingresar"
  useEffect(() => {
    const alVencer = () => {
      setUser(null)
      setAvisoSesion('Tu sesión ya no es válida. Vuelve a ingresar para continuar.')
    }
    window.addEventListener(EVENTO_SESION_VENCIDA, alVencer)
    return () => window.removeEventListener(EVENTO_SESION_VENCIDA, alVencer)
  }, [])

  // Cierra la sesión justo cuando vence el token, sin esperar a un error del backend
  useEffect(() => {
    if (!user) return undefined
    const exp = leerToken()?.exp
    if (!exp) return undefined
    const restante = exp * 1000 - Date.now()
    const temporizador = setTimeout(() => {
      logoutUser()
      window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA))
    }, Math.max(restante, 0))
    return () => clearTimeout(temporizador)
  }, [user])

  const login = async (correo, password) => {
    const data = await loginUser(correo, password)

    setAvisoSesion('')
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
        logout,
        avisoSesion,
        cerrarAviso: () => setAvisoSesion('')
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
