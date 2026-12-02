import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { grupos } from '../config/menu'
import { useAuth } from '../context/AuthContext'

export function Layout() {
  const { sesion, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const [plegado, setPlegado] = useState(() => localStorage.getItem('menu-plegado') === '1')

  function alternarPlegado() {
    setPlegado((actual) => {
      const nuevo = !actual
      localStorage.setItem('menu-plegado', nuevo ? '1' : '0')
      return nuevo
    })
  }

  function salir() {
    cerrarSesion()
    navigate('/login', { replace: true })
  }

  if (!sesion) return null

  return (
    <div className={`layout${plegado ? ' layout--plegado' : ''}`}>
      <aside className="barra-lateral">
        <button
          type="button"
          className="barra-lateral__alternar"
          onClick={alternarPlegado}
          aria-label="Plegar menú"
        >
          ☰
        </button>

        <nav>
          {grupos.map((grupo) => {
            const opcionesVisibles = grupo.opciones.filter((opcion) => sesion.permisos[opcion.permiso])
            if (opcionesVisibles.length === 0) return null
            return (
              <div className="grupo-menu" key={grupo.nombre}>
                <span className="grupo-menu__titulo">{grupo.nombre}</span>
                {opcionesVisibles.map((opcion) => (
                  <NavLink key={opcion.ruta} to={opcion.ruta} className="opcion-menu">
                    {opcion.etiqueta}
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>

        <div className="tarjeta-sesion">
          <strong>{sesion.nombre}</strong>
          <span>{sesion.rol}</span>
          <button type="button" onClick={salir}>
            Salir
          </button>
        </div>
      </aside>

      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
