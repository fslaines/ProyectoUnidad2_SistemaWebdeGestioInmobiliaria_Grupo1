import { Suspense, useEffect, useState, type CSSProperties } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { grupos, opcionesBarra } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { iniciales } from '../lib/formato'
import { EsqueletoTabla } from './Estados'
import { Icono } from './Icono'
import { LimiteErrores } from './LimiteErrores'
import { Marca } from './Marca'

const ETIQUETA_ROL = { propietario: 'Propietario', administrador: 'Administrador', asistente: 'Asistente' } as const

export function Layout() {
  const { sesion, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [plegado, setPlegado] = useState(() => localStorage.getItem('menu-plegado') === '1')
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)

  // En móvil el menú se cierra al cambiar de pantalla.
  useEffect(() => setMenuMovilAbierto(false), [location.pathname])

  useEffect(() => {
    if (!menuMovilAbierto) return
    const alTeclado = (evento: KeyboardEvent) => evento.key === 'Escape' && setMenuMovilAbierto(false)
    document.addEventListener('keydown', alTeclado)
    return () => document.removeEventListener('keydown', alTeclado)
  }, [menuMovilAbierto])

  function alternarPlegado() {
    setPlegado((actual) => {
      const nuevo = !actual
      localStorage.setItem('menu-plegado', nuevo ? '1' : '0')
      return nuevo
    })
  }

  function salir() {
    navigate('/login', { replace: true })
    cerrarSesion()
  }

  if (!sesion) return null

  return (
    <div className={`layout${plegado ? ' layout--plegado' : ''}${menuMovilAbierto ? ' layout--menu-abierto' : ''}`}>
      <a href="#contenido-principal" className="saltar-contenido">
        Saltar al contenido
      </a>

      <div className="fondo-vivo" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <header className="barra-movil">
        <Marca />
      </header>

      <aside className="barra-lateral" id="barra-lateral">
        <div className="barra-lateral__cabecera">
          <Marca className="barra-lateral__marca" />
          <button
            type="button"
            className="boton-icono barra-lateral__alternar"
            onClick={alternarPlegado}
            aria-label={plegado ? 'Expandir menú' : 'Plegar menú'}
            aria-expanded={!plegado}
            aria-controls="navegacion-principal"
          >
            <Icono nombre="menu" />
          </button>
          <button
            type="button"
            className="boton-icono barra-lateral__cerrar"
            onClick={() => setMenuMovilAbierto(false)}
            aria-label="Cerrar menú"
          >
            <Icono nombre="cerrar" />
          </button>
        </div>

        <nav id="navegacion-principal" aria-label="Módulos">
          {grupos.map((grupo) => {
            const opcionesVisibles = grupo.opciones.filter((opcion) => sesion.permisos[opcion.permiso])
            if (opcionesVisibles.length === 0) return null
            return (
              <div className="grupo-menu" key={grupo.nombre}>
                <span className="grupo-menu__titulo">{grupo.nombre}</span>
                {opcionesVisibles.map((opcion) => (
                  <NavLink
                    key={opcion.ruta}
                    to={opcion.ruta}
                    className="opcion-menu"
                    title={plegado ? opcion.etiqueta : undefined}
                  >
                    <span className="opcion-menu__icono" style={{ '--tono': `var(--tono-${opcion.icono})` } as CSSProperties}>
                      <Icono nombre={opcion.icono} tamano={17} />
                    </span>
                    <span className="opcion-menu__texto">{opcion.etiqueta}</span>
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>

        <div className="tarjeta-sesion">
          <span className="avatar" aria-hidden="true">
            {iniciales(sesion.nombre)}
          </span>
          <div className="tarjeta-sesion__datos">
            <strong title={sesion.nombre}>{sesion.nombre}</strong>
            <span>{ETIQUETA_ROL[sesion.rol] ?? sesion.rol}</span>
          </div>
          <button type="button" className="boton-icono" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión">
            <Icono nombre="salir" />
          </button>
        </div>
      </aside>

      {menuMovilAbierto && <div className="layout__velo" onClick={() => setMenuMovilAbierto(false)} aria-hidden="true" />}

      <main className="contenido" id="contenido-principal" tabIndex={-1}>
        <LimiteErrores key={location.pathname}>
          <Suspense fallback={<EsqueletoTabla columnas={4} />}>
            <Outlet />
          </Suspense>
        </LimiteErrores>
      </main>

      <nav className="barra-inferior" aria-label="Accesos rápidos">
        {opcionesBarra(sesion.permisos).map((opcion) => (
          <NavLink key={opcion.ruta} to={opcion.ruta}>
            <Icono nombre={opcion.icono} tamano={22} />
            <span>{opcion.corta ?? opcion.etiqueta}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => setMenuMovilAbierto(true)} aria-expanded={menuMovilAbierto} aria-controls="barra-lateral">
          <Icono nombre="menu" tamano={22} />
          <span>Menú</span>
        </button>
      </nav>
    </div>
  )
}
