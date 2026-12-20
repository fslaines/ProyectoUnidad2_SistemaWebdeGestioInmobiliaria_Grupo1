import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion, Dialogo } from '../components/Dialogo'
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
  cuenta_id: string | null
  cuenta_nombre: string | null
  cuenta_activa: boolean | null
  cuenta_propietario_id: string | null
  propietario_nombre: string | null
}

interface PaginaUsuarios {
  usuarios: Usuario[]
  pagina: number
  por_pagina: number
  total: number
  total_paginas: number
}

interface Cuenta {
  id: string
  nombre: string
  activa: boolean
  propietario_id: string
  propietario_nombre: string
  propietario_email: string
  propietario_rol: Rol
}

type FilaPermisoRol = Permisos & { rol: Rol; etiqueta: string }
type PermisosAsistente = Omit<Permisos, 'catalogos'>

const TAMANOS_PAGINA_USUARIOS = [10, 25, 50] as const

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

const PERMISOS_ASISTENTE: { clave: keyof PermisosAsistente; etiqueta: string }[] = [
  { clave: 'propiedades', etiqueta: 'Propiedades' },
  { clave: 'contratos', etiqueta: 'Contratos' },
  { clave: 'inventario', etiqueta: 'Inventario' },
  { clave: 'movimientos', etiqueta: 'Ingresos y egresos' },
  { clave: 'informes', etiqueta: 'Informes' },
  { clave: 'reportes', etiqueta: 'Reportes' },
  { clave: 'cierre', etiqueta: 'Cierre de mes' },
  { clave: 'usuarios', etiqueta: 'Usuarios' },
]

const esquemaUsuario = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
  email: z.string().trim().email('Revisa el correo electrónico'),
  rol: z.string().min(1, 'Elige un rol'),
  activo: z.boolean(),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').optional().or(z.literal('')),
  cuenta_id: z.string().optional(),
})
type FormularioUsuario = z.infer<typeof esquemaUsuario>

export function UsuariosRoles() {
  const { sesion } = useAuth()
  const esAdmin = sesion?.rol === 'administrador'
  const [busquedaUsuarios, setBusquedaUsuarios] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [paginaUsuarios, setPaginaUsuarios] = useState(1)
  const [tamanoPaginaUsuarios, setTamanoPaginaUsuarios] = useState<number>(TAMANOS_PAGINA_USUARIOS[0])
  useEffect(() => {
    const temporizador = window.setTimeout(() => setBusquedaAplicada(busquedaUsuarios.trim()), 300)
    return () => window.clearTimeout(temporizador)
  }, [busquedaUsuarios])

  const consultaUsuarios = useConsulta(async () => {
    const { data } = await api.get<PaginaUsuarios>('/usuarios', {
      params: { q: busquedaAplicada, pagina: paginaUsuarios, por_pagina: tamanoPaginaUsuarios },
    })
    return data
  }, [esAdmin, busquedaAplicada, paginaUsuarios, tamanoPaginaUsuarios])
  const consultaCatalogosUsuarios = useConsulta(async () => {
    const resRoles = await api.get<FilaPermisoRol[]>('/roles')
    const cuentas = esAdmin ? (await api.get<Cuenta[]>('/cuentas')).data : []
    return { roles: resRoles.data, cuentas }
  }, [esAdmin])

  const usuarios = consultaUsuarios.datos?.usuarios ?? []
  const totalUsuarios = consultaUsuarios.datos?.total ?? 0
  const totalPaginasUsuarios = Math.max(1, consultaUsuarios.datos?.total_paginas ?? 1)
  const paginaVisible = consultaUsuarios.datos?.pagina ?? paginaUsuarios
  const indiceInicio = totalUsuarios === 0 ? 0 : (paginaVisible - 1) * tamanoPaginaUsuarios
  const propietarios = (consultaCatalogosUsuarios.datos?.cuentas ?? []).filter((cuenta) => cuenta.activa)
  const [permisosLocales, setPermisosLocales] = useState<FilaPermisoRol[] | null>(null)
  const permisosRol = permisosLocales ?? consultaCatalogosUsuarios.datos?.roles ?? []
  const etiquetaRol = (rol: Rol) => permisosRol.find((r) => r.rol === rol)?.etiqueta ?? rol

  const { mensaje: confirmacion, confirmar } = useConfirmacion()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [modalRolAbierto, setModalRolAbierto] = useState(false)
  const [cuentaEstadoPendiente, setCuentaEstadoPendiente] = useState<Usuario | null>(null)
  const [usuarioEdicion, setUsuarioEdicion] = useState<Usuario | null>(null)
  const [editorPermisosAsistente, setEditorPermisosAsistente] = useState<{
    usuario: Usuario
    permisos: PermisosAsistente
  } | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null)
  const [errorPermisosAsistente, setErrorPermisosAsistente] = useState<string | null>(null)
  const [verClave, setVerClave] = useState(false)
  const [errorPermiso, setErrorPermiso] = useState<string | null>(null)
  const [guardandoPermiso, setGuardandoPermiso] = useState<string | null>(null)
  const [guardandoEstadoCuenta, setGuardandoEstadoCuenta] = useState(false)
  const [cargandoPermisosAsistente, setCargandoPermisosAsistente] = useState(false)
  const [guardandoPermisosAsistente, setGuardandoPermisosAsistente] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormularioUsuario>({ resolver: zodResolver(esquemaUsuario) })
  const activoMarcado = watch('activo')
  const rolSeleccionado = watch('rol')
  const etiquetaRolSeleccionado = rolSeleccionado ? etiquetaRol(rolSeleccionado) : 'usuario'

  function reintentarCargaInicial() {
    void Promise.all([consultaUsuarios.recargar(), consultaCatalogosUsuarios.recargar()])
  }

  function abrirCrear() {
    setUsuarioEdicion(null)
    setVerClave(false)
    setErrorFormulario(null)
    reset({
      nombre: '',
      email: '',
      rol: 'asistente',
      activo: true,
      clave: '',
      cuenta_id:
        propietarios.find((cuenta) => cuenta.propietario_id === sesion?.id)?.id ??
        propietarios[0]?.id ??
        '',
    })
    setModalAbierto(true)
  }

  function abrirEditar(usuario: Usuario) {
    setUsuarioEdicion(usuario)
    setVerClave(false)
    setErrorFormulario(null)
    reset({ nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, activo: usuario.activo, clave: '', cuenta_id: undefined })
    setModalAbierto(true)
  }

  function puedeAdministrarPermisos(usuario: Usuario) {
    return (
      (sesion?.rol === 'propietario' || sesion?.rol === 'administrador') &&
      usuario.rol !== 'propietario' &&
      usuario.rol !== 'administrador' &&
      usuario.cuenta_propietario_id === sesion.id
    )
  }

  async function guardar(datos: FormularioUsuario) {
    const paginaAntesDeGuardar = paginaUsuarios
    setErrorFormulario(null)
    if (!usuarioEdicion && !datos.clave) {
      setErrorFormulario('Asigna una contraseña inicial de al menos 8 caracteres.')
      return
    }
    if (
      !usuarioEdicion &&
      esAdmin &&
      datos.rol !== 'administrador' &&
      datos.rol !== 'propietario' &&
      !datos.cuenta_id
    ) {
      setErrorFormulario('Selecciona la cuenta a la que pertenecerá este usuario.')
      return
    }
    try {
      if (usuarioEdicion) {
        const cambios: Record<string, unknown> = { nombre: datos.nombre, rol: datos.rol, activo: datos.activo }
        if (datos.clave) cambios.clave = datos.clave
        await api.put(`/usuarios/${usuarioEdicion.id}`, cambios)
        confirmar(`Cambios de ${datos.nombre} guardados.`)
      } else if (datos.rol === 'propietario') {
        await api.post('/cuentas', {
          propietario_nombre: datos.nombre,
          propietario_email: datos.email,
          propietario_clave: datos.clave,
        })
        confirmar(`Propietario ${datos.nombre} creado con su espacio de trabajo.`)
      } else {
        await api.post('/usuarios', {
          nombre: datos.nombre,
          email: datos.email,
          clave: datos.clave,
          rol: datos.rol,
          ...(datos.rol !== 'administrador' && datos.cuenta_id ? { cuenta_id: datos.cuenta_id } : {}),
        })
        confirmar(
          datos.rol === 'administrador'
            ? `Administrador ${datos.nombre} creado con una cartera de plataforma aislada.`
            : esAdmin
              ? `${etiquetaRol(datos.rol)} ${datos.nombre} vinculado a la cuenta seleccionada.`
              : `${etiquetaRol(datos.rol)} ${datos.nombre} creado dentro de tu espacio de trabajo.`,
        )
      }

      setModalAbierto(false)
      setPaginaUsuarios(1)
      if (paginaAntesDeGuardar === 1) await consultaUsuarios.recargar()
      await consultaCatalogosUsuarios.recargar()
    } catch (error) {
      setErrorFormulario(mensajeError(error, 'No se pudo guardar el usuario.'))
    }
  }

  async function confirmarEstadoCuenta() {
    if (!cuentaEstadoPendiente) return
    const cuenta = cuentaEstadoPendiente
    if (!cuenta.cuenta_id || cuenta.cuenta_activa === null) return
    setGuardandoEstadoCuenta(true)
    try {
      await api.patch(`/cuentas/${cuenta.cuenta_id}`, { activa: !cuenta.cuenta_activa })
      confirmar(`Cuenta de ${cuenta.nombre}: ${cuenta.cuenta_activa ? 'desactivada' : 'activada'}.`)
      setCuentaEstadoPendiente(null)
      await Promise.all([consultaUsuarios.recargar(), consultaCatalogosUsuarios.recargar()])
    } catch (error) {
      setErrorCuenta(mensajeError(error, `No se pudo actualizar la cuenta de ${cuenta.nombre}.`))
    } finally {
      setGuardandoEstadoCuenta(false)
    }
  }

  async function abrirPermisosAsistente(usuario: Usuario) {
    setErrorPermisosAsistente(null)
    setCargandoPermisosAsistente(true)
    try {
      const { data } = await api.get<PermisosAsistente>(`/usuarios/${usuario.id}/permisos`)
      setEditorPermisosAsistente({ usuario, permisos: data })
    } catch (error) {
      setErrorPermisosAsistente(mensajeError(error, `No se pudieron cargar los permisos de ${usuario.nombre}.`))
    } finally {
      setCargandoPermisosAsistente(false)
    }
  }

  function cambiarPermisoAsistente(clave: keyof PermisosAsistente, valor: boolean) {
    setEditorPermisosAsistente((actual) =>
      actual ? { ...actual, permisos: { ...actual.permisos, [clave]: valor } } : actual,
    )
  }

  async function guardarPermisosAsistente() {
    if (!editorPermisosAsistente) return
    setErrorPermisosAsistente(null)
    setGuardandoPermisosAsistente(true)
    try {
      const { data } = await api.put<PermisosAsistente>(
        `/usuarios/${editorPermisosAsistente.usuario.id}/permisos`,
        editorPermisosAsistente.permisos,
      )
      setEditorPermisosAsistente({ ...editorPermisosAsistente, permisos: data })
      confirmar(`Permisos de ${editorPermisosAsistente.usuario.nombre} actualizados.`)
      setEditorPermisosAsistente(null)
    } catch (error) {
      setErrorPermisosAsistente(mensajeError(error, 'No se pudieron guardar los permisos del asistente.'))
    } finally {
      setGuardandoPermisosAsistente(false)
    }
  }
  async function alCrearRol(nombre: string) {
    setModalRolAbierto(false)
    confirmar(`Rol ${nombre} creado. Ya puedes asignarlo a un usuario.`)
    await consultaCatalogosUsuarios.recargar()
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
        <h1>Propietarios y asistentes</h1>
        <button type="button" onClick={abrirCrear}>
          <Icono nombre="mas" /> Nuevo usuario
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      {consultaUsuarios.cargandoInicial || consultaCatalogosUsuarios.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : (consultaUsuarios.error && !consultaUsuarios.datos) ||
        (consultaCatalogosUsuarios.error && !consultaCatalogosUsuarios.datos) ? (
        <EstadoError
          mensaje={consultaUsuarios.error ?? consultaCatalogosUsuarios.error ?? 'No se pudieron cargar los datos.'}
          onReintentar={reintentarCargaInicial}
        />
      ) : (
        <>
          <section className="seccion" aria-labelledby="usuarios-titulo">
            <h2 id="usuarios-titulo" className="seccion__titulo">
              Usuarios ({totalUsuarios})
            </h2>
            <p className="seccion__ayuda">
              Crear un propietario también crea su espacio de trabajo. Los asistentes tienen su propio acceso y se vinculan al propietario.
            </p>
            {errorCuenta && (
              <p className="alerta alerta--error" role="alert">
                {errorCuenta}
              </p>
            )}
            {errorPermisosAsistente && (
              <p className="alerta alerta--error" role="alert">
                {errorPermisosAsistente}
              </p>
            )}
            {consultaUsuarios.error && (
              <p className="alerta alerta--error" role="alert">
                {consultaUsuarios.error}
              </p>
            )}
            {totalUsuarios === 0 ? (
              busquedaAplicada ? (
                <EstadoVacio titulo="Sin resultados">No se encontraron usuarios o cuentas con esa búsqueda.</EstadoVacio>
              ) : (
                <EstadoVacio titulo="Sin usuarios">Crea el primer usuario para darle acceso.</EstadoVacio>
              )
            ) : (
              <>
                <form
                  className="filtros"
                  role="search"
                  aria-label="Buscar usuarios y cuentas"
                  onSubmit={(evento) => evento.preventDefault()}
                >
                  <div className="filtro filtro--busqueda">
                    <label htmlFor="buscar-usuarios">Buscar usuarios o cuentas</label>
                    <div className="campo-busqueda">
                      <Icono nombre="buscar" />
                      <input
                        id="buscar-usuarios"
                        type="search"
                        placeholder="Nombre, correo o cuenta"
                        value={busquedaUsuarios}
                        maxLength={120}
                        onChange={(evento) => {
                          setBusquedaUsuarios(evento.target.value)
                          setPaginaUsuarios(1)
                        }}
                        autoComplete="off"
                      />
                    </div>
                  </div>
                  <div className="filtro">
                    <label htmlFor="usuarios-por-pagina">Usuarios por página</label>
                    <select
                      id="usuarios-por-pagina"
                      value={tamanoPaginaUsuarios}
                      onChange={(evento) => {
                        setTamanoPaginaUsuarios(Number(evento.target.value))
                        setPaginaUsuarios(1)
                      }}
                    >
                      {TAMANOS_PAGINA_USUARIOS.map((tamano) => (
                        <option key={tamano} value={tamano}>
                          {tamano}
                        </option>
                      ))}
                    </select>
                  </div>
                </form>

                <AreaTabla etiqueta="Usuarios" actualizando={consultaUsuarios.actualizando}>
                    <table className="tabla tabla--responsiva">
                      <thead>
                        <tr>
                          <th scope="col">Nombre</th>
                          <th scope="col" className="col-secundaria">
                            Correo electrónico
                          </th>
                          <th scope="col">Rol</th>
                          {esAdmin && <th scope="col">Propietario</th>}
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
                            {esAdmin && (
                              <td>
                                {usuario.rol === 'administrador'
                                  ? 'Plataforma'
                                  : usuario.rol === 'propietario'
                                    ? 'Propietario principal'
                                    : usuario.propietario_nombre ?? 'Sin propietario'}
                              </td>
                            )}
                            <td>
                              <span
                                className={`etiqueta ${
                                  usuario.rol === 'propietario' && esAdmin
                                    ? usuario.cuenta_activa
                                      ? 'etiqueta--activo'
                                      : 'etiqueta--neutral'
                                    : usuario.activo
                                      ? 'etiqueta--activo'
                                      : 'etiqueta--neutral'
                                }`}
                              >
                                {usuario.rol === 'propietario' && esAdmin
                                  ? usuario.cuenta_activa
                                    ? 'Cuenta activa'
                                    : 'Cuenta inactiva'
                                  : usuario.activo
                                    ? 'Activo'
                                    : 'Inactivo'}
                              </span>
                            </td>
                            <td className="celda-acciones">
                              {esAdmin && usuario.rol === 'propietario' && usuario.cuenta_id && (
                                <button
                                  type="button"
                                  className="boton-secundario boton-pequeno"
                                  onClick={() => { setErrorCuenta(null); setCuentaEstadoPendiente(usuario) }}
                                >
                                  {usuario.cuenta_activa ? 'Desactivar' : 'Activar'}
                                </button>
                              )}
                              {puedeAdministrarPermisos(usuario) && (
                                  <button
                                    type="button"
                                    className="boton-secundario boton-pequeno"
                                    onClick={() => void abrirPermisosAsistente(usuario)}
                                    disabled={cargandoPermisosAsistente}
                                  >
                                    Permisos
                                  </button>
                                )}
                              <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(usuario)}>
                                Editar<span className="sr-only"> {usuario.nombre}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {totalPaginasUsuarios > 1 && (
                      <nav className="paginador paginador--usuarios" aria-label="Paginación de usuarios">
                        <span>
                          Mostrando {indiceInicio + 1}-{Math.min(indiceInicio + tamanoPaginaUsuarios, totalUsuarios)} de {totalUsuarios}
                        </span>
                        <button
                          type="button"
                          className="boton-secundario boton-pequeno"
                          onClick={() => setPaginaUsuarios(paginaVisible - 1)}
                          disabled={paginaVisible === 1}
                        >
                          Anterior
                        </button>
                        <span aria-live="polite">
                          Página {paginaVisible} de {totalPaginasUsuarios}
                        </span>
                        <button
                          type="button"
                          className="boton-secundario boton-pequeno"
                          onClick={() => setPaginaUsuarios(paginaVisible + 1)}
                          disabled={paginaVisible === totalPaginasUsuarios}
                        >
                          Siguiente
                        </button>
                      </nav>
                    )}
                  </AreaTabla>
              </>
            )}
          </section>

          {esAdmin && <section className="seccion" aria-labelledby="matriz-titulo">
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
            <p className="seccion__ayuda">
              Los permisos por rol son valores predeterminados. El propietario puede personalizarlos para cada asistente de su cuenta.
            </p>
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
                              disabled={!esAdmin || propio || guardandoPermiso === `${rol}-${clave}`}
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
          </section>}
        </>
      )}

      {modalRolAbierto && <DialogoNuevoRol modulos={PERMISOS} onCerrar={() => setModalRolAbierto(false)} onCreado={alCrearRol} />}

      {modalAbierto && (
        <Dialogo
          titulo={
            usuarioEdicion
              ? `Editar usuario — ${usuarioEdicion.nombre}`
              : rolSeleccionado === 'propietario'
                ? 'Nuevo propietario'
                : 'Nuevo usuario'
          }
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
              <select
                id="usr-rol"
                disabled={!!usuarioEdicion && (usuarioEdicion.rol === 'administrador' || usuarioEdicion.rol === 'propietario')}
                {...register('rol')}
              >
                {permisosRol
                  .filter(({ rol }) => {
                    if (usuarioEdicion) {
                      return rol === usuarioEdicion.rol || (rol !== 'administrador' && rol !== 'propietario')
                    }
                    return esAdmin || (rol !== 'administrador' && rol !== 'propietario')
                  })
                  .map(({ rol, etiqueta }) => (
                    <option key={rol} value={rol}>
                      {etiqueta}
                    </option>
                  ))}
              </select>
            </div>
            {esAdmin && !usuarioEdicion && rolSeleccionado === 'propietario' && (
              <p className="campo-ayuda">
                Al crear este usuario se creará automáticamente su espacio de trabajo.
              </p>
            )}
            {esAdmin && !usuarioEdicion && rolSeleccionado !== 'administrador' && rolSeleccionado !== 'propietario' && (
              <div className="campo">
                <label htmlFor="usr-cuenta">Cuenta de trabajo *</label>
                <select id="usr-cuenta" {...register('cuenta_id')}>
                  <option value="">Selecciona una cuenta</option>
                  {propietarios.map((propietario) => (
                    <option key={propietario.id} value={propietario.id}>
                      {propietario.propietario_rol === 'administrador'
                        ? `${propietario.nombre} (plataforma)`
                        : `${propietario.propietario_nombre} (${propietario.propietario_email})`}
                    </option>
                  ))}
                </select>
                {propietarios.length === 0 && (
                  <p className="campo-ayuda">No hay cuentas activas para vincular este usuario.</p>
                )}
              </div>
            )}
            {!esAdmin && !usuarioEdicion && (
              <p className="campo-ayuda">Este asistente quedará vinculado a tu espacio de trabajo.</p>
            )}
            {esAdmin && !usuarioEdicion && rolSeleccionado === 'administrador' && (
              <p className="campo-ayuda">Se creará una cartera de plataforma independiente, sin acceso a cuentas de clientes.</p>
            )}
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
                {isSubmitting
                  ? 'Guardando…'
                  : usuarioEdicion
                    ? 'Guardar cambios'
                    : rolSeleccionado === 'propietario'
                      ? 'Crear propietario'
                    : `Crear ${etiquetaRolSeleccionado.toLowerCase()}`}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {cuentaEstadoPendiente && (
        <Confirmacion
          titulo={`${cuentaEstadoPendiente.cuenta_activa ? 'Desactivar' : 'Activar'} cuenta`}
          textoConfirmar={cuentaEstadoPendiente.cuenta_activa ? 'Desactivar cuenta' : 'Activar cuenta'}
          peligro={Boolean(cuentaEstadoPendiente.cuenta_activa)}
          procesando={guardandoEstadoCuenta}
          error={errorCuenta}
          onConfirmar={() => void confirmarEstadoCuenta()}
          onCancelar={() => setCuentaEstadoPendiente(null)}
        >
          {cuentaEstadoPendiente.cuenta_activa
            ? `Los usuarios vinculados al propietario «${cuentaEstadoPendiente.nombre}» no podrán iniciar sesión mientras se desactive su espacio. Los datos se conservan.`
            : `Los usuarios vinculados al propietario «${cuentaEstadoPendiente.nombre}» volverán a poder iniciar sesión.`}
        </Confirmacion>
      )}

      {editorPermisosAsistente && (
        <Dialogo
          titulo={`Permisos de ${editorPermisosAsistente.usuario.nombre}`}
          onCerrar={() => setEditorPermisosAsistente(null)}
          bloqueado={guardandoPermisosAsistente}
        >
          <p className="campo-ayuda">
            Estos permisos solo aplican a este asistente dentro de la cuenta que administras.
          </p>
          {PERMISOS_ASISTENTE.map(({ clave, etiqueta }) => (
            <div className="campo campo--casilla" key={clave}>
              <label htmlFor={`permiso-asistente-${clave}`}>
                <input
                  id={`permiso-asistente-${clave}`}
                  type="checkbox"
                  className="casilla"
                  checked={editorPermisosAsistente.permisos[clave]}
                  onChange={(evento) => cambiarPermisoAsistente(clave, evento.target.checked)}
                  disabled={guardandoPermisosAsistente}
                />
                {etiqueta}
              </label>
            </div>
          ))}
          {errorPermisosAsistente && (
            <p className="alerta alerta--error" role="alert">
              {errorPermisosAsistente}
            </p>
          )}
          <div className="modal__acciones">
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setEditorPermisosAsistente(null)}
              disabled={guardandoPermisosAsistente}
            >
              Cancelar
            </button>
            <button type="button" onClick={() => void guardarPermisosAsistente()} disabled={guardandoPermisosAsistente}>
              {guardandoPermisosAsistente ? 'Guardando…' : 'Guardar permisos'}
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  )
}
