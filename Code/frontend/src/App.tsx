import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AccesoDenegado } from './components/AccesoDenegado'
import { Layout } from './components/Layout'
import { RutaProtegida } from './components/RutaProtegida'
import { rutaInicial } from './config/menu'
import { useAuth } from './context/AuthContext'
import { Ayuda } from './pages/Ayuda'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'

// Las pantallas internas (y recharts) se cargan al entrar: la landing y el login quedan livianos.
const Resumen = lazy(() => import('./pages/Resumen').then((m) => ({ default: m.Resumen })))
const Propiedades = lazy(() => import('./pages/Propiedades').then((m) => ({ default: m.Propiedades })))
const Contratos = lazy(() => import('./pages/Contratos').then((m) => ({ default: m.Contratos })))
const Inventario = lazy(() => import('./pages/Inventario').then((m) => ({ default: m.Inventario })))
const Movimientos = lazy(() => import('./pages/Movimientos').then((m) => ({ default: m.Movimientos })))
const Informes = lazy(() => import('./pages/Informes').then((m) => ({ default: m.Informes })))
const Reportes = lazy(() => import('./pages/Reportes').then((m) => ({ default: m.Reportes })))
const Cierre = lazy(() => import('./pages/Cierre').then((m) => ({ default: m.Cierre })))
const Estados = lazy(() => import('./pages/Estados').then((m) => ({ default: m.Estados })))
const UsuariosRoles = lazy(() => import('./pages/UsuariosRoles').then((m) => ({ default: m.UsuariosRoles })))

function Raiz() {
  const { sesion, cargando } = useAuth()

  // Sin sesión guardada la landing se muestra de inmediato (sin esperar a /auth/yo).
  if (!sesion && (!cargando || !sessionStorage.getItem('token'))) return <Landing />
  if (cargando || !sesion) {
    return (
      <div className="pantalla-cargando" role="status">
        Verificando sesión…
      </div>
    )
  }

  const ruta = rutaInicial(sesion)
  if (!ruta) {
    return (
      <div className="acceso-denegado">
        <h1>Sin módulos asignados</h1>
        <p>Tu rol no tiene permiso en ningún módulo todavía. Pide a un administrador que te asigne permisos.</p>
      </div>
    )
  }

  return <Navigate to={ruta} replace />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Raiz />} />
      <Route path="/login" element={<Login />} />
      <Route path="/ayuda" element={<Ayuda />} />
      <Route path="/acceso-denegado" element={<AccesoDenegado />} />

      <Route element={<RutaProtegida />}>
        <Route element={<Layout />}>
          <Route element={<RutaProtegida permiso="propiedades" />}>
            <Route path="/resumen" element={<Resumen />} />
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
            <Route path="/informes" element={<Informes />} />
          </Route>
          <Route element={<RutaProtegida permiso="reportes" />}>
            <Route path="/reportes" element={<Reportes />} />
          </Route>
          <Route element={<RutaProtegida permiso="cierre" />}>
            <Route path="/cierre" element={<Cierre />} />
          </Route>
          <Route element={<RutaProtegida permiso="catalogos" />}>
            <Route path="/estados" element={<Estados />} />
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
