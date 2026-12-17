import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { CamposContrato } from '../components/CamposContrato'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion, Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AvisosVencimiento, type AlertaContrato } from '../components/AvisosVencimiento'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { MenuAcciones } from '../components/MenuAcciones'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { faltaVerificarPdf, useConfirmacionPdf } from '../hooks/useConfirmacionPdf'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { useAuth } from '../context/AuthContext'
import { esquemaContrato, formDataContrato, valoresDeContrato, VALORES_INICIALES_CONTRATO, type ContratoRegistrado } from '../lib/contrato'
import { camposError, diasHasta, fecha, mensajeError, porcentaje, textoDiasRestantes } from '../lib/formato'

interface Contrato extends ContratoRegistrado {
  propiedad_nombre: string
  // Persona a cargo en los contratos de administración.
  administrador_nombre: string | null
  administrador_es_propietario: boolean | null
}

const ETIQUETA_ESTADO: Record<Contrato['estado'], { clase: string; texto: string }> = {
  vigente: { clase: 'etiqueta--activo', texto: 'Vigente' },
  vencido: { clase: 'etiqueta--inactivo', texto: 'Vencido' },
  terminado: { clase: 'etiqueta--neutral', texto: 'Terminado' },
}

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
      api.get<AlertaContrato[]>('/alertas/contratos'),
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

  // ---------- Alta y edición ----------
  const [contratoEdicion, setContratoEdicion] = useState<Contrato | null>(null)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const { sesion } = useAuth()
  const sesionEsPropietario = sesion?.rol === 'propietario'
  const formContrato = useForm<FormularioContratoEntrada, unknown, FormularioContrato>({
    resolver: zodResolver(esquemaContrato),
    mode: 'onTouched',
  })
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = formContrato
  const confirmacionPdf = useConfirmacionPdf(formContrato.control, archivo)
  const propiedadSeleccionada = opcionesPropiedades.datos?.find((p) => p.id === watch('propiedad_id')) ?? null

  function abrirAlta() {
    setContratoEdicion(null)
    setErrorFormulario(null)
    setErrorArchivo(null)
    setArchivo(null)
    confirmacionPdf.reiniciar()
    reset({ propiedad_id: '', ...VALORES_INICIALES_CONTRATO })
    setModalAbierto(true)
  }

  function abrirEditar(contrato: Contrato) {
    setContratoEdicion(contrato)
    setErrorFormulario(null)
    setErrorArchivo(null)
    setArchivo(null)
    confirmacionPdf.reiniciar()
    reset({ propiedad_id: contrato.propiedad_id, ...valoresDeContrato(contrato) })
    setModalAbierto(true)
  }

  async function guardarContrato(datos: FormularioContrato) {
    setErrorFormulario(null)
    if (!archivo && !contratoEdicion) {
      setErrorArchivo('Adjunta el contrato firmado en PDF.')
      return
    }

    const { propiedad_id, ...resto } = datos
    const formData = formDataContrato(resto, propiedad_id, archivo, confirmacionPdf.marcada)

    try {
      const opciones = { headers: { 'Content-Type': 'multipart/form-data' } }
      if (contratoEdicion) await api.put(`/contratos/${contratoEdicion.id}`, formData, opciones)
      else await api.post('/contratos', formData, opciones)
      setModalAbierto(false)
      const nombre = opcionesPropiedades.datos?.find((p) => p.id === datos.propiedad_id)?.nombre
      confirmar(`Contrato${nombre ? ` de «${nombre}»` : ''} ${contratoEdicion ? 'actualizado' : 'registrado'}.`)
      await consulta.recargar()
    } catch (error) {
      if (faltaVerificarPdf(error)) confirmacionPdf.pedir()
      const mensaje = mensajeError(error, 'No se pudo guardar el contrato.')
      // Los errores por campo quedan junto a su campo; el resto del formulario (y el PDF) se conserva.
      const porCampo = Object.entries(camposError(error))
      for (const [campo, texto] of porCampo) {
        if (campo === 'pdf') setErrorArchivo(texto)
        else if (campo === 'propiedad_id' || campo in VALORES_INICIALES_CONTRATO) {
          setError(campo as keyof FormularioContratoEntrada, { type: 'server', message: texto }, { shouldFocus: true })
        }
      }
      if (!porCampo.length && /pdf/i.test(mensaje)) setErrorArchivo(mensaje)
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

  function pedirTerminar(contrato: Contrato) {
    setErrorTerminar(null)
    setContratoTerminar(contrato)
  }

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
        <section className="panel panel--atencion" aria-labelledby="titulo-por-vencer">
          <div className="panel__encabezado">
            <h2 id="titulo-por-vencer">
              {alertas.length === 1 ? '1 contrato requiere atención' : `${alertas.length} contratos requieren atención`}
            </h2>
          </div>
          <AvisosVencimiento
            alertas={alertas}
            accion={(alerta) => (
              <button type="button" className="boton-enlace lista-avisos__accion" onClick={() => abrirDesdeAviso(alerta.id)}>
                Ver contrato<span className="sr-only"> de {alerta.propiedad_nombre}</span>
              </button>
            )}
          />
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
          <AreaTabla etiqueta={soloPorVencer ? 'Contratos por vencer' : 'Todos los contratos'} actualizando={consulta.actualizando}>
            <table className="tabla tabla--responsiva tabla--contratos">
              <caption className="sr-only">{soloPorVencer ? 'Contratos por vencer' : 'Todos los contratos'}</caption>
              <thead>
                <tr>
                  <th scope="col">Propiedad</th>
                  <th scope="col" className="col-secundaria">
                    Tipo
                  </th>
                  <th scope="col" className="col-secundaria">
                    Inquilino / a cargo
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
                        <span className="celda-detalle-movil">{etiquetaCatalogo(catalogos?.tipoContrato, contrato.tipo)}</span>
                      </td>
                      <td className="col-secundaria">{etiquetaCatalogo(catalogos?.tipoContrato, contrato.tipo)}</td>
                      <td className="col-secundaria">
                        {contrato.tipo === 'administracion'
                          ? contrato.administrador_nombre
                            ? `Administra: ${contrato.administrador_nombre}${contrato.administrador_es_propietario ? ' (propietario)' : ''}`
                            : 'Administrador sin registrar'
                          : (contrato.inquilino_nombre ?? '—')}
                      </td>
                      <td>
                        {fecha(contrato.fecha_vencimiento)}
                        {enAviso && contrato.estado !== 'terminado' && (
                          <span className={`celda-detalle ${dias < 0 ? 'texto-peligro' : 'texto-aviso'}`}>{textoDiasRestantes(dias)}</span>
                        )}
                      </td>
                      <td className="col-secundaria cifra">
                        {/* 0 % es un valor válido: solo null significa «sin porcentaje». */}
                        {contrato.porcentaje_comision != null ? porcentaje(contrato.porcentaje_comision) : '—'}
                      </td>
                      <td>
                        <span className={`etiqueta ${ETIQUETA_ESTADO[contrato.estado].clase}`}>{ETIQUETA_ESTADO[contrato.estado].texto}</span>
                      </td>
                      <td className="celda-acciones">
                        <div className="acciones-en-linea">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => descargarPdf(contrato)}>
                            PDF<span className="sr-only"> del contrato de {contrato.propiedad_nombre}</span>
                          </button>
                          {contrato.estado !== 'terminado' && (
                            <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(contrato)}>
                              Editar<span className="sr-only"> contrato de {contrato.propiedad_nombre}</span>
                            </button>
                          )}
                          {contrato.estado !== 'terminado' && (
                            <button type="button" className="boton-secundario boton-pequeno" onClick={() => pedirTerminar(contrato)}>
                              Terminar<span className="sr-only"> contrato de {contrato.propiedad_nombre}</span>
                            </button>
                          )}
                        </div>
                        <div className="acciones-en-menu">
                          <MenuAcciones
                            etiqueta={`Acciones del contrato de ${contrato.propiedad_nombre}`}
                            acciones={[
                              { etiqueta: 'Descargar PDF', onClick: () => descargarPdf(contrato) },
                              ...(contrato.estado !== 'terminado'
                                ? [
                                    { etiqueta: 'Editar contrato', onClick: () => abrirEditar(contrato) },
                                    { etiqueta: 'Terminar contrato', onClick: () => pedirTerminar(contrato) },
                                  ]
                                : []),
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </AreaTabla>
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
            Contrato de <strong>{etiquetaCatalogo(catalogos?.tipoContrato, contratoTerminar.tipo).toLowerCase()}</strong> de{' '}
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
        <Dialogo titulo={contratoEdicion ? `Editar contrato — ${contratoEdicion.propiedad_nombre}` : 'Nuevo contrato'} onCerrar={() => setModalAbierto(false)} bloqueado={isSubmitting} ancho="amplio">
          <form onSubmit={handleSubmit(guardarContrato)} noValidate>
            {!contratoEdicion && (
              <div className="rejilla-formulario">
                <div className="campo">
                  <label htmlFor="propiedad_id">Propiedad *</label>
                  <select {...propsCampo('propiedad_id', errors.propiedad_id)} {...register('propiedad_id')}>
                    <option value="">{opcionesPropiedades.cargandoInicial ? 'Cargando…' : 'Selecciona…'}</option>
                    {/* Las propiedades libres no admiten contrato: se muestran, pero no se pueden elegir. */}
                    {opcionesPropiedades.datos?.map((propiedad) => (
                      <option key={propiedad.id} value={propiedad.id} disabled={propiedad.estado === 'libre' || !propiedad.activa}>
                        {propiedad.nombre}
                        {!propiedad.activa ? ' (inactiva)' : propiedad.estado === 'libre' ? ' (libre: sin contrato)' : ''}
                      </option>
                    ))}
                  </select>
                  <ErrorCampo id="propiedad_id" error={errors.propiedad_id ?? opcionesPropiedades.error} />
                </div>
              </div>
            )}

            <CamposContrato
              key={contratoEdicion?.id ?? 'nuevo'}
              edicion={!!contratoEdicion}
              rutaPdfGuardado={contratoEdicion ? `/contratos/${contratoEdicion.id}/pdf` : undefined}
              propiedades={contratoEdicion ? undefined : opcionesPropiedades.datos ?? undefined}
              form={formContrato}
              tipoRenta={propiedadSeleccionada?.tipo_renta}
              propietarioId={propiedadSeleccionada?.propietario_id ?? null}
              // Sin propiedad elegida, el selector de administrador espera a conocer al dueño.
              sesionEsPropietario={sesionEsPropietario && !!propiedadSeleccionada}
              avisoSinPropietario="Elige primero la propiedad del contrato."
              catalogos={catalogos}
              archivo={archivo}
              errorArchivo={errorArchivo}
              onArchivo={(nuevo, problema) => {
                setArchivo(nuevo)
                setErrorArchivo(problema)
              }}
              confirmacionPdf={confirmacionPdf}
              onUsarDatosPdf={() => setErrorFormulario(null)}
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
                {isSubmitting ? 'Guardando…' : contratoEdicion ? 'Guardar cambios' : 'Guardar contrato'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
