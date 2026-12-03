import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { grupos } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { EsqueletoTabla } from './Estados'
import { Icono } from './Icono'
import { LimiteErrores } from './LimiteErrores'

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

      <header className="barra-movil">
        <span className="barra-movil__marca">CasaControl</span>
        <button
          type="button"
          className="boton-icono"
          onClick={() => setMenuMovilAbierto((v) => !v)}
          aria-expanded={menuMovilAbierto}
          aria-controls="barra-lateral"
          aria-label={menuMovilAbierto ? 'Cerrar menú' : 'Abrir menú'}
        >
          <Icono nombre={menuMovilAbierto ? 'cerrar' : 'menu'} />
        </button>
      </header>

      <aside className="barra-lateral" id="barra-lateral">
        <div className="barra-lateral__cabecera">
          <span className="barra-lateral__marca">CasaControl</span>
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
                    <Icono nombre={opcion.icono} />
                    <span className="opcion-menu__texto">{opcion.etiqueta}</span>
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>

        <div className="tarjeta-sesion">
          <strong>{sesion.nombre}</strong>
          <span>{ETIQUETA_ROL[sesion.rol] ?? sesion.rol}</span>
          <button type="button" className="boton-secundario" onClick={salir} aria-label="Cerrar sesión">
            <Icono nombre="salir" />
            <span className="opcion-menu__texto">Salir</span>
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
    </div>
  )
}
