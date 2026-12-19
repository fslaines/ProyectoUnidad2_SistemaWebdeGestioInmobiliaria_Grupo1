import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Dialogo } from '../components/Dialogo'
import { DialogoNuevoRol } from '../components/DialogoNuevoRol'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio } from '../components/Estados'
import { Icono } from '../components/Icono'
import { useAuth, type Permisos, type Rol } from '../context/AuthContext'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { mensajeError } from '../lib/formato'

interface Usuario {
  id: string
  nombre: string
  email: string
  rol: Rol
  rol_nombre: string
  activo: boolean
}

type FilaPermisoRol = Permisos & { rol: Rol; etiqueta: string }

const PERMISOS: { clave: keyof Permisos; etiqueta: string }[] = [
  { clave: 'propiedades', etiqueta: 'Propiedades' },
  { clave: 'contratos', etiqueta: 'Contratos' },
  { clave: 'inventario', etiqueta: 'Inventario' },
  { clave: 'movimientos', etiqueta: 'Ingresos y egresos' },
  { clave: 'informes', etiqueta: 'Informes' },
  { clave: 'reportes', etiqueta: 'Reportes' },
  { clave: 'cierre', etiqueta: 'Cierre de mes' },
  { clave: 'usuarios', etiqueta: 'Usuarios' },
  { clave: 'catalogos', etiqueta: 'Catálogos' },
]

const esquemaUsuario = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
  email: z.string().trim().email('Revisa el correo electrónico'),
  rol: z.string().min(1, 'Elige un rol'),
  activo: z.boolean(),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').optional().or(z.literal('')),
})
type FormularioUsuario = z.infer<typeof esquemaUsuario>

export function UsuariosRoles() {
  const { sesion } = useAuth()
  const consulta = useConsulta(async () => {
    const [resUsuarios, resRoles] = await Promise.all([api.get<Usuario[]>('/usuarios'), api.get<FilaPermisoRol[]>('/roles')])
    return { usuarios: resUsuarios.data, roles: resRoles.data }
  }, [])
  const usuarios = consulta.datos?.usuarios ?? []
  const [permisosLocales, setPermisosLocales] = useState<FilaPermisoRol[] | null>(null)
  const permisosRol = permisosLocales ?? consulta.datos?.roles ?? []
  const etiquetaRol = (rol: Rol) => permisosRol.find((r) => r.rol === rol)?.etiqueta ?? rol

  const { mensaje: confirmacion, confirmar } = useConfirmacion()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [modalRolAbierto, setModalRolAbierto] = useState(false)
  const [usuarioEdicion, setUsuarioEdicion] = useState<Usuario | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [verClave, setVerClave] = useState(false)
  const [errorPermiso, setErrorPermiso] = useState<string | null>(null)
  const [guardandoPermiso, setGuardandoPermiso] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormularioUsuario>({ resolver: zodResolver(esquemaUsuario) })
  const activoMarcado = watch('activo')

  function abrirCrear() {
    setUsuarioEdicion(null)
    setVerClave(false)
    setErrorFormulario(null)
    reset({ nombre: '', email: '', rol: 'asistente', activo: true, clave: '' })
    setModalAbierto(true)
  }

  function abrirEditar(usuario: Usuario) {
    setUsuarioEdicion(usuario)
    setVerClave(false)
    setErrorFormulario(null)
    reset({ nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, activo: usuario.activo, clave: '' })
    setModalAbierto(true)
  }

  async function guardar(datos: FormularioUsuario) {
    setErrorFormulario(null)
    if (!usuarioEdicion && !datos.clave) {
      setErrorFormulario('Asigna una contraseña inicial de al menos 8 caracteres.')
      return
    }
    try {
      if (usuarioEdicion) {
        const cambios: Record<string, unknown> = { nombre: datos.nombre, rol: datos.rol, activo: datos.activo }
        if (datos.clave) cambios.clave = datos.clave
        await api.put(`/usuarios/${usuarioEdicion.id}`, cambios)
        confirmar(`Cambios de ${datos.nombre} guardados.`)
      } else {
        await api.post('/usuarios', { nombre: datos.nombre, email: datos.email, clave: datos.clave, rol: datos.rol })
        confirmar(`Usuario ${datos.nombre} creado como ${etiquetaRol(datos.rol).toLowerCase()}.`)
      }
      setModalAbierto(false)
      await consulta.recargar()
    } catch (error) {
      setErrorFormulario(mensajeError(error, 'No se pudo guardar el usuario.'))
    }
  }

  async function alCrearRol(nombre: string) {
    setModalRolAbierto(false)
    confirmar(`Rol ${nombre} creado. Ya puedes asignarlo a un usuario.`)
    await consulta.recargar()
    setPermisosLocales(null)
  }

  async function cambiarPermiso(rol: Rol, clave: keyof Permisos, valor: boolean) {
    const id = `${rol}-${clave}`
    const anterior = permisosRol
    setErrorPermiso(null)
    setGuardandoPermiso(id)
    setPermisosLocales(permisosRol.map((fila) => (fila.rol === rol ? { ...fila, [clave]: valor } : fila)))
    const modulo = PERMISOS.find((p) => p.clave === clave)?.etiqueta
    try {
      await api.put(`/roles/${rol}`, { [clave]: valor })
      confirmar(`${etiquetaRol(rol)}: ${valor ? 'ahora puede usar' : 'ya no puede usar'} ${modulo}.`)
    } catch (error) {
      setPermisosLocales(anterior)
      setErrorPermiso(mensajeError(error, `No se pudo cambiar el permiso de ${modulo} para ${etiquetaRol(rol)}.`))
    } finally {
      setGuardandoPermiso(null)
    }
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Usuarios y roles</h1>
        <button type="button" onClick={abrirCrear}>
          <Icono nombre="mas" /> Nuevo usuario
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : (
        <>
          <section className="seccion" aria-labelledby="usuarios-titulo">
            <h2 id="usuarios-titulo" className="seccion__titulo">
              Usuarios ({usuarios.length})
            </h2>
            {usuarios.length === 0 ? (
              <EstadoVacio titulo="Sin usuarios">Crea el primer usuario para darle acceso.</EstadoVacio>
            ) : (
              <AreaTabla etiqueta="Usuarios" actualizando={consulta.actualizando}>
                <table className="tabla tabla--responsiva">
                  <thead>
                    <tr>
                      <th scope="col">Nombre</th>
                      <th scope="col" className="col-secundaria">
                        Correo electrónico
                      </th>
                      <th scope="col">Rol</th>
                      <th scope="col">Estado</th>
                      <th scope="col">
                        <span className="sr-only">Acciones</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.map((usuario) => (
                      <tr key={usuario.id}>
                        <td>
                          <strong className="celda-principal">{usuario.nombre}</strong>
                          <span className="celda-detalle-movil">{usuario.email}</span>
                        </td>
                        <td className="col-secundaria">{usuario.email}</td>
                        <td>{usuario.rol_nombre}</td>
                        <td>
                          <span className={`etiqueta ${usuario.activo ? 'etiqueta--activo' : 'etiqueta--neutral'}`}>
                            {usuario.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="celda-acciones">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(usuario)}>
                            Editar<span className="sr-only"> {usuario.nombre}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </AreaTabla>
            )}
          </section>

          <section className="seccion" aria-labelledby="matriz-titulo">
            <div className="encabezado-pagina">
              <h2 id="matriz-titulo" className="seccion__titulo">
                Permisos por rol
              </h2>
              {sesion?.rol === 'administrador' && (
                <button type="button" className="boton-secundario" onClick={() => setModalRolAbierto(true)}>
                  <Icono nombre="mas" /> Nuevo rol
                </button>
              )}
            </div>
            <p className="seccion__ayuda">Cada cambio se guarda al marcarlo y el servidor lo aplica de inmediato; el menú de esos usuarios se actualiza al recargar la página.</p>
            {errorPermiso && (
              <p className="alerta alerta--error" role="alert">
                {errorPermiso}
              </p>
            )}
            <AreaTabla etiqueta="Matriz de permisos por rol">
              <table className="tabla matriz-permisos">
                <thead>
                  <tr>
                    <th scope="col">Módulo</th>
                    {permisosRol.map(({ rol, etiqueta }) => (
                      <th scope="col" key={rol}>
                        {etiqueta}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISOS.map(({ clave, etiqueta }) => (
                    <tr key={clave}>
                      <th scope="row">{etiqueta}</th>
                      {permisosRol.map((fila) => {
                        const { rol, etiqueta: etiquetaR } = fila
                        // Nadie puede quitarse a sí mismo el acceso a esta pantalla.
                        const propio = clave === 'usuarios' && sesion?.rol === rol
                        return (
                          <td key={rol}>
                            <input
                              type="checkbox"
                              className="casilla"
                              checked={fila[clave]}
                              disabled={propio || guardandoPermiso === `${rol}-${clave}`}
                              aria-label={`${etiquetaR}: ${etiqueta}`}
                              title={propio ? 'No puedes quitar este permiso a tu propio rol' : undefined}
                              onChange={(evento) => cambiarPermiso(rol, clave, evento.target.checked)}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </AreaTabla>
          </section>
        </>
      )}

      {modalRolAbierto && <DialogoNuevoRol modulos={PERMISOS} onCerrar={() => setModalRolAbierto(false)} onCreado={alCrearRol} />}

      {modalAbierto && (
        <Dialogo
          titulo={usuarioEdicion ? `Editar usuario — ${usuarioEdicion.nombre}` : 'Nuevo usuario'}
          onCerrar={() => setModalAbierto(false)}
          bloqueado={isSubmitting}
        >
          <form onSubmit={handleSubmit(guardar)} noValidate>
            <div className="campo">
              <label htmlFor="usr-nombre">Nombre *</label>
              <input autoComplete="off" {...propsCampo('usr-nombre', errors.nombre)} {...register('nombre')} />
              <ErrorCampo id="usr-nombre" error={errors.nombre} />
            </div>
            <div className="campo">
              <label htmlFor="usr-email">Correo electrónico *</label>
              <input
                type="email"
                autoComplete="off"
                disabled={!!usuarioEdicion}
                aria-describedby={usuarioEdicion ? 'usr-email-ayuda' : undefined}
                {...propsCampo('usr-email', errors.email)}
                {...register('email')}
              />
              {usuarioEdicion && (
                <p className="campo-ayuda" id="usr-email-ayuda">
                  El correo no se puede cambiar.
                </p>
              )}
              <ErrorCampo id="usr-email" error={errors.email} />
            </div>
            <div className="campo">
              <label htmlFor="usr-rol">Rol *</label>
              <select id="usr-rol" {...register('rol')}>
                {permisosRol.map(({ rol, etiqueta }) => (
                  <option key={rol} value={rol}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>
            {usuarioEdicion && (
              <div className="campo campo--casilla">
                <label htmlFor="usr-activo">
                  <input id="usr-activo" type="checkbox" className="casilla" {...register('activo')} /> Usuario activo
                </label>
                {usuarioEdicion.activo && !activoMarcado && (
                  <p className="aviso-banner" role="note">
                    Al guardar, {usuarioEdicion.nombre} no podrá iniciar sesión hasta que lo reactives.
                  </p>
                )}
              </div>
            )}
            <div className="campo">
              <label htmlFor="usr-clave">{usuarioEdicion ? 'Nueva contraseña (opcional)' : 'Contraseña inicial *'}</label>
              <div className="campo-clave">
                <input type={verClave ? 'text' : 'password'} autoComplete="new-password" {...propsCampo('usr-clave', errors.clave)} {...register('clave')} />
                <button type="button" className="campo-clave__alternar" onClick={() => setVerClave((v) => !v)} aria-controls="usr-clave">
                  {verClave ? 'Ocultar' : 'Mostrar'}
                  <span className="sr-only"> contraseña</span>
                </button>
              </div>
              <ErrorCampo id="usr-clave" error={errors.clave} />
            </div>

            {errorFormulario && (
              <p className="alerta alerta--error" role="alert">
                {errorFormulario}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setModalAbierto(false)} disabled={isSubmitting}>
                Cancelar
              </button>
              <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
