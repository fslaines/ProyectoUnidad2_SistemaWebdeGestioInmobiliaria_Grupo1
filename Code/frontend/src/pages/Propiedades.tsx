import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { useCatalogos } from '../hooks/useCatalogos'
import { usePaginacion } from '../hooks/usePaginacion'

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
    nombre: z.string().min(1, 'El nombre es obligatorio'),
    ubicacion: z.string().min(1, 'La ubicación es obligatoria'),
    clasificacion: z.string().min(1, 'Selecciona una clasificación'),
    metros_cuadrados: z.coerce.number().positive('Debe ser mayor a 0'),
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
  nombre: z.string().min(1, 'El nombre es obligatorio'),
  ubicacion: z.string().min(1, 'La ubicación es obligatoria'),
  clasificacion: z.string().min(1, 'Selecciona una clasificación'),
  metros_cuadrados: z.coerce.number().positive('Debe ser mayor a 0'),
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

const ETIQUETA_ESTADO: Record<Propiedad['estado'], string> = {
  rentada: 'etiqueta--activo',
  libre: 'etiqueta--info',
  mantenimiento: 'etiqueta--advertencia',
}

export function Propiedades() {
  const catalogos = useCatalogos()
  const [propiedades, setPropiedades] = useState<Propiedad[]>([])
  const [cargando, setCargando] = useState(true)
  const [filtroTipoRenta, setFiltroTipoRenta] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')

  const [modalAltaAbierto, setModalAltaAbierto] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const [propiedadModalidad, setPropiedadModalidad] = useState<Propiedad | null>(null)
  const [historial, setHistorial] = useState<PeriodoModalidad[]>([])
  const [errorModalidad, setErrorModalidad] = useState<string | null>(null)

  const [propiedadEditar, setPropiedadEditar] = useState<Propiedad | null>(null)
  const [errorEditar, setErrorEditar] = useState<string | null>(null)

  async function cargarPropiedades() {
    setCargando(true)
    const params: Record<string, string> = {}
    if (filtroTipoRenta) params.tipo_renta = filtroTipoRenta
    if (filtroEstado) params.estado = filtroEstado
    const { data } = await api.get<Propiedad[]>('/propiedades', { params })
    setPropiedades(data)
    setCargando(false)
  }

  useEffect(() => {
    cargarPropiedades()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroTipoRenta, filtroEstado])

  const kpis = useMemo(
    () => ({
      total: propiedades.length,
      rentadas: propiedades.filter((p) => p.estado === 'rentada').length,
      libres: propiedades.filter((p) => p.estado === 'libre').length,
      mantenimiento: propiedades.filter((p) => p.estado === 'mantenimiento').length,
    }),
    [propiedades],
  )

  const { itemsPagina, pagina, totalPaginas, siguiente, anterior } = usePaginacion(propiedades, 8)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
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
      await cargarPropiedades()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorFormulario(mensaje)
    }
  }

  const {
    register: registrarEditar,
    handleSubmit: handleSubmitEditar,
    reset: resetEditar,
    formState: { errors: errorsEditar },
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
      await cargarPropiedades()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorEditar(mensaje)
    }
  }

  const {
    register: registrarModalidad,
    handleSubmit: handleSubmitModalidad,
    reset: resetModalidad,
    formState: { errors: errorsModalidad },
  } = useForm<FormularioModalidad>({ resolver: zodResolver(esquemaModalidad) })

  async function abrirModalidad(propiedad: Propiedad) {
    setPropiedadModalidad(propiedad)
    setErrorModalidad(null)
    resetModalidad({ tipo_renta: propiedad.tipo_renta ?? '', desde: new Date().toISOString().slice(0, 10) })
    const { data } = await api.get<PeriodoModalidad[]>(`/propiedades/${propiedad.id}/modalidad`)
    setHistorial(data)
  }

  async function guardarModalidad(datos: FormularioModalidad) {
    if (!propiedadModalidad) return
    setErrorModalidad(null)
    try {
      await api.patch(`/propiedades/${propiedadModalidad.id}/modalidad`, datos)
      setPropiedadModalidad(null)
      await cargarPropiedades()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo cambiar la modalidad'
      setErrorModalidad(mensaje)
    }
  }

  if (cargando && propiedades.length === 0) return <p>Cargando…</p>

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Propiedades</h1>
        <button type="button" onClick={abrirAlta}>
          Nueva propiedad
        </button>
      </div>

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

      <div className="filtros">
        <select value={filtroTipoRenta} onChange={(e) => setFiltroTipoRenta(e.target.value)}>
          <option value="">Todos los tipos de renta</option>
          {catalogos?.tipoRenta.map((opcion) => (
            <option key={opcion.codigo} value={opcion.codigo}>
              {opcion.etiqueta}
            </option>
          ))}
        </select>
        <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          <option value="rentada">Rentada</option>
          <option value="libre">Libre</option>
          <option value="mantenimiento">Mantenimiento</option>
        </select>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Ubicación</th>
              <th>Clasificación</th>
              <th>m²</th>
              <th>Tipo de renta</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {itemsPagina.map((propiedad) => (
              <tr key={propiedad.id}>
                <td>{propiedad.nombre}</td>
                <td>{propiedad.ubicacion}</td>
                <td style={{ textTransform: 'capitalize' }}>{propiedad.clasificacion.replace('_', ' ')}</td>
                <td>{propiedad.metros_cuadrados}</td>
                <td style={{ textTransform: 'capitalize' }}>{propiedad.tipo_renta ?? '—'}</td>
                <td>
                  <span className={`etiqueta ${ETIQUETA_ESTADO[propiedad.estado]}`}>{propiedad.estado}</span>
                </td>
                <td>
                  <button type="button" className="boton-secundario" onClick={() => abrirEditar(propiedad)}>
                    Editar
                  </button>{' '}
                  <button type="button" className="boton-secundario" onClick={() => abrirModalidad(propiedad)}>
                    Cambiar modalidad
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

      {modalAltaAbierto && (
        <div className="modal-fondo" onClick={() => setModalAltaAbierto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Nueva propiedad</h2>
            <form onSubmit={handleSubmit(guardarPropiedad)} noValidate>
              <div className="campo">
                <label htmlFor="nombre">Nombre *</label>
                <input id="nombre" {...register('nombre')} />
                {errors.nombre && <p className="campo-error">{errors.nombre.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="ubicacion">Ubicación *</label>
                <input id="ubicacion" {...register('ubicacion')} />
                {errors.ubicacion && <p className="campo-error">{errors.ubicacion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="clasificacion">Clasificación *</label>
                <select id="clasificacion" {...register('clasificacion')}>
                  <option value="">Selecciona…</option>
                  {catalogos?.clasificacion.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                {errors.clasificacion && <p className="campo-error">{errors.clasificacion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="metros_cuadrados">Metros cuadrados *</label>
                <input id="metros_cuadrados" type="number" step="0.01" {...register('metros_cuadrados')} />
                {errors.metros_cuadrados && <p className="campo-error">{errors.metros_cuadrados.message}</p>}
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
                  <select id="tipo_renta" {...register('tipo_renta')}>
                    <option value="">Selecciona…</option>
                    {catalogos?.tipoRenta.map((opcion) => (
                      <option key={opcion.codigo} value={opcion.codigo}>
                        {opcion.etiqueta}
                      </option>
                    ))}
                  </select>
                  {errors.tipo_renta && <p className="campo-error">{errors.tipo_renta.message}</p>}
                </div>
              )}

              {errorFormulario && <p className="campo-error">{errorFormulario}</p>}

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setModalAltaAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {propiedadEditar && (
        <div className="modal-fondo" onClick={() => setPropiedadEditar(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Editar propiedad — {propiedadEditar.nombre}</h2>
            <form onSubmit={handleSubmitEditar(guardarEdicion)} noValidate>
              <div className="campo">
                <label htmlFor="editar_nombre">Nombre *</label>
                <input id="editar_nombre" {...registrarEditar('nombre')} />
                {errorsEditar.nombre && <p className="campo-error">{errorsEditar.nombre.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="editar_ubicacion">Ubicación *</label>
                <input id="editar_ubicacion" {...registrarEditar('ubicacion')} />
                {errorsEditar.ubicacion && <p className="campo-error">{errorsEditar.ubicacion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="editar_clasificacion">Clasificación *</label>
                <select id="editar_clasificacion" {...registrarEditar('clasificacion')}>
                  {catalogos?.clasificacion.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                {errorsEditar.clasificacion && <p className="campo-error">{errorsEditar.clasificacion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="editar_metros_cuadrados">Metros cuadrados *</label>
                <input id="editar_metros_cuadrados" type="number" step="0.01" {...registrarEditar('metros_cuadrados')} />
                {errorsEditar.metros_cuadrados && <p className="campo-error">{errorsEditar.metros_cuadrados.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="editar_infraestructura">Infraestructura</label>
                <input id="editar_infraestructura" {...registrarEditar('infraestructura')} />
              </div>
              <div className="campo">
                <label htmlFor="editar_estado">Estado *</label>
                <select id="editar_estado" {...registrarEditar('estado')}>
                  <option value="libre">Libre</option>
                  <option value="rentada">Rentada</option>
                  <option value="mantenimiento">Mantenimiento</option>
                </select>
                {propiedadEditar.tipo_renta && (
                  <p style={{ fontSize: 12, color: 'var(--color-texto-tenue, #777)', marginTop: 4 }}>
                    Tipo de renta actual: {propiedadEditar.tipo_renta} (usa "Cambiar modalidad" para cambiarlo)
                  </p>
                )}
              </div>

              {errorEditar && <p className="campo-error">{errorEditar}</p>}

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setPropiedadEditar(null)}>
                  Cancelar
                </button>
                <button type="submit">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {propiedadModalidad && (
        <div className="modal-fondo" onClick={() => setPropiedadModalidad(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Cambiar modalidad — {propiedadModalidad.nombre}</h2>
            <form onSubmit={handleSubmitModalidad(guardarModalidad)} noValidate>
              <div className="campo">
                <label htmlFor="nueva_modalidad">Nuevo tipo de renta</label>
                <select id="nueva_modalidad" {...registrarModalidad('tipo_renta')}>
                  <option value="">Selecciona…</option>
                  {catalogos?.tipoRenta.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                {errorsModalidad.tipo_renta && <p className="campo-error">{errorsModalidad.tipo_renta.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="desde">Vigente desde</label>
                <input id="desde" type="date" {...registrarModalidad('desde')} />
                {errorsModalidad.desde && <p className="campo-error">{errorsModalidad.desde.message}</p>}
              </div>

              {errorModalidad && <p className="campo-error">{errorModalidad}</p>}

              <h3 style={{ fontSize: 14, marginTop: 16 }}>Historial</h3>
              <ul style={{ fontSize: 13, paddingLeft: 18 }}>
                {historial.map((periodo) => (
                  <li key={periodo.id}>
                    {periodo.tipo_renta}: {periodo.desde} — {periodo.hasta ?? 'vigente'}
                  </li>
                ))}
              </ul>

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setPropiedadModalidad(null)}>
                  Cerrar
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
