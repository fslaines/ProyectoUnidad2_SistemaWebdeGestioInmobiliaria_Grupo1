import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion, Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { MaquetaIso } from '../components/MaquetaIso'
import { MenuAcciones } from '../components/MenuAcciones'
import { SelectorPropiedad } from '../components/SelectorPropiedad'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { etiquetaCodigo, mensajeError, moneda } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'

interface Bien {
  id: string
  codigo: string
  descripcion: string
  categoria: string
  cantidad: number
  precio_unitario: string
  estado: string
  observaciones: string | null
}

const esquemaBien = z.object({
  descripcion: z.string().trim().min(1, 'La descripción es obligatoria'),
  categoria: z.string().trim().min(1, 'La categoría es obligatoria'),
  cantidad: z.coerce.number({ message: 'Ingresa un número' }).int('Debe ser un número entero').positive('Debe ser mayor a 0'),
  precio_unitario: z.coerce.number({ message: 'Ingresa un número' }).min(0, 'No puede ser negativo'),
  estado: z.string().min(1, 'Selecciona un estado'),
  observaciones: z.string().optional(),
})

type FormularioBien = z.output<typeof esquemaBien>
type FormularioBienEntrada = z.input<typeof esquemaBien>

const DADO_DE_BAJA = 'dado_de_baja'

export function Inventario() {
  const catalogos = useCatalogos()
  const opciones = useOpcionesPropiedades()
  const [params, setParams] = useSearchParams()
  const propiedadId = params.get('propiedad') || opciones.datos?.[0]?.id || ''
  const propiedadNombre = opciones.datos?.find((p) => p.id === propiedadId)?.nombre ?? ''

  const consulta = useConsulta(
    async () => {
      const [resBienes, resValor] = await Promise.all([
        api.get<Bien[]>(`/inventario/propiedad/${propiedadId}`),
        api.get<{ valor_total: number }>(`/inventario/propiedad/${propiedadId}/valor`),
      ])
      return { bienes: resBienes.data, valorTotal: Number(resValor.data.valor_total) }
    },
    [propiedadId],
    { activa: !!propiedadId },
  )
  const bienes = consulta.datos?.bienes ?? []
  const activos = bienes.filter((b) => b.estado !== DADO_DE_BAJA).length

  const { mensaje: confirmacion, confirmar } = useConfirmacion()
  const [modalAbierto, setModalAbierto] = useState(false)
  const [bienEdicion, setBienEdicion] = useState<Bien | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  // Propiedad a la que se agrega el bien nuevo (por defecto, la que se está viendo).
  const [propiedadAlta, setPropiedadAlta] = useState('')
  const [errorPropiedadAlta, setErrorPropiedadAlta] = useState<string | null>(null)
  const [bienBaja, setBienBaja] = useState<Bien | null>(null)
  const [procesandoBaja, setProcesandoBaja] = useState(false)
  const [errorBaja, setErrorBaja] = useState<string | null>(null)
  const [errorActa, setErrorActa] = useState<string | null>(null)
  const [descargando, setDescargando] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormularioBienEntrada, unknown, FormularioBien>({ resolver: zodResolver(esquemaBien) })

  const propiedadActual = opciones.datos?.find((p) => p.id === propiedadId)

  // Desde la maqueta se llega con un ambiente elegido: queda anotado en observaciones y se puede cambiar.
  function abrirAlta(ambiente?: string) {
    setBienEdicion(null)
    setErrorFormulario(null)
    setErrorPropiedadAlta(null)
    setPropiedadAlta(propiedadActual?.activa ? propiedadId : '')
    const estadoInicial = catalogos?.estadoBien.find((e) => e.activo !== false)?.codigo ?? 'nuevo'
    reset({ descripcion: '', categoria: '', cantidad: 1, precio_unitario: undefined, estado: estadoInicial, observaciones: ambiente ? `Ambiente: ${ambiente}` : '' })
    setModalAbierto(true)
  }

  function abrirEditar(bien: Bien) {
    setBienEdicion(bien)
    setErrorFormulario(null)
    reset({
      descripcion: bien.descripcion,
      categoria: bien.categoria,
      cantidad: bien.cantidad,
      precio_unitario: Number(bien.precio_unitario),
      estado: bien.estado,
      observaciones: bien.observaciones ?? '',
    })
    setModalAbierto(true)
  }

  async function guardarBien(datos: FormularioBien) {
    setErrorFormulario(null)
    if (!bienEdicion && !propiedadAlta) {
      setErrorPropiedadAlta('Elige a qué propiedad pertenece el bien.')
      return
    }
    try {
      if (bienEdicion) await api.put(`/inventario/${bienEdicion.id}`, datos)
      else await api.post(`/inventario/propiedad/${propiedadAlta}`, datos)
      setModalAbierto(false)
      const nombreDestino = opciones.datos?.find((p) => p.id === propiedadAlta)?.nombre ?? propiedadNombre
      confirmar(bienEdicion ? `Cambios de «${datos.descripcion}» guardados.` : `«${datos.descripcion}» agregado al inventario de ${nombreDestino}.`)
      // Tras el alta se muestra el inventario de la propiedad elegida.
      if (!bienEdicion && propiedadAlta !== propiedadId) {
        setParams({ propiedad: propiedadAlta }, { replace: true })
        return
      }
      await consulta.recargar()
    } catch (error) {
      // El formulario conserva lo escrito para corregir y reintentar.
      setErrorFormulario(mensajeError(error, 'No se pudo guardar el bien.'))
    }
  }

  async function confirmarBaja() {
    if (!bienBaja) return
    setProcesandoBaja(true)
    setErrorBaja(null)
    try {
      await api.put(`/inventario/${bienBaja.id}`, { estado: DADO_DE_BAJA })
      confirmar(`«${bienBaja.descripcion}» dado de baja.`)
      setBienBaja(null)
      await consulta.recargar()
    } catch (error) {
      setErrorBaja(mensajeError(error, 'No se pudo dar de baja el bien.'))
    } finally {
      setProcesandoBaja(false)
    }
  }

  async function descargarActa() {
    setErrorActa(null)
    setDescargando(true)
    try {
      const respuesta = await api.get(`/inventario/propiedad/${propiedadId}/acta`, { responseType: 'blob' })
      const url = URL.createObjectURL(respuesta.data as Blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `acta-entrega-${propiedadNombre}.pdf`
      enlace.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setErrorActa(mensajeError(error, 'No se pudo generar el acta de entrega.'))
    } finally {
      setDescargando(false)
    }
  }

  if (opciones.cargandoInicial) return <EsqueletoTabla columnas={4} />
  if (opciones.error) return <EstadoError mensaje={opciones.error} onReintentar={opciones.recargar} />
  if (!opciones.datos?.length) {
    return (
      <div className="pagina">
        <h1>Inventario</h1>
        <EstadoVacio titulo="No hay propiedades registradas">El inventario se lleva por propiedad. Registra una propiedad primero.</EstadoVacio>
      </div>
    )
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <div>
          <p className="encabezado-pagina__antetitulo">
            {propiedadNombre}
            {propiedadActual && ` · Predio ${propiedadActual.predio}`}
          </p>
          <h1>Inventario</h1>
        </div>
        <div className="grupo-botones">
          <button type="button" className="boton-secundario" onClick={descargarActa} disabled={!propiedadId || descargando} aria-busy={descargando}>
            {descargando ? 'Generando acta…' : 'Descargar acta'}
          </button>
          <button type="button" onClick={() => abrirAlta()} disabled={!opciones.datos.some((p) => p.activa)}>
            <Icono nombre="mas" /> Nuevo bien
          </button>
        </div>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />
      {errorActa && (
        <p className="alerta alerta--error" role="alert">
          {errorActa}
        </p>
      )}

      <div className="filtros">
        <SelectorPropiedad
          id="inv-propiedad"
          etiqueta="Propiedad"
          className="filtro filtro--propiedad"
          propiedades={opciones.datos}
          valor={propiedadId}
          onCambio={(id) => setParams({ propiedad: id }, { replace: true })}
        />
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      <section aria-labelledby="inv-totales">
        <h2 className="titulo-seccion" id="inv-totales">
          Inventario de {propiedadNombre}
        </h2>
        {propiedadActual && !propiedadActual.activa && (
          <p className="alerta alerta--info">Esta propiedad está inactiva: puedes ver su inventario, pero no agregarle bienes nuevos.</p>
        )}
        <div className="kpis">
          <div className="kpi">
            <span className="kpi__etiqueta">Valor total (bienes activos)</span>
            <span className="kpi__valor cifra">{consulta.datos ? moneda(consulta.datos.valorTotal) : '—'}</span>
          </div>
          <div className="kpi">
            <span className="kpi__etiqueta">Bienes activos</span>
            <span className="kpi__valor">{consulta.datos ? `${activos} de ${bienes.length}` : '—'}</span>
          </div>
        </div>
      </section>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={5} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : bienes.length === 0 ? (
        <section className="escenario-inventario" aria-labelledby="inv-vacio">
          <MaquetaIso vacia etiquetas onAmbiente={propiedadActual?.activa ? abrirAlta : undefined} />
          <h2 id="inv-vacio">Sin bienes registrados</h2>
          <p>
            {propiedadActual?.activa ? 'Toca un ambiente para registrar sus muebles y equipos. ' : ''}
            Con los bienes de {propiedadNombre} se genera el acta de entrega.
          </p>
          <button type="button" onClick={() => abrirAlta()} disabled={!propiedadActual?.activa}>
            Registrar el primer bien
          </button>
        </section>
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <AreaTabla etiqueta={`Bienes de ${propiedadNombre}`} actualizando={consulta.actualizando}>
            <table className="tabla tabla--responsiva">
              <thead>
                <tr>
                  <th scope="col" className="col-secundaria">
                    Código
                  </th>
                  <th scope="col">Descripción</th>
                  <th scope="col" className="col-secundaria">
                    Categoría
                  </th>
                  <th scope="col" className="cifra">
                    Cant.
                  </th>
                  <th scope="col" className="cifra col-secundaria">
                    Precio unitario
                  </th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {bienes.map((bien) => {
                  const baja = bien.estado === DADO_DE_BAJA
                  return (
                    <tr key={bien.id}>
                      <td className="col-secundaria">{bien.codigo}</td>
                      <td>
                        <strong className="celda-principal">{bien.descripcion}</strong>
                        <span className="celda-detalle-movil">
                          {bien.codigo} · {etiquetaCodigo(bien.categoria)} · {moneda(bien.precio_unitario)}
                        </span>
                      </td>
                      <td className="col-secundaria">{etiquetaCodigo(bien.categoria)}</td>
                      <td className="cifra">{bien.cantidad}</td>
                      <td className="cifra col-secundaria">{moneda(bien.precio_unitario)}</td>
                      <td>
                        <span className={`etiqueta ${baja ? 'etiqueta--neutral' : 'etiqueta--activo'}`}>{etiquetaCatalogo(catalogos?.estadoBien, bien.estado)}</span>
                      </td>
                      <td className="celda-acciones">
                        <div className="acciones-en-linea">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(bien)}>
                            Editar<span className="sr-only"> {bien.descripcion}</span>
                          </button>
                          {!baja && (
                            <button
                              type="button"
                              className="boton-secundario boton-pequeno"
                              onClick={() => {
                                setErrorBaja(null)
                                setBienBaja(bien)
                              }}
                            >
                              Dar de baja<span className="sr-only"> {bien.descripcion}</span>
                            </button>
                          )}
                        </div>
                        <div className="acciones-en-menu">
                          <MenuAcciones
                            etiqueta={`Acciones de ${bien.descripcion}`}
                            acciones={[
                              { etiqueta: 'Editar', onClick: () => abrirEditar(bien) },
                              ...(baja ? [] : [{ etiqueta: 'Dar de baja', onClick: () => setBienBaja(bien) }]),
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
          {/* Con bienes ya registrados la maqueta sigue disponible para agregar más por ambiente. */}
          {propiedadActual?.activa && (
            <section className="escenario-inventario escenario-inventario--compacto" aria-labelledby="inv-agregar">
              <MaquetaIso vacia={activos === 0} etiquetas onAmbiente={abrirAlta} />
              <h2 id="inv-agregar">Agregar más bienes</h2>
              <p>Toca un ambiente para registrar otro mueble o equipo en {propiedadNombre}.</p>
            </section>
          )}
        </>
      )}

      {bienBaja && (
        <Confirmacion
          titulo="¿Dar de baja este bien?"
          textoConfirmar="Dar de baja"
          peligro
          procesando={procesandoBaja}
          error={errorBaja}
          onConfirmar={confirmarBaja}
          onCancelar={() => setBienBaja(null)}
        >
          <p>
            <strong>{bienBaja.descripcion}</strong> ({bienBaja.cantidad} × {moneda(bienBaja.precio_unitario)}) de{' '}
            <strong>{propiedadNombre}</strong>.
          </p>
          <p>Dejará de contar en el valor total y en el acta de entrega. Seguirá visible en el listado como «Dado de baja».</p>
        </Confirmacion>
      )}

      {modalAbierto && (
        <Dialogo
          titulo={bienEdicion ? `Editar bien — ${bienEdicion.descripcion}` : 'Nuevo bien'}
          descripcion={bienEdicion ? propiedadNombre : undefined}
          onCerrar={() => setModalAbierto(false)}
          bloqueado={isSubmitting}
        >
          <form onSubmit={handleSubmit(guardarBien)} noValidate>
            {!bienEdicion && (
              <SelectorPropiedad
                id="bien-propiedad"
                etiqueta="Propiedad *"
                propiedades={opciones.datos}
                valor={propiedadAlta}
                bloquearInactivas
                onCambio={(id) => {
                  setPropiedadAlta(id)
                  setErrorPropiedadAlta(null)
                }}
                error={errorPropiedadAlta ?? undefined}
              />
            )}
            <div className="campo">
              <label htmlFor="descripcion">Descripción *</label>
              <input {...propsCampo('descripcion', errors.descripcion)} {...register('descripcion')} />
              <ErrorCampo id="descripcion" error={errors.descripcion} />
            </div>
            <div className="campo">
              <label htmlFor="categoria">Categoría *</label>
              <input {...propsCampo('categoria', errors.categoria)} {...register('categoria')} />
              <ErrorCampo id="categoria" error={errors.categoria} />
            </div>
            <div className="rejilla-formulario">
              <div className="campo">
                <label htmlFor="cantidad">Cantidad *</label>
                <input type="number" {...sinNegativos} min="1" inputMode="numeric" {...propsCampo('cantidad', errors.cantidad)} {...register('cantidad')} />
                <ErrorCampo id="cantidad" error={errors.cantidad} />
              </div>
              <div className="campo">
                <label htmlFor="precio_unitario">Precio unitario (USD) *</label>
                <input
                  type="number"
                  step="0.01"
                  {...sinNegativos}
                  inputMode="decimal"
                  {...propsCampo('precio_unitario', errors.precio_unitario)}
                  {...register('precio_unitario')}
                />
                <ErrorCampo id="precio_unitario" error={errors.precio_unitario} />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="estado">Estado *</label>
              <select {...propsCampo('estado', errors.estado)} {...register('estado')}>
                {/* Solo estados activos (y el actual del bien, aunque se haya desactivado). */}
                {catalogos?.estadoBien.filter((opcion) => opcion.activo !== false || opcion.codigo === bienEdicion?.estado).map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="estado" error={errors.estado} />
            </div>
            <div className="campo">
              <label htmlFor="observaciones">Observaciones</label>
              <input id="observaciones" {...register('observaciones')} />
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
