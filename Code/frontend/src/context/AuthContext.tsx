import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, registrarVencimientoSesion } from '../api/cliente'

export interface Permisos {
  propiedades: boolean
  contratos: boolean
  inventario: boolean
  movimientos: boolean
  informes: boolean
  reportes: boolean
  cierre: boolean
  usuarios: boolean
  catalogos: boolean
}

// Código del rol: 'administrador', 'propietario', 'asistente' o uno creado por el administrador.
export type Rol = string

export interface Sesion {
  id: string
  nombre: string
  rol: Rol
  rol_nombre: string
  permisos: Permisos
}

interface ValorAuthContext {
  sesion: Sesion | null
  cargando: boolean
  iniciarSesion: (email: string, clave: string, captcha: string) => Promise<Sesion>
  cerrarSesion: () => void
}

const AuthContext = createContext<ValorAuthContext | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    registrarVencimientoSesion(() => setSesion(null))

    async function cargarSesion() {
      const token = sessionStorage.getItem('token')
      if (!token) {
        setCargando(false)
        return
      }
      try {
        const { data } = await api.get<Sesion>('/auth/yo')
        setSesion(data)
      } catch {
        sessionStorage.removeItem('token')
        setSesion(null)
      } finally {
        setCargando(false)
      }
    }

    cargarSesion()
  }, [])

  async function iniciarSesion(email: string, clave: string, captcha: string) {
    const { data } = await api.post('/auth/login', { email, clave, captcha })
    sessionStorage.setItem('token', data.token)
    const nueva: Sesion = { id: data.id, nombre: data.nombre, rol: data.rol, rol_nombre: data.rol_nombre, permisos: data.permisos }
    setSesion(nueva)
    return nueva
  }

  function cerrarSesion() {
    sessionStorage.removeItem('token')
    setSesion(null)
  }

  return (
    <AuthContext.Provider value={{ sesion, cargando, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const contexto = useContext(AuthContext)
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return contexto
}
