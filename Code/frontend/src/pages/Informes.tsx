import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { CampoPdf } from '../components/CampoPdf'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { DetalleInforme } from '../components/DetalleInforme'
import { Dialogo } from '../components/Dialogo'
import {
  calcularReserva,
  EditorReservas,
  reservaVacia,
  validarReserva,
  type ErroresReserva,
  type ReservaBorrador,
} from '../components/EditorReservas'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { Liquidacion, textoSaldo, type DatosLiquidacion } from '../components/Liquidacion'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { mensajeError, mes as nombreMes, mesActual, moneda, porcentaje } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'

interface Informe {
  id: string
  mes: string
  ingreso_bruto: string
  porcentaje_aplicado: string
  comision: string
  reservas: number
  recibido_administrador: string | null
  saldo: string | null
}

interface Novedad {
  id: string
  mes: string
  tipo: string
  descripcion: string
  costo: string
}

interface ContratoAdministracion {
  tipo: string
  estado: string
  porcentaje_comision: string | null
}

// Con detalle por reserva el ingreso bruto no se escribe: la base es la suma de «Reserva neto».
const esquemaInforme = z.object({
  mes: z.string().min(1, 'El mes es obligatorio'),
  ingreso_bruto: z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number({ message: 'Ingresa un número' }).optional()),
  dias_disponibles: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.coerce.number({ message: 'Ingresa un número' }).int('Número entero').min(1, 'Entre 1 y 31').max(31, 'Entre 1 y 31').optional(),
  ),
})
type FormularioInforme = z.output<typeof esquemaInforme>
type FormularioInformeEntrada = z.input<typeof esquemaInforme>

const esquemaNovedad = z.object({
  mes: z.string().min(1, 'El mes es obligatorio'),
  tipo: z.string().min(1, 'Selecciona un tipo'),
  descripcion: z.string().trim().min(1, 'La descripción es obligatoria'),
  costo: z.coerce.number({ message: 'Ingresa un número' }).min(0, 'No puede ser negativo').default(0),
})
type FormularioNovedad = z.output<typeof esquemaNovedad>
type FormularioNovedadEntrada = z.input<typeof esquemaNovedad>

const textoMes = (valor: string | null | undefined) => (valor ? nombreMes(valor.slice(0, 7)) : '—')

export function Informes() {
  const catalogos = useCatalogos()
  const opciones = useOpcionesPropiedades()
  const [params, setParams] = useSearchParams()
  const propiedadId = params.get('propiedad') || opciones.datos?.[0]?.id || ''
  const propiedadNombre = opciones.datos?.find((p) => p.id === propiedadId)?.nombre ?? ''
  const mesLiquidacion = params.get('mes') || mesActual()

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

  // Liquidación con el administrador del mes elegido (misma consulta que muestra Cierre de mes).
  const consultaLiquidacion = useConsulta(
    () => api.get<DatosLiquidacion>('/informes/liquidacion', { params: { propiedad_id: propiedadId, mes: mesLiquidacion } }).then((r) => r.data),
    [propiedadId, mesLiquidacion],
    { activa: !!propiedadId },
  )
  const [informeDetalle, setInformeDetalle] = useState<Informe | null>(null)

  const consulta = useConsulta(
    async () => {
      const [resInformes, resNovedades, porcentajeVigente] = await Promise.all([
        api.get<Informe[]>('/informes', { params: { propiedad_id: propiedadId } }),
        api.get<Novedad[]>('/novedades', { params: { propiedad_id: propiedadId } }),
        // Informativo: si el rol no tiene permiso de contratos, la comisión se calcula en el servidor igual.
        api
          .get<ContratoAdministracion[]>('/contratos', { params: { propiedad_id: propiedadId } })
          .then((r) => {
            const vigente = r.data.find((c) => c.tipo === 'administracion' && c.estado !== 'terminado')
            return vigente?.porcentaje_comision != null ? Number(vigente.porcentaje_comision) : null
          })
          .catch(() => undefined),
      ])
      return { informes: resInformes.data, novedades: resNovedades.data, porcentajeVigente }
    },
    [propiedadId],
    { activa: !!propiedadId },
  )
  const informes = consulta.datos?.informes ?? []
  const novedades = consulta.datos?.novedades ?? []
  const porcentajeVigente = consulta.datos?.porcentajeVigente

  const { mensaje: confirmacion, confirmar } = useConfirmacion()

  // ---------- Informe ----------
  const [modalInforme, setModalInforme] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)
  const [errorInforme, setErrorInforme] = useState<string | null>(null)
  const [mesCerrado, setMesCerrado] = useState(false)

  const [porReserva, setPorReserva] = useState(false)
  const [reservas, setReservas] = useState<ReservaBorrador[]>([])
  const [erroresReservas, setErroresReservas] = useState<Record<string, ErroresReserva>>({})

  const {
    register: registrarInforme,
    handleSubmit: enviarInforme,
    reset: resetInforme,
    watch: vigilarInforme,
    setError: marcarErrorInforme,
    setFocus: enfocarInforme,
    formState: { errors: errorsInforme, isSubmitting: guardandoInforme },
  } = useForm<FormularioInformeEntrada, unknown, FormularioInforme>({ resolver: zodResolver(esquemaInforme), mode: 'onTouched' })
  const mesInforme = vigilarInforme('mes')
  const baseReservas = reservas.reduce((suma, r) => suma + calcularReserva(r).neto, 0) / 100
  const ingresoBruto = porReserva ? baseReservas : Number(vigilarInforme('ingreso_bruto') || 0)

  function validarFilaReserva(clave: string) {
    const reserva = reservas.find((r) => r.clave === clave)
    if (!reserva) return
    setErroresReservas((actual) => ({ ...actual, [clave]: validarReserva(reserva, mesInforme ?? '') }))
  }

  useEffect(() => {
    if (!modalInforme || !propiedadId || !mesInforme) return
    let vigente = true
    api
      .get<{ estado: string }[]>('/cierre', { params: { propiedad_id: propiedadId, mes: mesInforme } })
      .then((r) => vigente && setMesCerrado(r.data[0]?.estado === 'cerrado'))
      .catch(() => vigente && setMesCerrado(false))
    return () => {
      vigente = false
    }
  }, [modalInforme, propiedadId, mesInforme])

  function abrirInforme() {
    setErrorInforme(null)
    setErrorArchivo(null)
    setArchivo(null)
    setMesCerrado(false)
    setPorReserva(false)
    setReservas([])
    setErroresReservas({})
    resetInforme({ mes: mesActual(), ingreso_bruto: undefined, dias_disponibles: undefined })
    setModalInforme(true)
  }

  async function guardarInforme(datos: FormularioInforme) {
    setErrorInforme(null)
    const formData = new FormData()
    formData.append('propiedad_id', propiedadId)
    formData.append('mes', datos.mes)
    if (datos.dias_disponibles) formData.append('dias_disponibles', String(datos.dias_disponibles))

    if (porReserva) {
      const errores = Object.fromEntries(reservas.map((r) => [r.clave, validarReserva(r, datos.mes)]))
      setErroresReservas(errores)
      const primera = reservas.findIndex((r) => Object.keys(errores[r.clave]).length)
      if (!reservas.length) {
        setErrorInforme('Agrega al menos una reserva o registra el ingreso bruto sin detalle.')
        return
      }
      if (primera >= 0) {
        const campo = Object.keys(errores[reservas[primera].clave])[0]
        document.getElementById(`reserva-${primera}-${campo}`)?.focus()
        return
      }
      if (baseReservas <= 0) {
        setErrorInforme('La suma de «Reserva neto» debe ser mayor a 0.')
        return
      }
      formData.append(
        'reservas',
        JSON.stringify(
          reservas.map((r) => ({
            codigo: r.codigo.trim(),
            fecha_inicio: r.fecha_inicio,
            fecha_fin: r.fecha_fin,
            noches: Number(r.noches),
            ingreso_bruto: Number(r.ingreso_bruto),
            tarifa_servicio: Number(r.tarifa_servicio || 0),
            tarifa_limpieza: Number(r.tarifa_limpieza || 0),
          })),
        ),
      )
    } else {
      if (!(datos.ingreso_bruto && datos.ingreso_bruto > 0)) {
        marcarErrorInforme('ingreso_bruto', { message: 'El ingreso bruto debe ser mayor a 0' })
        enfocarInforme('ingreso_bruto')
        return
      }
      formData.append('ingreso_bruto', String(datos.ingreso_bruto))
    }
    if (!archivo) {
      setErrorArchivo('Adjunta el informe en PDF.')
      return
    }
    formData.append('pdf', archivo)
    try {
      await api.post('/informes', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setModalInforme(false)
      confirmar(`Informe de ${textoMes(datos.mes)} registrado para ${propiedadNombre}.`)
      await Promise.all([consulta.recargar(), consultaLiquidacion.recargar()])
    } catch (error) {
      const mensaje = mensajeError(error, 'No se pudo guardar el informe.')
      if (/pdf/i.test(mensaje)) setErrorArchivo(mensaje)
      else setErrorInforme(mensaje)
    }
  }

  // ---------- Novedad ----------
  const [modalNovedad, setModalNovedad] = useState(false)
  const [errorNovedad, setErrorNovedad] = useState<string | null>(null)
  const {
    register: registrarNovedad,
    handleSubmit: enviarNovedad,
    reset: resetNovedad,
    formState: { errors: errorsNovedad, isSubmitting: guardandoNovedad },
  } = useForm<FormularioNovedadEntrada, unknown, FormularioNovedad>({ resolver: zodResolver(esquemaNovedad) })

  function abrirNovedad() {
    setErrorNovedad(null)
    resetNovedad({ mes: mesActual(), tipo: '', descripcion: '', costo: undefined })
    setModalNovedad(true)
  }

  async function guardarNovedad(datos: FormularioNovedad) {
    setErrorNovedad(null)
    try {
      await api.post('/novedades', { ...datos, propiedad_id: propiedadId })
      setModalNovedad(false)
      confirmar(`Novedad registrada en ${propiedadNombre}.`)
      await consulta.recargar()
    } catch (error) {
      setErrorNovedad(mensajeError(error, 'No se pudo guardar la novedad.'))
    }
  }

  // ---------- PDF ----------
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null)
  async function descargarPdf(informe: Informe) {
    setErrorDescarga(null)
    try {
      const respuesta = await api.get(`/informes/${informe.id}/pdf`, { responseType: 'blob' })
      const url = URL.createObjectURL(respuesta.data as Blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `informe-${propiedadNombre}-${informe.mes.slice(0, 7)}.pdf`
      enlace.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setErrorDescarga(mensajeError(error, 'No se pudo descargar el PDF del informe.'))
    }
  }

  if (opciones.cargandoInicial) return <EsqueletoTabla columnas={4} />
  if (opciones.error) return <EstadoError mensaje={opciones.error} onReintentar={opciones.recargar} />
  if (!opciones.datos?.length) {
    return (
      <div className="pagina">
        <h1>Informes y novedades</h1>
        <EstadoVacio titulo="No hay propiedades registradas">Los informes se registran por propiedad.</EstadoVacio>
      </div>
    )
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Informes y novedades</h1>
        <div className="grupo-botones">
          <button type="button" className="boton-secundario" onClick={abrirNovedad} disabled={!propiedadId}>
            Registrar novedad
          </button>
          <button type="button" onClick={abrirInforme} disabled={!propiedadId}>
            <Icono nombre="mas" /> Nuevo informe
          </button>
        </div>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />
      {errorDescarga && (
        <p className="alerta alerta--error" role="alert">
          {errorDescarga}
        </p>
      )}

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="inf-propiedad">Propiedad</label>
          <select id="inf-propiedad" value={propiedadId} onChange={(e) => actualizarParam('propiedad', e.target.value)}>
            {opciones.datos.map((propiedad) => (
              <option key={propiedad.id} value={propiedad.id}>
                {propiedad.nombre}
                {propiedad.activa ? '' : ' (inactiva)'}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="liq-mes">Mes de la liquidación</label>
          <input id="liq-mes" type="month" value={mesLiquidacion} onChange={(e) => e.target.value && actualizarParam('mes', e.target.value)} />
        </div>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}

          <section className="seccion" aria-labelledby="liq-titulo">
            <h2 id="liq-titulo" className="seccion__titulo">
              Liquidación con el administrador · {textoMes(mesLiquidacion)}
            </h2>
            {consultaLiquidacion.cargandoInicial ? (
              <EsqueletoTabla columnas={2} />
            ) : consultaLiquidacion.error && !consultaLiquidacion.datos ? (
              <EstadoError mensaje={consultaLiquidacion.error} onReintentar={consultaLiquidacion.recargar} />
            ) : consultaLiquidacion.datos ? (
              <Liquidacion
                datos={consultaLiquidacion.datos}
                sinDatos={`Sin cobros de alquiler ni informe con contrato de administración en ${textoMes(mesLiquidacion)}.`}
              />
            ) : null}
          </section>

          <section className="seccion" aria-labelledby="inf-titulo">
            <h2 id="inf-titulo" className="seccion__titulo">
              Informes mensuales · {propiedadNombre}
            </h2>
            {informes.length === 0 ? (
              <EstadoVacio titulo="Sin informes registrados">
                El informe mensual registra el ingreso bruto y calcula la comisión de administración.
              </EstadoVacio>
            ) : (
              <AreaTabla etiqueta={`Informes mensuales de ${propiedadNombre}`} actualizando={consulta.actualizando}>
                <table className="tabla tabla--responsiva">
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      <th scope="col" className="cifra">
                        Ingreso bruto
                      </th>
                      <th scope="col" className="cifra col-secundaria">
                        % aplicado
                      </th>
                      <th scope="col" className="cifra">
                        Comisión
                      </th>
                      <th scope="col" className="cifra col-secundaria">
                        Liquidación
                      </th>
                      <th scope="col">
                        <span className="sr-only">Acciones</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {informes.map((informe) => {
                      const saldo = informe.saldo != null ? textoSaldo(informe.saldo) : null
                      return (
                        <tr key={informe.id}>
                          <td className="primera-mayuscula">
                            {textoMes(informe.mes)}
                            {informe.reservas > 0 && (
                              <span className="celda-detalle">
                                {informe.reservas} {informe.reservas === 1 ? 'reserva' : 'reservas'}
                              </span>
                            )}
                          </td>
                          <td className="cifra">{moneda(informe.ingreso_bruto)}</td>
                          <td className="cifra col-secundaria">{porcentaje(informe.porcentaje_aplicado)}</td>
                          <td className="cifra">{moneda(informe.comision)}</td>
                          <td className="cifra col-secundaria">
                            {saldo ? (
                              <>
                                {saldo.importe}
                                <span className="celda-detalle">{saldo.etiqueta}</span>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="celda-acciones">
                            <div className="acciones-fila">
                              <button type="button" className="boton-secundario boton-pequeno" onClick={() => setInformeDetalle(informe)}>
                                Ver detalle<span className="sr-only"> del informe de {textoMes(informe.mes)}</span>
                              </button>
                              <button type="button" className="boton-secundario boton-pequeno" onClick={() => descargarPdf(informe)}>
                                PDF<span className="sr-only"> del informe de {textoMes(informe.mes)}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </AreaTabla>
            )}
          </section>

          <section className="seccion" aria-labelledby="nov-titulo">
            <h2 id="nov-titulo" className="seccion__titulo">
              Novedades (daños o reposición) · {propiedadNombre}
            </h2>
            {novedades.length === 0 ? (
              <EstadoVacio titulo="Sin novedades registradas">Registra daños o reposiciones para descontarlos del informe.</EstadoVacio>
            ) : (
              <AreaTabla etiqueta={`Novedades de ${propiedadNombre}`} actualizando={consulta.actualizando}>
                <table className="tabla tabla--responsiva">
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      <th scope="col" className="col-secundaria">
                        Tipo
                      </th>
                      <th scope="col">Descripción</th>
                      <th scope="col" className="cifra">
                        Costo
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {novedades.map((novedad) => (
                      <tr key={novedad.id}>
                        <td className="primera-mayuscula">{textoMes(novedad.mes)}</td>
                        <td className="col-secundaria">{etiquetaCatalogo(catalogos?.tipoNovedad, novedad.tipo)}</td>
                        <td>
                          {novedad.descripcion}
                          <span className="celda-detalle-movil">{etiquetaCatalogo(catalogos?.tipoNovedad, novedad.tipo)}</span>
                        </td>
                        <td className="cifra">{moneda(novedad.costo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </AreaTabla>
            )}
          </section>
        </>
      )}

      {modalInforme && (
        <Dialogo
          titulo="Nuevo informe mensual"
          descripcion={propiedadNombre}
          onCerrar={() => setModalInforme(false)}
          bloqueado={guardandoInforme}
          ancho="amplio"
          className={porReserva ? 'modal--informe' : undefined}
        >
          <form onSubmit={enviarInforme(guardarInforme)} noValidate>
            <div className="campo campo--casilla">
              <label htmlFor="por_reserva">
                <input
                  id="por_reserva"
                  type="checkbox"
                  className="casilla"
                  checked={porReserva}
                  onChange={(e) => {
                    setPorReserva(e.target.checked)
                    if (e.target.checked && !reservas.length) setReservas([reservaVacia(mesInforme ?? '')])
                  }}
                />
                Detallar por reserva (informe de renta temporal)
              </label>
            </div>
            <div className="rejilla-formulario">
              <div className="campo">
                <label htmlFor="mes">Mes *</label>
                <input type="month" {...propsCampo('mes', errorsInforme.mes)} {...registrarInforme('mes')} />
                <ErrorCampo id="mes" error={errorsInforme.mes} />
              </div>
              {porReserva ? (
                <div className="campo">
                  <label htmlFor="dias_disponibles">Días abiertos en el mes</label>
                  <input
                    type="number"
                    step="1"
                    {...sinNegativos}
                    min="1"
                    max="31"
                    inputMode="numeric"
                    placeholder="Todos los días del mes"
                    {...propsCampo('dias_disponibles', errorsInforme.dias_disponibles)}
                    {...registrarInforme('dias_disponibles')}
                  />
                  <ErrorCampo id="dias_disponibles" error={errorsInforme.dias_disponibles} />
                </div>
              ) : (
                <div className="campo">
                  <label htmlFor="ingreso_bruto">Ingreso bruto (USD) *</label>
                  <input
                    type="number"
                    step="0.01"
                    {...sinNegativos}
                    inputMode="decimal"
                    {...propsCampo('ingreso_bruto', errorsInforme.ingreso_bruto)}
                    {...registrarInforme('ingreso_bruto')}
                  />
                  <ErrorCampo id="ingreso_bruto" error={errorsInforme.ingreso_bruto} />
                </div>
              )}
            </div>

            {porReserva && (
              <>
                <EditorReservas reservas={reservas} errores={erroresReservas} onCambiar={setReservas} onValidarFila={validarFilaReserva} />
                <button type="button" className="boton-secundario boton-pequeno" onClick={() => setReservas([...reservas, reservaVacia(mesInforme ?? '')])}>
                  <Icono nombre="mas" /> Agregar reserva
                </button>
                <p className="campo-ayuda">
                  Cobro recibido = ingresos brutos − tarifa por servicio; reserva neto = cobro recibido − limpieza. La comisión se calcula sobre la
                  suma de «Reserva neto».
                </p>
              </>
            )}

            {mesCerrado && (
              <div className="aviso-banner aviso-banner--neutral" role="note">
                <strong>Mes cerrado.</strong> {textoMes(mesInforme)} quedó en solo lectura: no se pueden registrar informes.
              </div>
            )}

            {porcentajeVigente != null ? (
              <p className="nota-calculo cifra">
                {moneda(ingresoBruto)} × {porcentaje(porcentajeVigente)} ={' '}
                <strong>{moneda(Math.round(ingresoBruto * porcentajeVigente) / 100)}</strong> de comisión
              </p>
            ) : porcentajeVigente === null ? (
              <p className="aviso-banner" role="note">
                Esta propiedad no tiene un contrato de administración vigente; el servidor rechazará el informe.
              </p>
            ) : null}

            <CampoPdf
              etiqueta="Informe (PDF)"
              obligatorio
              archivo={archivo}
              error={errorArchivo}
              onCambio={(nuevo, problema) => {
                setArchivo(nuevo)
                setErrorArchivo(problema)
              }}
            />

            {errorInforme && (
              <p className="alerta alerta--error" role="alert">
                {errorInforme}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setModalInforme(false)} disabled={guardandoInforme}>
                Cancelar
              </button>
              <button type="submit" disabled={mesCerrado || guardandoInforme} aria-busy={guardandoInforme}>
                {guardandoInforme ? 'Guardando…' : 'Guardar informe'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {informeDetalle && (
        <DetalleInforme
          informeId={informeDetalle.id}
          onCerrar={() => setInformeDetalle(null)}
          onDescargarPdf={() => descargarPdf(informeDetalle)}
        />
      )}

      {modalNovedad && (
        <Dialogo titulo="Registrar novedad" descripcion={propiedadNombre} onCerrar={() => setModalNovedad(false)} bloqueado={guardandoNovedad}>
          <form onSubmit={enviarNovedad(guardarNovedad)} noValidate>
            <div className="rejilla-formulario">
              <div className="campo">
                <label htmlFor="novedad_mes">Mes *</label>
                <input type="month" {...propsCampo('novedad_mes', errorsNovedad.mes)} {...registrarNovedad('mes')} />
                <ErrorCampo id="novedad_mes" error={errorsNovedad.mes} />
              </div>
              <div className="campo">
                <label htmlFor="novedad_tipo">Tipo *</label>
                <select {...propsCampo('novedad_tipo', errorsNovedad.tipo)} {...registrarNovedad('tipo')}>
                  <option value="">Selecciona…</option>
                  {catalogos?.tipoNovedad.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                <ErrorCampo id="novedad_tipo" error={errorsNovedad.tipo} />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="novedad_descripcion">Descripción *</label>
              <input {...propsCampo('novedad_descripcion', errorsNovedad.descripcion)} {...registrarNovedad('descripcion')} />
              <ErrorCampo id="novedad_descripcion" error={errorsNovedad.descripcion} />
            </div>
            <div className="campo">
              <label htmlFor="novedad_costo">Costo (USD)</label>
              <input
                type="number"
                step="0.01"
                {...sinNegativos}
                inputMode="decimal"
                {...propsCampo('novedad_costo', errorsNovedad.costo)}
                {...registrarNovedad('costo')}
              />
              <ErrorCampo id="novedad_costo" error={errorsNovedad.costo} />
            </div>

            {errorNovedad && (
              <p className="alerta alerta--error" role="alert">
                {errorNovedad}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setModalNovedad(false)} disabled={guardandoNovedad}>
                Cancelar
              </button>
              <button type="submit" disabled={guardandoNovedad} aria-busy={guardandoNovedad}>
                {guardandoNovedad ? 'Guardando…' : 'Guardar novedad'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
