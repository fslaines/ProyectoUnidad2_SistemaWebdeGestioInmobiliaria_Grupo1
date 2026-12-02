import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import type { Permisos, Rol } from '../context/AuthContext'
import { usePaginacion } from '../hooks/usePaginacion'

interface Usuario {
  id: string
  nombre: string
  email: string
  rol: Rol
  activo: boolean
  creado_en: string
}

type FilaPermisoRol = Permisos & { rol: Rol }

const CLAVES_PERMISO: (keyof Permisos)[] = [
  'propiedades', 'contratos', 'inventario', 'movimientos',
  'informes', 'reportes', 'cierre', 'usuarios', 'catalogos',
]

const ROLES: Rol[] = ['administrador', 'propietario', 'asistente']

const esquemaUsuario = z.object({
  nombre: z.string().min(1, 'El nombre es obligatorio'),
  email: z.string().email('Correo inválido'),
  rol: z.enum(['propietario', 'administrador', 'asistente']),
  activo: z.boolean(),
  clave: z.string().min(8, 'Mínimo 8 caracteres').optional().or(z.literal('')),
})

type FormularioUsuario = z.infer<typeof esquemaUsuario>

export function UsuariosRoles() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [permisosRol, setPermisosRol] = useState<FilaPermisoRol[]>([])
  const [cargando, setCargando] = useState(true)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [usuarioEdicion, setUsuarioEdicion] = useState<Usuario | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const { itemsPagina, pagina, totalPaginas, siguiente, anterior } = usePaginacion(usuarios, 8)

  async function cargarDatos() {
    setCargando(true)
    const [resUsuarios, resRoles] = await Promise.all([api.get<Usuario[]>('/usuarios'), api.get<FilaPermisoRol[]>('/roles')])
    setUsuarios(resUsuarios.data)
    setPermisosRol(resRoles.data)
    setCargando(false)
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormularioUsuario>({ resolver: zodResolver(esquemaUsuario) })

  function abrirCrear() {
    setUsuarioEdicion(null)
    setErrorFormulario(null)
    reset({ nombre: '', email: '', rol: 'propietario', activo: true, clave: '' })
    setModalAbierto(true)
  }

  function abrirEditar(usuario: Usuario) {
    setUsuarioEdicion(usuario)
    setErrorFormulario(null)
    reset({ nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, activo: usuario.activo, clave: '' })
    setModalAbierto(true)
  }

  async function guardar(datos: FormularioUsuario) {
    setErrorFormulario(null)
    try {
      if (usuarioEdicion) {
        const cambios: Record<string, unknown> = { nombre: datos.nombre, rol: datos.rol, activo: datos.activo }
        if (datos.clave) cambios.clave = datos.clave
        await api.put(`/usuarios/${usuarioEdicion.id}`, cambios)
      } else {
        await api.post('/usuarios', {
          nombre: datos.nombre,
          email: datos.email,
          clave: datos.clave,
          rol: datos.rol,
        })
      }
      setModalAbierto(false)
      await cargarDatos()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorFormulario(mensaje)
    }
  }

  async function cambiarPermiso(rol: Rol, clave: keyof Permisos, valor: boolean) {
    setPermisosRol((actual) => actual.map((fila) => (fila.rol === rol ? { ...fila, [clave]: valor } : fila)))
    try {
      await api.put(`/roles/${rol}`, { [clave]: valor })
    } catch {
      await cargarDatos()
    }
  }

  if (cargando) return <p>Cargando…</p>

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Usuarios y roles</h1>
        <button type="button" onClick={abrirCrear}>
          Nuevo usuario
        </button>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {itemsPagina.map((usuario) => (
              <tr key={usuario.id}>
                <td>{usuario.nombre}</td>
                <td>{usuario.email}</td>
                <td style={{ textTransform: 'capitalize' }}>{usuario.rol}</td>
                <td>
                  <span className={`etiqueta ${usuario.activo ? 'etiqueta--activo' : 'etiqueta--inactivo'}`}>
                    {usuario.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td>
                  <button type="button" className="boton-secundario" onClick={() => abrirEditar(usuario)}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="paginador">
          <button type="button" className="boton-secundario" onClick={anterior} disabled={pagina === 1}>
            Anterior
          </button>
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <button type="button" className="boton-secundario" onClick={siguiente} disabled={pagina === totalPaginas}>
            Siguiente
          </button>
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>Matriz de permisos por rol</h2>
      <div className="tabla-contenedor">
        <table className="tabla matriz-permisos">
          <thead>
            <tr>
              <th>Rol</th>
              {CLAVES_PERMISO.map((clave) => (
                <th key={clave}>{clave}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLES.map((rol) => {
              const fila = permisosRol.find((p) => p.rol === rol)
              if (!fila) return null
              return (
                <tr key={rol}>
                  <td>{rol}</td>
                  {CLAVES_PERMISO.map((clave) => (
                    <td key={clave}>
                      <input
                        type="checkbox"
                        checked={fila[clave]}
                        onChange={(evento) => cambiarPermiso(rol, clave, evento.target.checked)}
                      />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modalAbierto && (
        <div className="modal-fondo" onClick={() => setModalAbierto(false)}>
          <div className="modal" onClick={(evento) => evento.stopPropagation()}>
            <h2>{usuarioEdicion ? 'Editar usuario' : 'Nuevo usuario'}</h2>
            <form onSubmit={handleSubmit(guardar)} noValidate>
              <div className="campo">
                <label htmlFor="nombre">Nombre</label>
                <input id="nombre" {...register('nombre')} />
                {errors.nombre && <p className="campo-error">{errors.nombre.message}</p>}
              </div>

              <div className="campo">
                <label htmlFor="email">Correo</label>
                <input id="email" type="email" disabled={!!usuarioEdicion} {...register('email')} />
                {errors.email && <p className="campo-error">{errors.email.message}</p>}
              </div>

              <div className="campo">
                <label htmlFor="rol">Rol</label>
                <select id="rol" {...register('rol')}>
                  <option value="propietario">Propietario</option>
                  <option value="administrador">Administrador</option>
                  <option value="asistente">Asistente</option>
                </select>
              </div>

              {usuarioEdicion && (
                <div className="campo">
                  <label htmlFor="activo">
                    <input id="activo" type="checkbox" {...register('activo')} /> Activo
                  </label>
                </div>
              )}

              <div className="campo">
                <label htmlFor="clave">{usuarioEdicion ? 'Nueva clave (opcional)' : 'Clave'}</label>
                <input id="clave" type="password" {...register('clave')} />
                {errors.clave && <p className="campo-error">{errors.clave.message}</p>}
              </div>

              {errorFormulario && <p className="campo-error">{errorFormulario}</p>}

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setModalAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
