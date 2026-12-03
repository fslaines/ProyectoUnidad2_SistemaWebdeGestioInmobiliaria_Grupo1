import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { MenuAcciones } from '../components/MenuAcciones'
import { useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { etiquetaCodigo, fecha, hoyIso, mensajeError } from '../lib/formato'

interface Propiedad {
  id: string
  nombre: string
  ubicacion: string
  clasificacion: string
  metros_cuadrados: string
  infraestructura: string | null
  tipo_renta: string | null
  estado: 'rentada' | 'libre' | 'mantenimiento'
}

interface PeriodoModalidad {
  id: string
  tipo_renta: string
  desde: string
  hasta: string | null
}

const esquemaPropiedad = z
  .object({
    nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
    ubicacion: z.string().trim().min(1, 'La ubicación es obligatoria'),
    clasificacion: z.string().min(1, 'Selecciona una clasificación'),
    metros_cuadrados: z.coerce.number({ message: 'Ingresa un número' }).positive('Debe ser mayor a 0'),
    infraestructura: z.string().optional(),
    estado: z.enum(['rentada', 'libre', 'mantenimiento']),
    tipo_renta: z.string().optional(),
  })
  .refine((datos) => datos.estado !== 'rentada' || !!datos.tipo_renta, {
    message: 'Una propiedad rentada necesita tipo de renta',
    path: ['tipo_renta'],
  })

type FormularioPropiedad = z.output<typeof esquemaPropiedad>
type FormularioPropiedadEntrada = z.input<typeof esquemaPropiedad>

const esquemaEditarPropiedad = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
  ubicacion: z.string().trim().min(1, 'La ubicación es obligatoria'),
  clasificacion: z.string().min(1, 'Selecciona una clasificación'),
  metros_cuadrados: z.coerce.number({ message: 'Ingresa un número' }).positive('Debe ser mayor a 0'),
  infraestructura: z.string().optional(),
  estado: z.enum(['rentada', 'libre', 'mantenimiento']),
})

type FormularioEditarPropiedad = z.output<typeof esquemaEditarPropiedad>
type FormularioEditarPropiedadEntrada = z.input<typeof esquemaEditarPropiedad>

const esquemaModalidad = z.object({
  tipo_renta: z.string().min(1, 'Selecciona un tipo de renta'),
  desde: z.string().min(1, 'La fecha es obligatoria'),
})

type FormularioModalidad = z.infer<typeof esquemaModalidad>

const ETIQUETA_ESTADO: Record<Propiedad['estado'], { clase: string; texto: string }> = {
  rentada: { clase: 'etiqueta--activo', texto: 'Rentada' },
  libre: { clase: 'etiqueta--info', texto: 'Libre' },
  mantenimiento: { clase: 'etiqueta--advertencia', texto: 'Mantenimiento' },
}

const POR_PAGINA = 8

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function Propiedades() {
  const catalogos = useCatalogos()
  // Los filtros viven en la URL: se conservan al editar, paginar, recargar o volver desde otra pantalla.
  const [params, setParams] = useSearchParams()
  const busqueda = params.get('q') ?? ''
  const filtroTipoRenta = params.get('tipo_renta') ?? ''
  const filtroEstado = params.get('estado') ?? ''
  const paginaSolicitada = Math.max(1, Number(params.get('pagina')) || 1)

  function actualizarParam(clave: string, valor: string) {
    setParams(
      (actual) => {
        const siguiente = new URLSearchParams(actual)
        if (valor) siguiente.set(clave, valor)
        else siguiente.delete(clave)
        if (clave !== 'pagina') siguiente.delete('pagina')
        return siguiente
      },
      { replace: true },
    )
  }

  function limpiarFiltros() {
    setParams(new URLSearchParams(), { replace: true })
  }

  const consulta = useConsulta(
    () =>
      api
        .get<Propiedad[]>('/propiedades', {
          params: { ...(filtroTipoRenta && { tipo_renta: filtroTipoRenta }), ...(filtroEstado && { estado: filtroEstado }) },
        })
        .then((r) => r.data),
    [filtroTipoRenta, filtroEstado],
  )
  const propiedades = useMemo(() => consulta.datos ?? [], [consulta.datos])

  const filtradas = useMemo(() => {
    const termino = normalizar(busqueda.trim())
    if (!termino) return propiedades
    return propiedades.filter((p) => normalizar(`${p.nombre} ${p.ubicacion}`).includes(termino))
  }, [propiedades, busqueda])

  const hayFiltros = !!(busqueda || filtroTipoRenta || filtroEstado)
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const pagina = Math.min(paginaSolicitada, totalPaginas)
  const itemsPagina = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  const kpis = useMemo(
    () => ({
      total: propiedades.length,
      rentadas: propiedades.filter((p) => p.estado === 'rentada').length,
      libres: propiedades.filter((p) => p.estado === 'libre').length,
      mantenimiento: propiedades.filter((p) => p.estado === 'mantenimiento').length,
    }),
    [propiedades],
  )

  const { mensaje: confirmacion, confirmar } = useConfirmacion()

  // ---------- Alta ----------
  const [modalAltaAbierto, setModalAltaAbierto] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormularioPropiedadEntrada, unknown, FormularioPropiedad>({
    resolver: zodResolver(esquemaPropiedad),
    defaultValues: { estado: 'libre' },
  })
  const estadoSeleccionado = watch('estado')

  function abrirAlta() {
    setErrorFormulario(null)
    reset({ nombre: '', ubicacion: '', clasificacion: '', metros_cuadrados: undefined, infraestructura: '', estado: 'libre', tipo_renta: '' })
    setModalAltaAbierto(true)
  }

  async function guardarPropiedad(datos: FormularioPropiedad) {
    setErrorFormulario(null)
    try {
      await api.post('/propiedades', { ...datos, tipo_renta: datos.tipo_renta || undefined })
      setModalAltaAbierto(false)
      confirmar(`Propiedad «${datos.nombre}» registrada.`)
      await consulta.recargar()
    } catch (error) {
      // El formulario conserva lo escrito para corregir y reintentar.
      setErrorFormulario(mensajeError(error, 'No se pudo guardar la propiedad.'))
    }
  }

  // ---------- Edición ----------
  const [propiedadEditar, setPropiedadEditar] = useState<Propiedad | null>(null)
  const [errorEditar, setErrorEditar] = useState<string | null>(null)
  const {
    register: registrarEditar,
    handleSubmit: handleSubmitEditar,
    reset: resetEditar,
    formState: { errors: errorsEditar, isSubmitting: guardandoEdicion },
  } = useForm<FormularioEditarPropiedadEntrada, unknown, FormularioEditarPropiedad>({
    resolver: zodResolver(esquemaEditarPropiedad),
  })

  function abrirEditar(propiedad: Propiedad) {
    setErrorEditar(null)
    resetEditar({
      nombre: propiedad.nombre,
      ubicacion: propiedad.ubicacion,
      clasificacion: propiedad.clasificacion,
      metros_cuadrados: propiedad.metros_cuadrados,
      infraestructura: propiedad.infraestructura ?? '',
      estado: propiedad.estado,
    })
    setPropiedadEditar(propiedad)
  }

  async function guardarEdicion(datos: FormularioEditarPropiedad) {
    if (!propiedadEditar) return
    setErrorEditar(null)
    try {
      await api.put(`/propiedades/${propiedadEditar.id}`, datos)
      setPropiedadEditar(null)
      confirmar(`Cambios de «${datos.nombre}» guardados.`)
      await consulta.recargar()
    } catch (error) {
      setErrorEditar(mensajeError(error, 'No se pudieron guardar los cambios.'))
    }
  }

  // ---------- Modalidad ----------
  const [propiedadModalidad, setPropiedadModalidad] = useState<Propiedad | null>(null)
  const [historial, setHistorial] = useState<PeriodoModalidad[] | null>(null)
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null)
  const [errorModalidad, setErrorModalidad] = useState<string | null>(null)
  const {
    register: registrarModalidad,
    handleSubmit: handleSubmitModalidad,
    reset: resetModalidad,
    formState: { errors: errorsModalidad, isSubmitting: guardandoModalidad },
  } = useForm<FormularioModalidad>({ resolver: zodResolver(esquemaModalidad) })

  async function cargarHistorial(propiedad: Propiedad) {
    setHistorial(null)
    setErrorHistorial(null)
    try {
      const { data } = await api.get<PeriodoModalidad[]>(`/propiedades/${propiedad.id}/modalidad`)
      setHistorial(data)
    } catch (error) {
      setErrorHistorial(mensajeError(error, 'No se pudo cargar el historial.'))
    }
  }

  function abrirModalidad(propiedad: Propiedad) {
    setPropiedadModalidad(propiedad)
    setErrorModalidad(null)
    resetModalidad({ tipo_renta: propiedad.tipo_renta ?? '', desde: hoyIso() })
    void cargarHistorial(propiedad)
  }

  async function guardarModalidad(datos: FormularioModalidad) {
    if (!propiedadModalidad) return
    setErrorModalidad(null)
    try {
      await api.patch(`/propiedades/${propiedadModalidad.id}/modalidad`, datos)
      confirmar(`Modalidad de «${propiedadModalidad.nombre}» actualizada a ${etiquetaCodigo(datos.tipo_renta).toLowerCase()}.`)
      setPropiedadModalidad(null)
      await consulta.recargar()
    } catch (error) {
      setErrorModalidad(mensajeError(error, 'No se pudo cambiar la modalidad.'))
    }
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Propiedades</h1>
        <button type="button" onClick={abrirAlta}>
          <Icono nombre="mas" /> Nueva propiedad
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      {!hayFiltros && consulta.datos && (
        <div className="kpis">
          <div className="kpi">
            <span className="kpi__valor">{kpis.total}</span>
            <span className="kpi__etiqueta">Total</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.rentadas}</span>
            <span className="kpi__etiqueta">Rentadas</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.libres}</span>
            <span className="kpi__etiqueta">Libres</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.mantenimiento}</span>
            <span className="kpi__etiqueta">Mantenimiento</span>
          </div>
        </div>
      )}

      <form className="filtros" role="search" aria-label="Filtrar propiedades" onSubmit={(e) => e.preventDefault()}>
        <div className="filtro filtro--busqueda">
          <label htmlFor="buscar-propiedad">Buscar</label>
          <div className="campo-busqueda">
            <Icono nombre="buscar" />
            <input
              id="buscar-propiedad"
              type="search"
              placeholder="Nombre o ubicación"
              value={busqueda}
              onChange={(e) => actualizarParam('q', e.target.value)}
              autoComplete="off"
            />
          </div>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-tipo-renta">Tipo de renta</label>
          <select id="filtro-tipo-renta" value={filtroTipoRenta} onChange={(e) => actualizarParam('tipo_renta', e.target.value)}>
            <option value="">Todos</option>
            {catalogos?.tipoRenta.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-estado">Estado</label>
          <select id="filtro-estado" value={filtroEstado} onChange={(e) => actualizarParam('estado', e.target.value)}>
            <option value="">Todos</option>
            <option value="rentada">Rentada</option>
            <option value="libre">Libre</option>
            <option value="mantenimiento">Mantenimiento</option>
          </select>
        </div>
        {hayFiltros && (
          <button type="button" className="boton-secundario filtros__limpiar" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        )}
      </form>

      <div className="barra-resultados">
        <p className="barra-resultados__conteo" aria-live="polite">
          {consulta.datos &&
            (hayFiltros
              ? `${filtradas.length} de ${propiedades.length} propiedades coinciden`
              : `${propiedades.length} ${propiedades.length === 1 ? 'propiedad' : 'propiedades'}`)}
        </p>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={5} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          {propiedades.length === 0 && !hayFiltros ? (
            <EstadoVacio
              titulo="Todavía no hay propiedades"
              accion={
                <button type="button" onClick={abrirAlta}>
                  Registrar la primera propiedad
                </button>
              }
            >
              Registra un inmueble para empezar a controlar contratos, inventario y movimientos.
            </EstadoVacio>
          ) : filtradas.length === 0 ? (
            <EstadoVacio
              titulo="Ninguna propiedad coincide con los filtros"
              accion={
                <button type="button" className="boton-secundario" onClick={limpiarFiltros}>
                  Limpiar filtros y ver todas
                </button>
              }
            >
              {busqueda ? `No encontramos «${busqueda}»` : 'No hay resultados'}
              {filtroEstado ? ` con estado ${ETIQUETA_ESTADO[filtroEstado as Propiedad['estado']]?.texto.toLowerCase()}` : ''}
              {filtroTipoRenta ? ` y renta ${etiquetaCodigo(filtroTipoRenta).toLowerCase()}` : ''}.
            </EstadoVacio>
          ) : (
            <div className={`tabla-contenedor${consulta.actualizando ? ' tabla-contenedor--actualizando' : ''}`}>
              <table className="tabla tabla--responsiva">
                <caption className="sr-only">Listado de propiedades</caption>
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col" className="col-secundaria">
                      Ubicación
                    </th>
                    <th scope="col" className="col-secundaria">
                      Clasificación
                    </th>
                    <th scope="col" className="col-secundaria cifra">
                      m²
                    </th>
                    <th scope="col">Modalidad</th>
                    <th scope="col">Estado</th>
                    <th scope="col">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {itemsPagina.map((propiedad) => (
                    <tr key={propiedad.id}>
                      <td>
                        <strong className="celda-principal">{propiedad.nombre}</strong>
                        <span className="celda-detalle-movil">{propiedad.ubicacion}</span>
                      </td>
                      <td className="col-secundaria">{propiedad.ubicacion}</td>
                      <td className="col-secundaria">{etiquetaCodigo(propiedad.clasificacion)}</td>
                      <td className="col-secundaria cifra">{Number(propiedad.metros_cuadrados).toLocaleString('es-EC')}</td>
                      <td>{etiquetaCodigo(propiedad.tipo_renta)}</td>
                      <td>
                        <span className={`etiqueta ${ETIQUETA_ESTADO[propiedad.estado].clase}`}>
                          {ETIQUETA_ESTADO[propiedad.estado].texto}
                        </span>
                      </td>
                      <td className="celda-acciones">
                        <div className="acciones-en-linea">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(propiedad)}>
                            Editar<span className="sr-only"> {propiedad.nombre}</span>
                          </button>
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirModalidad(propiedad)}>
                            Cambiar modalidad<span className="sr-only"> de {propiedad.nombre}</span>
                          </button>
                        </div>
                        <div className="acciones-en-menu">
                          <MenuAcciones
                            etiqueta={`Acciones de ${propiedad.nombre}`}
                            acciones={[
                              { etiqueta: 'Editar', onClick: () => abrirEditar(propiedad) },
                              { etiqueta: 'Cambiar modalidad', onClick: () => abrirModalidad(propiedad) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalPaginas > 1 && (
                <nav className="paginador" aria-label="Paginación">
                  <button
                    type="button"
                    className="boton-secundario boton-pequeno"
                    onClick={() => actualizarParam('pagina', String(pagina - 1))}
                    disabled={pagina === 1}
                  >
                    Anterior
                  </button>
                  <span aria-current="page">
                    Página {pagina} de {totalPaginas}
                  </span>
                  <button
                    type="button"
                    className="boton-secundario boton-pequeno"
                    onClick={() => actualizarParam('pagina', String(pagina + 1))}
                    disabled={pagina === totalPaginas}
                  >
                    Siguiente
                  </button>
                </nav>
              )}
            </div>
          )}
        </>
      )}

      {modalAltaAbierto && (
        <Dialogo titulo="Nueva propiedad" onCerrar={() => setModalAltaAbierto(false)} bloqueado={isSubmitting}>
          <form onSubmit={handleSubmit(guardarPropiedad)} noValidate>
            <div className="campo">
              <label htmlFor="nombre">Nombre *</label>
              <input {...propsCampo('nombre', errors.nombre)} {...register('nombre')} />
              <ErrorCampo id="nombre" error={errors.nombre} />
            </div>
            <div className="campo">
              <label htmlFor="ubicacion">Ubicación *</label>
              <input {...propsCampo('ubicacion', errors.ubicacion)} {...register('ubicacion')} />
              <ErrorCampo id="ubicacion" error={errors.ubicacion} />
            </div>
            <div className="campo">
              <label htmlFor="clasificacion">Clasificación *</label>
              <select {...propsCampo('clasificacion', errors.clasificacion)} {...register('clasificacion')}>
                <option value="">Selecciona…</option>
                {catalogos?.clasificacion.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="clasificacion" error={errors.clasificacion} />
            </div>
            <div className="campo">
              <label htmlFor="metros_cuadrados">Metros cuadrados *</label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                {...propsCampo('metros_cuadrados', errors.metros_cuadrados)}
                {...register('metros_cuadrados')}
              />
              <ErrorCampo id="metros_cuadrados" error={errors.metros_cuadrados} />
            </div>
            <div className="campo">
              <label htmlFor="infraestructura">Infraestructura</label>
              <input id="infraestructura" {...register('infraestructura')} />
            </div>
            <div className="campo">
              <label htmlFor="estado">Estado *</label>
              <select id="estado" {...register('estado')}>
                <option value="libre">Libre</option>
                <option value="rentada">Rentada</option>
                <option value="mantenimiento">Mantenimiento</option>
              </select>
            </div>
            {estadoSeleccionado === 'rentada' && (
              <div className="campo">
                <label htmlFor="tipo_renta">Tipo de renta *</label>
                <select {...propsCampo('tipo_renta', errors.tipo_renta)} {...register('tipo_renta')}>
                  <option value="">Selecciona…</option>
                  {catalogos?.tipoRenta.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                <ErrorCampo id="tipo_renta" error={errors.tipo_renta} />
              </div>
            )}

            {errorFormulario && (
              <p className="alerta alerta--error" role="alert">
                {errorFormulario}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setModalAltaAbierto(false)} disabled={isSubmitting}>
                Cancelar
              </button>
              <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {propiedadEditar && (
        <Dialogo titulo={`Editar propiedad — ${propiedadEditar.nombre}`} onCerrar={() => setPropiedadEditar(null)} bloqueado={guardandoEdicion}>
          <form onSubmit={handleSubmitEditar(guardarEdicion)} noValidate>
            <div className="campo">
              <label htmlFor="editar_nombre">Nombre *</label>
              <input {...propsCampo('editar_nombre', errorsEditar.nombre)} {...registrarEditar('nombre')} />
              <ErrorCampo id="editar_nombre" error={errorsEditar.nombre} />
            </div>
            <div className="campo">
              <label htmlFor="editar_ubicacion">Ubicación *</label>
              <input {...propsCampo('editar_ubicacion', errorsEditar.ubicacion)} {...registrarEditar('ubicacion')} />
              <ErrorCampo id="editar_ubicacion" error={errorsEditar.ubicacion} />
            </div>
            <div className="campo">
              <label htmlFor="editar_clasificacion">Clasificación *</label>
              <select {...propsCampo('editar_clasificacion', errorsEditar.clasificacion)} {...registrarEditar('clasificacion')}>
                {catalogos?.clasificacion.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="editar_clasificacion" error={errorsEditar.clasificacion} />
            </div>
            <div className="campo">
              <label htmlFor="editar_metros_cuadrados">Metros cuadrados *</label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                {...propsCampo('editar_metros_cuadrados', errorsEditar.metros_cuadrados)}
                {...registrarEditar('metros_cuadrados')}
              />
              <ErrorCampo id="editar_metros_cuadrados" error={errorsEditar.metros_cuadrados} />
            </div>
            <div className="campo">
              <label htmlFor="editar_infraestructura">Infraestructura</label>
              <input id="editar_infraestructura" {...registrarEditar('infraestructura')} />
            </div>
            <div className="campo">
              <label htmlFor="editar_estado">Estado *</label>
              <select id="editar_estado" aria-describedby={propiedadEditar.tipo_renta ? 'editar_estado-ayuda' : undefined} {...registrarEditar('estado')}>
                <option value="libre">Libre</option>
                <option value="rentada">Rentada</option>
                <option value="mantenimiento">Mantenimiento</option>
              </select>
              {propiedadEditar.tipo_renta && (
                <p className="campo-ayuda" id="editar_estado-ayuda">
                  Modalidad actual: {etiquetaCodigo(propiedadEditar.tipo_renta)}. Para cambiarla usa «Cambiar modalidad».
                </p>
              )}
            </div>

            {errorEditar && (
              <p className="alerta alerta--error" role="alert">
                {errorEditar}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setPropiedadEditar(null)} disabled={guardandoEdicion}>
                Cancelar
              </button>
              <button type="submit" disabled={guardandoEdicion} aria-busy={guardandoEdicion}>
                {guardandoEdicion ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {propiedadModalidad && (
        <Dialogo
          titulo={`Cambiar modalidad — ${propiedadModalidad.nombre}`}
          descripcion="El período actual se cerrará el día anterior a la nueva fecha y quedará en el historial."
          onCerrar={() => setPropiedadModalidad(null)}
          bloqueado={guardandoModalidad}
        >
          <form onSubmit={handleSubmitModalidad(guardarModalidad)} noValidate>
            <div className="campo">
              <label htmlFor="nueva_modalidad">Nuevo tipo de renta *</label>
              <select {...propsCampo('nueva_modalidad', errorsModalidad.tipo_renta)} {...registrarModalidad('tipo_renta')}>
                <option value="">Selecciona…</option>
                {catalogos?.tipoRenta.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="nueva_modalidad" error={errorsModalidad.tipo_renta} />
            </div>
            <div className="campo">
              <label htmlFor="desde">Vigente desde *</label>
              <input type="date" {...propsCampo('desde', errorsModalidad.desde)} {...registrarModalidad('desde')} />
              <ErrorCampo id="desde" error={errorsModalidad.desde} />
            </div>

            {errorModalidad && (
              <p className="alerta alerta--error" role="alert">
                {errorModalidad}
              </p>
            )}

            <h3 className="modal__subtitulo">Historial</h3>
            {errorHistorial ? (
              <p className="alerta alerta--error">
                {errorHistorial}{' '}
                <button type="button" className="boton-enlace" onClick={() => cargarHistorial(propiedadModalidad)}>
                  Reintentar
                </button>
              </p>
            ) : historial === null ? (
              <p className="texto-suave" role="status">
                Cargando historial…
              </p>
            ) : historial.length === 0 ? (
              <p className="texto-suave">Sin períodos registrados.</p>
            ) : (
              <ul className="lista-historial">
                {historial.map((periodo) => (
                  <li key={periodo.id}>
                    <strong>{etiquetaCodigo(periodo.tipo_renta)}</strong>: {fecha(periodo.desde)} — {periodo.hasta ? fecha(periodo.hasta) : 'vigente'}
                  </li>
                ))}
              </ul>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setPropiedadModalidad(null)} disabled={guardandoModalidad}>
                Cerrar
              </button>
              <button type="submit" disabled={guardandoModalidad} aria-busy={guardandoModalidad}>
                {guardandoModalidad ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
