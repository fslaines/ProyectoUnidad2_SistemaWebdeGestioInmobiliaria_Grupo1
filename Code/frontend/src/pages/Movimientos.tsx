import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { useCatalogos } from '../hooks/useCatalogos'

interface Propiedad {
  id: string
  nombre: string
}

interface Movimiento {
  id: string
  tipo: 'ingreso' | 'egreso'
  categoria: string
  fecha: string
  valor: string
  descripcion: string | null
}

const mesActual = new Date().toISOString().slice(0, 7)

const esquemaMovimiento = z.object({
  tipo: z.enum(['ingreso', 'egreso']),
  categoria: z.string().min(1, 'Selecciona una categoría'),
  fecha: z.string().min(1, 'La fecha es obligatoria'),
  valor: z.coerce.number().positive('El valor debe ser mayor a 0'),
  descripcion: z.string().optional(),
})

type FormularioMovimiento = z.output<typeof esquemaMovimiento>
type FormularioMovimientoEntrada = z.input<typeof esquemaMovimiento>

export function Movimientos() {
  const catalogos = useCatalogos()
  const [propiedades, setPropiedades] = useState<Propiedad[]>([])
  const [propiedadId, setPropiedadId] = useState('')
  const [mes, setMes] = useState(mesActual)
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [resumen, setResumen] = useState({ ingresos: 0, egresos: 0, saldo: 0 })
  const [cargandoPropiedades, setCargandoPropiedades] = useState(true)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [movimientoEdicion, setMovimientoEdicion] = useState<Movimiento | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  useEffect(() => {
    api.get<Propiedad[]>('/propiedades').then((respuesta) => {
      const ordenadas = [...respuesta.data].sort((a, b) => a.nombre.localeCompare(b.nombre))
      setPropiedades(ordenadas)
      setCargandoPropiedades(false)
      if (ordenadas[0]) setPropiedadId(ordenadas[0].id)
    })
  }, [])

  async function cargarMovimientos() {
    if (!propiedadId) return
    const [resLista, resResumen] = await Promise.all([
      api.get<Movimiento[]>('/movimientos', { params: { propiedad_id: propiedadId, mes } }),
      api.get('/movimientos/resumen', { params: { propiedad_id: propiedadId, mes } }),
    ])
    setMovimientos(resLista.data)
    setResumen(resResumen.data)
  }

  useEffect(() => {
    cargarMovimientos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propiedadId, mes])

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormularioMovimientoEntrada, unknown, FormularioMovimiento>({ resolver: zodResolver(esquemaMovimiento) })
  const tipoSeleccionado = watch('tipo')

  function abrirAlta() {
    setMovimientoEdicion(null)
    setErrorFormulario(null)
    reset({ tipo: 'ingreso', categoria: '', fecha: new Date().toISOString().slice(0, 10), valor: 0, descripcion: '' })
    setModalAbierto(true)
  }

  function abrirEditar(movimiento: Movimiento) {
    setMovimientoEdicion(movimiento)
    setErrorFormulario(null)
    reset({
      tipo: movimiento.tipo,
      categoria: movimiento.categoria,
      fecha: movimiento.fecha.slice(0, 10),
      valor: Number(movimiento.valor),
      descripcion: movimiento.descripcion ?? '',
    })
    setModalAbierto(true)
  }

  async function guardarMovimiento(datos: FormularioMovimiento) {
    setErrorFormulario(null)
    try {
      if (movimientoEdicion) {
        await api.put(`/movimientos/${movimientoEdicion.id}`, { valor: datos.valor })
      } else {
        await api.post('/movimientos', { ...datos, propiedad_id: propiedadId })
      }
      setModalAbierto(false)
      await cargarMovimientos()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorFormulario(mensaje)
    }
  }

  if (cargandoPropiedades) return <p>Cargando…</p>

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Ingresos y egresos</h1>
        <button type="button" onClick={abrirAlta} disabled={!propiedadId}>
          Nuevo movimiento
        </button>
      </div>

      <div className="filtros">
        <select value={propiedadId} onChange={(e) => setPropiedadId(e.target.value)}>
          {propiedades.map((propiedad) => (
            <option key={propiedad.id} value={propiedad.id}>
              {propiedad.nombre}
            </option>
          ))}
        </select>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>

      <div className="kpis">
        <div className="kpi">
          <span className="kpi__valor">${resumen.ingresos.toFixed(2)}</span>
          <span className="kpi__etiqueta">Ingresos del mes</span>
        </div>
        <div className="kpi">
          <span className="kpi__valor">${resumen.egresos.toFixed(2)}</span>
          <span className="kpi__etiqueta">Egresos del mes</span>
        </div>
        <div className="kpi">
          <span className="kpi__valor">${resumen.saldo.toFixed(2)}</span>
          <span className="kpi__etiqueta">Saldo</span>
        </div>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Categoría</th>
              <th>Descripción</th>
              <th>Valor</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {movimientos.map((movimiento) => (
              <tr key={movimiento.id}>
                <td>{movimiento.fecha.slice(0, 10)}</td>
                <td style={{ textTransform: 'capitalize' }}>{movimiento.categoria}</td>
                <td>{movimiento.descripcion ?? '—'}</td>
                <td style={{ color: movimiento.tipo === 'ingreso' ? 'var(--color-exito)' : 'var(--color-peligro)' }}>
                  {movimiento.tipo === 'ingreso' ? '+' : '−'}${Number(movimiento.valor).toFixed(2)}
                </td>
                <td>
                  <button type="button" className="boton-secundario" onClick={() => abrirEditar(movimiento)}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalAbierto && (
        <div className="modal-fondo" onClick={() => setModalAbierto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{movimientoEdicion ? 'Editar valor del movimiento' : 'Nuevo movimiento'}</h2>
            <form onSubmit={handleSubmit(guardarMovimiento)} noValidate>
              {!movimientoEdicion && (
                <>
                  <div className="campo">
                    <label htmlFor="tipo">Tipo *</label>
                    <select id="tipo" {...register('tipo')}>
                      <option value="ingreso">Ingreso</option>
                      <option value="egreso">Egreso</option>
                    </select>
                  </div>
                  <div className="campo">
                    <label htmlFor="categoria">Categoría *</label>
                    <select id="categoria" {...register('categoria')}>
                      <option value="">Selecciona…</option>
                      {catalogos?.categoriaMovimiento
                        .filter((opcion) => opcion.tipo === tipoSeleccionado)
                        .map((opcion) => (
                          <option key={opcion.codigo} value={opcion.codigo}>
                            {opcion.etiqueta}
                          </option>
                        ))}
                    </select>
                    {errors.categoria && <p className="campo-error">{errors.categoria.message}</p>}
                  </div>
                  <div className="campo">
                    <label htmlFor="fecha">Fecha *</label>
                    <input id="fecha" type="date" {...register('fecha')} />
                    {errors.fecha && <p className="campo-error">{errors.fecha.message}</p>}
                  </div>
                  <div className="campo">
                    <label htmlFor="descripcion">Descripción</label>
                    <input id="descripcion" {...register('descripcion')} />
                  </div>
                </>
              )}
              <div className="campo">
                <label htmlFor="valor">Valor *</label>
                <input id="valor" type="number" step="0.01" {...register('valor')} />
                {errors.valor && <p className="campo-error">{errors.valor.message}</p>}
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
