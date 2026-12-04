import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { fecha, hoyIso, mensajeError, mes as nombreMes, mesActual, moneda } from '../lib/formato'

interface Movimiento {
  id: string
  tipo: 'ingreso' | 'egreso'
  categoria: string
  fecha: string
  valor: string
  descripcion: string | null
}

interface Resumen {
  ingresos: number
  egresos: number
  saldo: number
}

const esquemaMovimiento = z.object({
  tipo: z.enum(['ingreso', 'egreso']),
  categoria: z.string().min(1, 'Selecciona una categoría'),
  fecha: z.string().min(1, 'La fecha es obligatoria'),
  valor: z.coerce.number({ message: 'Ingresa un número' }).positive('El valor debe ser mayor a 0'),
  descripcion: z.string().optional(),
})

type FormularioMovimiento = z.output<typeof esquemaMovimiento>
type FormularioMovimientoEntrada = z.input<typeof esquemaMovimiento>

export function Movimientos() {
  const catalogos = useCatalogos()
  const opciones = useOpcionesPropiedades()
  const [params, setParams] = useSearchParams()
  const mes = params.get('mes') || mesActual()
  const propiedadId = params.get('propiedad') || opciones.datos?.[0]?.id || ''
  const propiedadNombre = opciones.datos?.find((p) => p.id === propiedadId)?.nombre ?? ''

  function actualizarParam(clave: string, valor: string) {
    setParams(
      (actual) => {
        const siguiente = new URLSearchParams(actual)
        siguiente.set(clave, valor)
        return siguiente
      },
      { replace: true },
    )
  }

  const consulta = useConsulta(
    async () => {
      const [resLista, resResumen, resCierre] = await Promise.all([
        api.get<Movimiento[]>('/movimientos', { params: { propiedad_id: propiedadId, mes } }),
        api.get<Resumen>('/movimientos/resumen', { params: { propiedad_id: propiedadId, mes } }),
        // El estado de cierre es informativo: si el rol no tiene permiso de cierre no bloquea la vista.
        api
          .get<{ estado: string }[]>('/cierre', { params: { propiedad_id: propiedadId, mes } })
          .then((r) => r.data)
          .catch(() => []),
      ])
      return { movimientos: resLista.data, resumen: resResumen.data, mesCerrado: resCierre[0]?.estado === 'cerrado' }
    },
    [propiedadId, mes],
    { activa: !!propiedadId },
  )
  const movimientos = consulta.datos?.movimientos ?? []
  const resumen = consulta.datos?.resumen ?? { ingresos: 0, egresos: 0, saldo: 0 }
  const mesCerrado = consulta.datos?.mesCerrado ?? false

  const { mensaje: confirmacion, confirmar } = useConfirmacion()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [movimientoEdicion, setMovimientoEdicion] = useState<Movimiento | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormularioMovimientoEntrada, unknown, FormularioMovimiento>({ resolver: zodResolver(esquemaMovimiento) })
  const tipoSeleccionado = watch('tipo')

  function abrirAlta() {
    setMovimientoEdicion(null)
    setErrorFormulario(null)
    const hoy = hoyIso()
    reset({ tipo: 'ingreso', categoria: '', fecha: hoy.startsWith(mes) ? hoy : `${mes}-01`, valor: undefined, descripcion: '' })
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
        confirmar(`Valor actualizado a ${moneda(datos.valor)}.`)
      } else {
        await api.post('/movimientos', { ...datos, propiedad_id: propiedadId })
        confirmar(`${datos.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} de ${moneda(datos.valor)} registrado en ${propiedadNombre}.`)
      }
      setModalAbierto(false)
      await consulta.recargar()
    } catch (error) {
      setErrorFormulario(mensajeError(error, 'No se pudo guardar el movimiento.'))
    }
  }

  if (opciones.cargandoInicial) return <EsqueletoTabla columnas={4} />
  if (opciones.error) return <EstadoError mensaje={opciones.error} onReintentar={opciones.recargar} />
  if (!opciones.datos?.length) {
    return (
      <div className="pagina">
        <h1>Ingresos y egresos</h1>
        <EstadoVacio titulo="No hay propiedades registradas">
          Los movimientos se registran por propiedad. Cuando exista al menos una, podrás registrar ingresos y egresos aquí.
        </EstadoVacio>
      </div>
    )
  }

  const periodo = nombreMes(mes)

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Ingresos y egresos</h1>
        <button type="button" onClick={abrirAlta} disabled={!propiedadId || mesCerrado || !consulta.datos}>
          <Icono nombre="mas" /> Nuevo movimiento
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="mov-propiedad">Propiedad</label>
          <select id="mov-propiedad" value={propiedadId} onChange={(e) => actualizarParam('propiedad', e.target.value)}>
            {opciones.datos.map((propiedad) => (
              <option key={propiedad.id} value={propiedad.id}>
                {propiedad.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="mov-mes">Mes</label>
          <input id="mov-mes" type="month" value={mes} onChange={(e) => e.target.value && actualizarParam('mes', e.target.value)} />
        </div>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {mesCerrado && (
        <div className="aviso-banner aviso-banner--neutral" role="note">
          <strong>Mes cerrado.</strong> {periodo} de {propiedadNombre} quedó en solo lectura: no se pueden registrar ni editar movimientos.
        </div>
      )}

      <section aria-labelledby="mov-totales">
        <h2 className="titulo-seccion" id="mov-totales">
          Totales de {periodo} · {propiedadNombre}
        </h2>
        <div className="kpis">
          <div className="kpi">
            <span className="kpi__etiqueta">Ingresos</span>
            <span className="kpi__valor cifra">{consulta.datos ? moneda(resumen.ingresos) : '—'}</span>
          </div>
          <div className="kpi">
            <span className="kpi__etiqueta">Egresos</span>
            <span className="kpi__valor cifra">{consulta.datos ? moneda(resumen.egresos) : '—'}</span>
          </div>
          <div className="kpi">
            <span className="kpi__etiqueta">Saldo</span>
            <span className={`kpi__valor cifra${resumen.saldo < 0 ? ' texto-peligro' : ''}`}>{consulta.datos ? moneda(resumen.saldo) : '—'}</span>
          </div>
        </div>
      </section>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : movimientos.length === 0 ? (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <EstadoVacio
            titulo={`Sin movimientos en ${periodo}`}
            accion={
              !mesCerrado && (
                <button type="button" onClick={abrirAlta}>
                  Registrar movimiento
                </button>
              )
            }
          >
            No hay ingresos ni egresos registrados para {propiedadNombre} en este mes.
          </EstadoVacio>
        </>
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <AreaTabla etiqueta={`Movimientos de ${propiedadNombre} en ${periodo}`} actualizando={consulta.actualizando}>
            <table className="tabla tabla--responsiva">
              <caption className="sr-only">
                Movimientos de {propiedadNombre} en {periodo}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Categoría</th>
                  <th scope="col" className="col-secundaria">
                    Descripción
                  </th>
                  <th scope="col" className="cifra">
                    Valor
                  </th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((movimiento) => (
                  <tr key={movimiento.id}>
                    <td>{fecha(movimiento.fecha)}</td>
                    <td>
                      {etiquetaCatalogo(catalogos?.categoriaMovimiento, movimiento.categoria)}
                      <span className="celda-detalle">{movimiento.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span>
                    </td>
                    <td className="col-secundaria">{movimiento.descripcion ?? '—'}</td>
                    <td className={`cifra ${movimiento.tipo === 'ingreso' ? 'texto-exito' : 'texto-peligro'}`}>
                      {movimiento.tipo === 'ingreso' ? '+' : '−'}
                      {moneda(movimiento.valor)}
                    </td>
                    <td className="celda-acciones">
                      <button
                        type="button"
                        className="boton-secundario boton-pequeno"
                        onClick={() => abrirEditar(movimiento)}
                        disabled={mesCerrado}
                        title={mesCerrado ? 'El mes está cerrado' : undefined}
                      >
                        Editar<span className="sr-only"> movimiento del {fecha(movimiento.fecha)}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AreaTabla>
        </>
      )}

      {modalAbierto && (
        <Dialogo
          titulo={movimientoEdicion ? 'Editar valor del movimiento' : 'Nuevo movimiento'}
          descripcion={`${propiedadNombre} · ${periodo}`}
          onCerrar={() => setModalAbierto(false)}
          bloqueado={isSubmitting}
        >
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
                  <select {...propsCampo('categoria', errors.categoria)} {...register('categoria')}>
                    <option value="">Selecciona…</option>
                    {catalogos?.categoriaMovimiento
                      .filter((opcion) => opcion.tipo === tipoSeleccionado)
                      .map((opcion) => (
                        <option key={opcion.codigo} value={opcion.codigo}>
                          {opcion.etiqueta}
                        </option>
                      ))}
                  </select>
                  <ErrorCampo id="categoria" error={errors.categoria} />
                </div>
                <div className="campo">
                  <label htmlFor="fecha">Fecha *</label>
                  <input type="date" {...propsCampo('fecha', errors.fecha)} {...register('fecha')} />
                  <ErrorCampo id="fecha" error={errors.fecha} />
                </div>
                <div className="campo">
                  <label htmlFor="descripcion">Descripción</label>
                  <input id="descripcion" {...register('descripcion')} />
                </div>
              </>
            )}
            {movimientoEdicion && (
              <p className="modal__cuerpo-texto">
                {movimientoEdicion.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} de {etiquetaCatalogo(catalogos?.categoriaMovimiento, movimientoEdicion.categoria).toLowerCase()} del{' '}
                {fecha(movimientoEdicion.fecha)}. Valor actual: <strong className="cifra">{moneda(movimientoEdicion.valor)}</strong>.
              </p>
            )}
            <div className="campo">
              <label htmlFor="valor">{movimientoEdicion ? 'Nuevo valor (USD) *' : 'Valor (USD) *'}</label>
              <input type="number" step="0.01" min="0" inputMode="decimal" {...propsCampo('valor', errors.valor)} {...register('valor')} />
              <ErrorCampo id="valor" error={errors.valor} />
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
