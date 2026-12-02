import axios from 'axios'

export const api = axios.create({ baseURL: '/api' })

let alVencerSesion: (() => void) | null = null

export function registrarVencimientoSesion(fn: () => void) {
  alVencerSesion = fn
}

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('token')
      alVencerSesion?.()
    }
    return Promise.reject(error)
  },
)
