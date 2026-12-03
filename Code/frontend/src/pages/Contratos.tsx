import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { CampoPdf } from '../components/CampoPdf'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion, Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { diasHasta, etiquetaCodigo, fecha, mensajeError, porcentaje, textoDiasRestantes } from '../lib/formato'

interface Contrato {
  id: string
  propiedad_id: string
  propiedad_nombre: string
  inquilino_nombre: string | null
  tipo: 'arrendamiento' | 'administracion' | 'anticresis'
  fecha_vencimiento: string
  garantia: string
  porcentaje_comision: string | null
  dias_aviso: number | null
  estado: 'vigente' | 'vencido' | 'terminado'
}

interface Alerta {
  id: string
  propiedad_nombre: string
  fecha_vencimiento: string
}

const ETIQUETA_ESTADO: Record<Contrato['estado'], { clase: string; texto: string }> = {
  vigente: { clase: 'etiqueta--activo', texto: 'Vigente' },
  vencido: { clase: 'etiqueta--inactivo', texto: 'Vencido' },
  terminado: { clase: 'etiqueta--neutral', texto: 'Terminado' },
}

const esquemaContrato = z
  .object({
    propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
    tipo: z.enum(['arrendamiento', 'administracion', 'anticresis']),
    fecha_firma: z.string().min(1, 'La fecha de firma es obligatoria'),
    fecha_inicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
    fecha_vencimiento: z.string().min(1, 'La fecha de vencimiento es obligatoria'),
    garantia: z.coerce.number({ message: 'Ingresa un número' }).min(0, 'No puede ser negativa').default(0),
    porcentaje_comision: z.string().optional(),
    dias_aviso: z.string().optional(),
    inquilino_nombre: z.string().optional(),
    inquilino_cedula: z.string().optional(),
    inquilino_telefono: z.string().optional(),
    inquilino_email: z.string().optional(),
  })
  .refine((d) => !d.fecha_inicio || !d.fecha_vencimiento || d.fecha_vencimiento > d.fecha_inicio, {
    message: 'Debe ser posterior a la fecha de inicio',
    path: ['fecha_vencimiento'],
  })
  .refine((d) => d.tipo !== 'administracion' || !!d.porcentaje_comision, {
    message: 'Selecciona el porcentaje de comisión',
    path: ['porcentaje_comision'],
  })

type FormularioContrato = z.output<typeof esquemaContrato>
type FormularioContratoEntrada = z.input<typeof esquemaContrato>

export function Contratos() {
  const catalogos = useCatalogos()
  const [params, setParams] = useSearchParams()
  const soloPorVencer = params.get('filtro') === 'por-vencer'
  const contratoResaltado = params.get('contrato')
  const opcionesPropiedades = useOpcionesPropiedades()

  const consulta = useConsulta(async () => {
    const [resContratos, resAlertas] = await Promise.all([
      api.get<Contrato[]>('/contratos'),
      api.get<Alerta[]>('/alertas/contratos'),
    ])
    return { contratos: resContratos.data, alertas: resAlertas.data }
  }, [])
  const contratos = useMemo(() => consulta.datos?.contratos ?? [], [consulta.datos])
  const alertas = useMemo(() => consulta.datos?.alertas ?? [], [consulta.datos])
  const idsAlerta = useMemo(() => new Set(alertas.map((a) => a.id)), [alertas])
  const visibles = soloPorVencer ? contratos.filter((c) => idsAlerta.has(c.id)) : contratos

  const { mensaje: confirmacion, confirmar } = useConfirmacion()

  // Abre (resalta, desplaza y enfoca) el contrato indicado por el aviso o por el Resumen.
  const filasRef = useRef(new Map<string, HTMLTableRowElement>())
  useEffect(() => {
    if (!contratoResaltado || !consulta.datos) return
    const fila = filasRef.current.get(contratoResaltado)
    if (!fila) return
    fila.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    fila.focus({ preventScroll: true })
  }, [contratoResaltado, consulta.datos])

  function abrirDesdeAviso(id: string) {
    setParams(
      (actual) => {
        const siguiente = new URLSearchParams(actual)
        siguiente.set('contrato', id)
        return siguiente
      },
      { replace: true },
    )
  }

  function alternarFiltro(porVencer: boolean) {
    setParams(porVencer ? { filtro: 'por-vencer' } : {}, { replace: true })
  }

  // ---------- Alta ----------
  const [modalAbierto, setModalAbierto] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormularioContratoEntrada, unknown, FormularioContrato>({ resolver: zodResolver(esquemaContrato) })
  const tipoSeleccionado = watch('tipo')

  function abrirAlta() {
    setErrorFormulario(null)
    setErrorArchivo(null)
    setArchivo(null)
    reset({
      propiedad_id: '',
      tipo: 'arrendamiento',
      fecha_firma: '',
      fecha_inicio: '',
      fecha_vencimiento: '',
      garantia: 0,
      porcentaje_comision: '',
      dias_aviso: '',
      inquilino_nombre: '',
      inquilino_cedula: '',
      inquilino_telefono: '',
      inquilino_email: '',
    })
    setModalAbierto(true)
  }

  async function guardarContrato(datos: FormularioContrato) {
    setErrorFormulario(null)
    if (!archivo) {
      setErrorArchivo('Adjunta el contrato firmado en PDF.')
      return
    }

    const formData = new FormData()
    for (const [clave, valor] of Object.entries(datos)) {
      if (valor !== undefined && valor !== '') formData.append(clave, String(valor))
    }
    formData.append('pdf', archivo)

    try {
      await api.post('/contratos', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setModalAbierto(false)
      const nombre = opcionesPropiedades.datos?.find((p) => p.id === datos.propiedad_id)?.nombre
      confirmar(`Contrato${nombre ? ` de «${nombre}»` : ''} registrado.`)
      await consulta.recargar()
    } catch (error) {
      const mensaje = mensajeError(error, 'No se pudo guardar el contrato.')
      if (/pdf/i.test(mensaje)) setErrorArchivo(mensaje)
      else setErrorFormulario(mensaje)
    }
  }

  // ---------- PDF ----------
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null)
  async function descargarPdf(contrato: Contrato) {
    setErrorDescarga(null)
    try {
      const respuesta = await api.get(`/contratos/${contrato.id}/pdf`, { responseType: 'blob' })
      const url = URL.createObjectURL(respuesta.data as Blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `contrato-${contrato.propiedad_nombre}.pdf`
      enlace.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setErrorDescarga(mensajeError(error, `No se pudo descargar el PDF de «${contrato.propiedad_nombre}».`))
    }
  }

  // ---------- Terminar ----------
  const [contratoTerminar, setContratoTerminar] = useState<Contrato | null>(null)
  const [terminando, setTerminando] = useState(false)
  const [errorTerminar, setErrorTerminar] = useState<string | null>(null)

  async function confirmarTerminar() {
    if (!contratoTerminar) return
    setTerminando(true)
    setErrorTerminar(null)
    try {
      await api.patch(`/contratos/${contratoTerminar.id}/terminar`)
      confirmar(`Contrato de «${contratoTerminar.propiedad_nombre}» terminado.`)
      setContratoTerminar(null)
      await consulta.recargar()
    } catch (error) {
      setErrorTerminar(mensajeError(error, 'No se pudo terminar el contrato.'))
    } finally {
      setTerminando(false)
    }
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Contratos</h1>
        <button type="button" onClick={abrirAlta}>
          <Icono nombre="mas" /> Nuevo contrato
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />
      {errorDescarga && (
        <p className="alerta alerta--error" role="alert">
          {errorDescarga}
        </p>
      )}

      {alertas.length > 0 && (
        <section className="aviso-banner" aria-labelledby="titulo-por-vencer">
          <div className="aviso-banner__titulo">
            <Icono nombre="alerta" />
            <h2 id="titulo-por-vencer">
              {alertas.length === 1 ? '1 contrato requiere atención' : `${alertas.length} contratos requieren atención`}
            </h2>
          </div>
          <ul className="lista-avisos">
            {alertas.map((alerta) => {
              const dias = diasHasta(alerta.fecha_vencimiento)
              return (
                <li key={alerta.id} className="lista-avisos__item">
                  <div>
                    <strong>{alerta.propiedad_nombre}</strong>
                    <span className="texto-suave"> · vence el {fecha(alerta.fecha_vencimiento)}</span>
                  </div>
                  <span className={`etiqueta ${dias < 0 ? 'etiqueta--inactivo' : 'etiqueta--advertencia'}`}>
                    {textoDiasRestantes(dias)}
                  </span>
                  <button type="button" className="boton-enlace lista-avisos__accion" onClick={() => abrirDesdeAviso(alerta.id)}>
                    Ver contrato<span className="sr-only"> de {alerta.propiedad_nombre}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="filtros" role="group" aria-label="Mostrar">
        <div className="segmentado">
          <button type="button" className={!soloPorVencer ? 'segmentado__activo' : ''} aria-pressed={!soloPorVencer} onClick={() => alternarFiltro(false)}>
            Todos
          </button>
          <button type="button" className={soloPorVencer ? 'segmentado__activo' : ''} aria-pressed={soloPorVencer} onClick={() => alternarFiltro(true)}>
            Por vencer
          </button>
        </div>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={5} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : contratos.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay contratos"
          accion={
            <button type="button" onClick={abrirAlta}>
              Registrar el primer contrato
            </button>
          }
        >
          Registra un contrato con su PDF firmado para recibir avisos antes de su vencimiento.
        </EstadoVacio>
      ) : visibles.length === 0 ? (
        <EstadoVacio
          titulo="Ningún contrato está por vencer"
          accion={
            <button type="button" className="boton-secundario" onClick={() => alternarFiltro(false)}>
              Ver todos los contratos
            </button>
          }
        >
          Ningún contrato está dentro de su plazo de aviso.
        </EstadoVacio>
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <div className="tabla-contenedor">
            <table className="tabla tabla--responsiva">
              <caption className="sr-only">{soloPorVencer ? 'Contratos por vencer' : 'Todos los contratos'}</caption>
              <thead>
                <tr>
                  <th scope="col">Propiedad</th>
                  <th scope="col" className="col-secundaria">
                    Tipo
                  </th>
                  <th scope="col" className="col-secundaria">
                    Inquilino
                  </th>
                  <th scope="col">Vencimiento</th>
                  <th scope="col" className="col-secundaria cifra">
                    Comisión
                  </th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((contrato) => {
                  const dias = diasHasta(contrato.fecha_vencimiento)
                  const enAviso = idsAlerta.has(contrato.id)
                  return (
                    <tr
                      key={contrato.id}
                      ref={(nodo) => {
                        if (nodo) filasRef.current.set(contrato.id, nodo)
                        else filasRef.current.delete(contrato.id)
                      }}
                      tabIndex={contratoResaltado === contrato.id ? -1 : undefined}
                      className={contratoResaltado === contrato.id ? 'fila--resaltada' : undefined}
                      aria-current={contratoResaltado === contrato.id ? 'true' : undefined}
                    >
                      <td>
                        <strong className="celda-principal">{contrato.propiedad_nombre}</strong>
                        <span className="celda-detalle-movil">{etiquetaCodigo(contrato.tipo)}</span>
                      </td>
                      <td className="col-secundaria">{etiquetaCodigo(contrato.tipo)}</td>
                      <td className="col-secundaria">{contrato.inquilino_nombre ?? '—'}</td>
                      <td>
                        {fecha(contrato.fecha_vencimiento)}
                        {enAviso && contrato.estado !== 'terminado' && (
                          <span className="celda-detalle">{textoDiasRestantes(dias)}</span>
                        )}
                      </td>
                      <td className="col-secundaria cifra">
                        {contrato.porcentaje_comision ? porcentaje(contrato.porcentaje_comision) : '—'}
                      </td>
                      <td>
                        <span className={`etiqueta ${ETIQUETA_ESTADO[contrato.estado].clase}`}>{ETIQUETA_ESTADO[contrato.estado].texto}</span>
                      </td>
                      <td className="celda-acciones">
                        <div className="acciones-fila">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => descargarPdf(contrato)}>
                            PDF<span className="sr-only"> del contrato de {contrato.propiedad_nombre}</span>
                          </button>
                          {contrato.estado !== 'terminado' && (
                            <button
                              type="button"
                              className="boton-secundario boton-pequeno"
                              onClick={() => {
                                setErrorTerminar(null)
                                setContratoTerminar(contrato)
                              }}
                            >
                              Terminar<span className="sr-only"> contrato de {contrato.propiedad_nombre}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {contratoTerminar && (
        <Confirmacion
          titulo="¿Terminar este contrato?"
          textoConfirmar="Terminar contrato"
          peligro
          procesando={terminando}
          error={errorTerminar}
          onConfirmar={confirmarTerminar}
          onCancelar={() => setContratoTerminar(null)}
        >
          <p>
            Contrato de <strong>{etiquetaCodigo(contratoTerminar.tipo).toLowerCase()}</strong> de{' '}
            <strong>{contratoTerminar.propiedad_nombre}</strong>
            {contratoTerminar.inquilino_nombre ? ` con ${contratoTerminar.inquilino_nombre}` : ''}, con vencimiento el{' '}
            {fecha(contratoTerminar.fecha_vencimiento)}.
          </p>
          <p>
            Quedará marcado como <strong>terminado</strong>, dejará de generar avisos de vencimiento y no se puede
            reactivar desde la aplicación. El PDF seguirá disponible.
          </p>
        </Confirmacion>
      )}

      {modalAbierto && (
        <Dialogo titulo="Nuevo contrato" onCerrar={() => setModalAbierto(false)} bloqueado={isSubmitting} ancho="amplio">
          <form onSubmit={handleSubmit(guardarContrato)} noValidate>
            <div className="rejilla-formulario">
              <div className="campo">
                <label htmlFor="propiedad_id">Propiedad *</label>
                <select {...propsCampo('propiedad_id', errors.propiedad_id)} {...register('propiedad_id')}>
                  <option value="">{opcionesPropiedades.cargandoInicial ? 'Cargando…' : 'Selecciona…'}</option>
                  {opcionesPropiedades.datos?.map((propiedad) => (
                    <option key={propiedad.id} value={propiedad.id}>
                      {propiedad.nombre}
                    </option>
                  ))}
                </select>
                <ErrorCampo id="propiedad_id" error={errors.propiedad_id ?? opcionesPropiedades.error} />
              </div>

              <div className="campo">
                <label htmlFor="tipo">Tipo de contrato *</label>
                <select id="tipo" {...register('tipo')}>
                  {catalogos?.tipoContrato.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>

              <div className="campo">
                <label htmlFor="fecha_firma">Fecha de firma *</label>
                <input type="date" {...propsCampo('fecha_firma', errors.fecha_firma)} {...register('fecha_firma')} />
                <ErrorCampo id="fecha_firma" error={errors.fecha_firma} />
              </div>
              <div className="campo">
                <label htmlFor="fecha_inicio">Fecha de inicio *</label>
                <input type="date" {...propsCampo('fecha_inicio', errors.fecha_inicio)} {...register('fecha_inicio')} />
                <ErrorCampo id="fecha_inicio" error={errors.fecha_inicio} />
              </div>
              <div className="campo">
                <label htmlFor="fecha_vencimiento">Fecha de vencimiento *</label>
                <input type="date" {...propsCampo('fecha_vencimiento', errors.fecha_vencimiento)} {...register('fecha_vencimiento')} />
                <ErrorCampo id="fecha_vencimiento" error={errors.fecha_vencimiento} />
              </div>
              <div className="campo">
                <label htmlFor="garantia">Garantía (USD)</label>
                <input type="number" step="0.01" min="0" inputMode="decimal" {...propsCampo('garantia', errors.garantia)} {...register('garantia')} />
                <ErrorCampo id="garantia" error={errors.garantia} />
              </div>
              <div className="campo">
                <label htmlFor="dias_aviso">Días de aviso antes del vencimiento</label>
                <input id="dias_aviso" type="number" min="0" inputMode="numeric" aria-describedby="dias_aviso-ayuda" {...register('dias_aviso')} />
                <p className="campo-ayuda" id="dias_aviso-ayuda">
                  Sin este dato, el contrato no aparecerá en los avisos de vencimiento.
                </p>
              </div>

              {tipoSeleccionado === 'administracion' && (
                <div className="campo">
                  <label htmlFor="porcentaje_comision">Porcentaje de comisión *</label>
                  <select {...propsCampo('porcentaje_comision', errors.porcentaje_comision)} {...register('porcentaje_comision')}>
                    <option value="">Selecciona…</option>
                    <option value="20">{porcentaje(20)}</option>
                    <option value="25">{porcentaje(25)}</option>
                    <option value="30">{porcentaje(30)}</option>
                  </select>
                  <ErrorCampo id="porcentaje_comision" error={errors.porcentaje_comision} />
                </div>
              )}

              {tipoSeleccionado !== 'administracion' && (
                <>
                  <div className="campo">
                    <label htmlFor="inquilino_nombre">Nombre del inquilino</label>
                    <input id="inquilino_nombre" autoComplete="off" {...register('inquilino_nombre')} />
                  </div>
                  <div className="campo">
                    <label htmlFor="inquilino_cedula">Cédula del inquilino</label>
                    <input id="inquilino_cedula" inputMode="numeric" autoComplete="off" {...register('inquilino_cedula')} />
                  </div>
                </>
              )}
            </div>

            <CampoPdf
              etiqueta="Contrato firmado (PDF)"
              obligatorio
              archivo={archivo}
              error={errorArchivo}
              onCambio={(nuevo, problema) => {
                setArchivo(nuevo)
                setErrorArchivo(problema)
              }}
            />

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
                {isSubmitting ? 'Guardando…' : 'Guardar contrato'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
