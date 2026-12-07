import axios from 'axios'
import { logoutUser } from './authService'

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:8080') + '/api',
  headers: {
    'Content-Type': 'application/json'
  }
})

// Inyecta automáticamente el token JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

// Token inválido o vencido: se cierra la sesión completa (token y usuario) y se avisa a la
// tienda para que vuelva a mostrar "Ingresar". Antes solo se borraba el token y la tienda
// seguía mostrando la sesión abierta, por eso todas las peticiones terminaban en 401.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('lalucha_user')) {
      logoutUser()
      window.dispatchEvent(new Event('lalucha:sesion-vencida'))
    }

    return Promise.reject(error)
  }
)

export default api