import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth, type Permisos } from '../context/AuthContext'

interface Props {
  permiso?: keyof Permisos
}

export function RutaProtegida({ permiso }: Props) {
  const { sesion, cargando } = useAuth()
  const location = useLocation()

  if (cargando) {
    return (
      <div className="pantalla-cargando" role="status">
        Verificando sesión…
      </div>
    )
  }
  // Preserva el destino (con filtros) para volver a él después de iniciar sesión.
  if (!sesion) {
    return <Navigate to="/login" replace state={{ desde: `${location.pathname}${location.search}` }} />
  }
  if (permiso && !sesion.permisos[permiso]) return <Navigate to="/acceso-denegado" replace />

  return <Outlet />
}
