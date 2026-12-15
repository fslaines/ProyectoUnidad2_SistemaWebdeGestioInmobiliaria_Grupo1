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
import { camposError, fecha, hoyIso, mensajeError, mes as nombreMes, mesActual, moneda } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'

interface Movimiento {
  id: string
  tipo: 'ingreso' | 'egreso'
  categoria: string
  fecha: string
  valor: string
  descripcion: string | null
  monto_recibido_administrador: string
  contrato_id: string | null
}

interface Resumen {
  ingresos: number
  egresos: number
  saldo: number
}

const conCentavos = (valor: number) => Math.abs(Math.round(valor * 100) - valor * 100) < 1e-6

const esquemaMovimiento = z
  .object({
    tipo: z.enum(['ingreso', 'egreso']),
    categoria: z.string().min(1, 'Selecciona una categoría'),
    fecha: z.string().min(1, 'La fecha es obligatoria'),
    // Valor = cobro completo, aunque una parte la haya recibido directamente el administrador.
    valor: z.coerce
      .number({ message: 'Ingresa un número' })
      .positive('El valor debe ser mayor a 0')
      .refine(conCentavos, 'Usa como máximo 2 decimales (centavos)'),
    descripcion: z.string().optional(),
    deposito_directo: z.boolean().default(false),
    monto_recibido_administrador: z.preprocess(
      (v) => (v === '' || v == null ? undefined : v),
      z.coerce.number({ message: 'Ingresa un número' }).optional(),
    ),
  })
  .superRefine((datos, ctx) => {
    if (!datos.deposito_directo) return
    const monto = datos.monto_recibido_administrador
    const path = ['monto_recibido_administrador']
    if (monto === undefined || Number.isNaN(monto)) {
      ctx.addIssue({ code: 'custom', path, message: 'Indica cuánto recibió el administrador' })
    } else if (monto <= 0) {
      ctx.addIssue({ code: 'custom', path, message: 'Debe ser mayor que 0' })
    } else if (!conCentavos(monto)) {
      ctx.addIssue({ code: 'custom', path, message: 'Usa como máximo 2 decimales (centavos)' })
    } else if (Number.isFinite(datos.valor) && monto > datos.valor) {
      ctx.addIssue({ code: 'custom', path, message: `No puede superar el total del cobro (${moneda(datos.valor)})` })
    }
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
    setValue,
    setError,
    trigger,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<FormularioMovimientoEntrada, unknown, FormularioMovimiento>({
    resolver: zodResolver(esquemaMovimiento),
    mode: 'onTouched',
  })
  const tipoSeleccionado = watch('tipo')
  const categoriaSeleccionada = watch('categoria')
  const depositoDirecto = !!watch('deposito_directo')

  // Solo los cobros de alquiler (valor bruto de ganancias o reserva) admiten depósito directo al administrador.
  const esCobroAlquiler =
    tipoSeleccionado === 'ingreso' && !!catalogos?.categoriaMovimiento.find((c) => c.codigo === categoriaSeleccionada)?.es_alquiler

  function cambiarDeposito(marcado: boolean) {
    setValue('deposito_directo', marcado)
    // Al desmarcar, el monto recibido por el administrador vuelve a 0 (no se envía).
    if (!marcado) setValue('monto_recibido_administrador', undefined, { shouldValidate: false })
  }

  function abrirAlta() {
    setMovimientoEdicion(null)
    setErrorFormulario(null)
    const hoy = hoyIso()
    reset({
      tipo: 'ingreso',
      categoria: '',
      fecha: hoy.startsWith(mes) ? hoy : `${mes}-01`,
      valor: undefined,
      descripcion: '',
      deposito_directo: false,
      monto_recibido_administrador: undefined,
    })
    setModalAbierto(true)
  }

  function abrirEditar(movimiento: Movimiento) {
    const recibido = Number(movimiento.monto_recibido_administrador ?? 0)
    setMovimientoEdicion(movimiento)
    setErrorFormulario(null)
    reset({
      tipo: movimiento.tipo,
      categoria: movimiento.categoria,
      fecha: movimiento.fecha.slice(0, 10),
      valor: Number(movimiento.valor),
      descripcion: movimiento.descripcion ?? '',
      deposito_directo: recibido > 0,
      monto_recibido_administrador: recibido > 0 ? recibido : undefined,
    })
    setModalAbierto(true)
  }

  async function guardarMovimiento(datos: FormularioMovimiento) {
    setErrorFormulario(null)
    const deposito = esCobroAlquiler && datos.deposito_directo
    const monto = deposito ? datos.monto_recibido_administrador : undefined
    try {
      if (movimientoEdicion) {
        await api.put(`/movimientos/${movimientoEdicion.id}`, {
          valor: datos.valor,
          ...(esCobroAlquiler ? { deposito_directo: deposito, monto_recibido_administrador: monto } : {}),
        })
        confirmar(
          deposito
            ? `Cobro actualizado: ${moneda(datos.valor)}, de los que el administrador recibió ${moneda(monto)}.`
            : `Valor actualizado a ${moneda(datos.valor)}.`,
        )
      } else {
        await api.post('/movimientos', {
          tipo: datos.tipo,
          categoria: datos.categoria,
          fecha: datos.fecha,
          valor: datos.valor,
          descripcion: datos.descripcion,
          propiedad_id: propiedadId,
          deposito_directo: deposito,
          monto_recibido_administrador: monto,
        })
        confirmar(
          deposito
            ? `Ingreso de ${moneda(datos.valor)} registrado en ${propiedadNombre}; el administrador recibió ${moneda(monto)} directamente.`
            : `${datos.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} de ${moneda(datos.valor)} registrado en ${propiedadNombre}.`,
        )
      }
      setModalAbierto(false)
      await consulta.recargar()
    } catch (error) {
      const campos = camposError(error)
      let enCampo = false
      for (const [campo, mensaje] of Object.entries(campos)) {
        if (campo === 'valor' || campo === 'monto_recibido_administrador' || campo === 'categoria' || campo === 'fecha') {
          setError(campo, { type: 'server', message: mensaje }, { shouldFocus: !enCampo })
          enCampo = true
        }
      }
      if (!enCampo) setErrorFormulario(mensajeError(error, 'No se pudo guardar el movimiento.'))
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
  const registroValor = register('valor', {
    // Si el monto del administrador ya se validó, se revalida contra el nuevo total.
    onChange: () => getFieldState('monto_recibido_administrador').isTouched && trigger('monto_recibido_administrador'),
  })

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
                {propiedad.activa ? '' : ' (inactiva)'}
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
                {movimientos.map((movimiento) => {
                  const recibido = Number(movimiento.monto_recibido_administrador ?? 0)
                  return (
                    <tr key={movimiento.id}>
                      <td>{fecha(movimiento.fecha)}</td>
                      <td>
                        {etiquetaCatalogo(catalogos?.categoriaMovimiento, movimiento.categoria)}
                        <span className="celda-detalle">{movimiento.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span>
                      </td>
                      <td className="col-secundaria">{movimiento.descripcion ?? '—'}</td>
                      <td className="cifra">
                        <span className={movimiento.tipo === 'ingreso' ? 'texto-exito' : 'texto-peligro'}>
                          {movimiento.tipo === 'ingreso' ? '+' : '−'}
                          {moneda(movimiento.valor)}
                        </span>
                        {recibido > 0 && <span className="celda-detalle">Administrador recibió {moneda(recibido)}</span>}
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
                  )
                })}
              </tbody>
            </table>
          </AreaTabla>
        </>
      )}

      {modalAbierto && (
        <Dialogo
          titulo={movimientoEdicion ? 'Editar movimiento' : 'Nuevo movimiento'}
          descripcion={`${propiedadNombre} · ${periodo}`}
          onCerrar={() => setModalAbierto(false)}
          bloqueado={isSubmitting}
        >
          <form onSubmit={handleSubmit(guardarMovimiento)} noValidate>
            {!movimientoEdicion && (
              <>
                <div className="campo">
                  <label htmlFor="tipo">Tipo *</label>
                  <select id="tipo" {...register('tipo', { onChange: () => cambiarDeposito(false) })}>
                    <option value="ingreso">Ingreso</option>
                    <option value="egreso">Egreso</option>
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="categoria">Categoría *</label>
                  <select {...propsCampo('categoria', errors.categoria)} {...register('categoria', { onChange: () => cambiarDeposito(false) })}>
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
                {movimientoEdicion.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} de{' '}
                {etiquetaCatalogo(catalogos?.categoriaMovimiento, movimientoEdicion.categoria).toLowerCase()} del {fecha(movimientoEdicion.fecha)}.
                Valor actual: <strong className="cifra">{moneda(movimientoEdicion.valor)}</strong>.
              </p>
            )}

            <div className="campo-importe">
              <div className="campo">
                <label htmlFor="valor">{movimientoEdicion ? 'Valor (USD) *' : esCobroAlquiler ? 'Total del cobro (USD) *' : 'Valor (USD) *'}</label>
                <input type="number" step="0.01" {...sinNegativos} inputMode="decimal" {...propsCampo('valor', errors.valor)} {...registroValor} />
                <ErrorCampo id="valor" error={errors.valor} />
              </div>
              {esCobroAlquiler && (
                <div className="campo campo--casilla">
                  <label htmlFor="deposito_directo">
                    <input
                      id="deposito_directo"
                      type="checkbox"
                      className="casilla"
                      checked={depositoDirecto}
                      onChange={(e) => cambiarDeposito(e.target.checked)}
                    />
                    El cliente depositó directamente al administrador
                  </label>
                </div>
              )}
            </div>

            {esCobroAlquiler && depositoDirecto && (
              <div className="campo">
                <label htmlFor="monto_recibido_administrador">Monto recibido por el administrador (USD) *</label>
                <input
                  type="number"
                  step="0.01"
                  {...sinNegativos}
                  min="0.01"
                  inputMode="decimal"
                  aria-describedby="monto_recibido_administrador-ayuda"
                  {...propsCampo('monto_recibido_administrador', errors.monto_recibido_administrador)}
                  {...register('monto_recibido_administrador')}
                />
                <ErrorCampo id="monto_recibido_administrador" error={errors.monto_recibido_administrador} />
                <p className="campo-ayuda" id="monto_recibido_administrador-ayuda">
                  Es parte del total del cobro: se descuenta de la comisión del administrador en la liquidación del mes.
                </p>
              </div>
            )}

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
