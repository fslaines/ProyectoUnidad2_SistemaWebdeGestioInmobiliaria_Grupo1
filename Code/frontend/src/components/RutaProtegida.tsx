import { Navigate, Outlet } from 'react-router-dom'
import { useAuth, type Permisos } from '../context/AuthContext'

interface Props {
  permiso?: keyof Permisos
}

export function RutaProtegida({ permiso }: Props) {
  const { sesion, cargando } = useAuth()

  if (cargando) return <div className="pantalla-cargando">Cargando…</div>
  if (!sesion) return <Navigate to="/login" replace />
  if (permiso && !sesion.permisos[permiso]) return <Navigate to="/acceso-denegado" replace />

  return <Outlet />
}
