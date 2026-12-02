import { Navigate, Route, Routes } from 'react-router-dom'
import { AccesoDenegado } from './components/AccesoDenegado'
import { Layout } from './components/Layout'
import { RutaProtegida } from './components/RutaProtegida'
import { grupos } from './config/menu'
import { useAuth } from './context/AuthContext'
import { Contratos } from './pages/Contratos'
import { Inventario } from './pages/Inventario'
import { Login } from './pages/Login'
import { Movimientos } from './pages/Movimientos'
import { Propiedades } from './pages/Propiedades'
import { UsuariosRoles } from './pages/UsuariosRoles'

function PaginaPendiente({ titulo }: { titulo: string }) {
  return (
    <div>
      <h1>{titulo}</h1>
      <p>Este módulo se construye en una fase siguiente del plan de desarrollo.</p>
    </div>
  )
}

function InicioSegunRol() {
  const { sesion } = useAuth()
  const primeraOpcion = grupos
    .flatMap((grupo) => grupo.opciones)
    .find((opcion) => sesion?.permisos[opcion.permiso])

  if (!primeraOpcion) {
    return (
      <div>
        <h1>Sin módulos asignados</h1>
        <p>Tu rol no tiene permiso en ningún módulo todavía. Pide a un administrador que te asigne permisos.</p>
      </div>
    )
  }

  return <Navigate to={primeraOpcion.ruta} replace />
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/acceso-denegado" element={<AccesoDenegado />} />

      <Route element={<RutaProtegida />}>
        <Route element={<Layout />}>
          <Route index element={<InicioSegunRol />} />

          <Route element={<RutaProtegida permiso="propiedades" />}>
            <Route path="/propiedades" element={<Propiedades />} />
          </Route>
          <Route element={<RutaProtegida permiso="contratos" />}>
            <Route path="/contratos" element={<Contratos />} />
          </Route>
          <Route element={<RutaProtegida permiso="inventario" />}>
            <Route path="/inventario" element={<Inventario />} />
          </Route>
          <Route element={<RutaProtegida permiso="movimientos" />}>
            <Route path="/movimientos" element={<Movimientos />} />
          </Route>
          <Route element={<RutaProtegida permiso="informes" />}>
            <Route path="/informes" element={<PaginaPendiente titulo="Informes" />} />
          </Route>
          <Route element={<RutaProtegida permiso="reportes" />}>
            <Route path="/reportes" element={<PaginaPendiente titulo="Reportes" />} />
          </Route>
          <Route element={<RutaProtegida permiso="cierre" />}>
            <Route path="/cierre" element={<PaginaPendiente titulo="Cierre de mes" />} />
          </Route>
          <Route element={<RutaProtegida permiso="usuarios" />}>
            <Route path="/usuarios" element={<UsuariosRoles />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
