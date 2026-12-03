import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { EsqueletoTabla, EstadoError } from '../components/Estados'
import { useCatalogos } from '../hooks/useCatalogos'
import { mensajeError } from '../lib/formato'

interface Propiedad {
  id: string
  nombre: string
}

interface Informe {
  id: string
  mes: string
  ingreso_bruto: string
  porcentaje_aplicado: string
  comision: string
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

const mesActual = new Date().toISOString().slice(0, 7)

const esquemaInforme = z.object({
  mes: z.string().min(1, 'El mes es obligatorio'),
  ingreso_bruto: z.coerce.number().positive('El ingreso bruto debe ser mayor a 0'),
})
type FormularioInforme = z.output<typeof esquemaInforme>
type FormularioInformeEntrada = z.input<typeof esquemaInforme>

const esquemaNovedad = z.object({
  mes: z.string().min(1, 'El mes es obligatorio'),
  tipo: z.string().min(1, 'Selecciona un tipo'),
  descripcion: z.string().min(1, 'La descripción es obligatoria'),
  costo: z.coerce.number().min(0).default(0),
})
type FormularioNovedad = z.output<typeof esquemaNovedad>
type FormularioNovedadEntrada = z.input<typeof esquemaNovedad>

export function Informes() {
  const catalogos = useCatalogos()
  const [propiedades, setPropiedades] = useState<Propiedad[]>([])
  const [propiedadId, setPropiedadId] = useState('')
  const [cargandoPropiedades, setCargandoPropiedades] = useState(true)

  const [informes, setInformes] = useState<Informe[]>([])
  const [novedades, setNovedades] = useState<Novedad[]>([])
  const [porcentajeVigente, setPorcentajeVigente] = useState<number | null>(null)
  const [mesCerrado, setMesCerrado] = useState(false)

  const [modalInformeAbierto, setModalInformeAbierto] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorInforme, setErrorInforme] = useState<string | null>(null)

  const [modalNovedadAbierto, setModalNovedadAbierto] = useState(false)
  const [errorNovedad, setErrorNovedad] = useState<string | null>(null)

  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [intentoCarga, setIntentoCarga] = useState(0)

  useEffect(() => {
    setCargandoPropiedades(true)
    setErrorCarga(null)
    api
      .get<Propiedad[]>('/propiedades/opciones')
      .then((respuesta) => {
        const ordenadas = [...respuesta.data].sort((a, b) => a.nombre.localeCompare(b.nombre))
        setPropiedades(ordenadas)
        if (ordenadas[0]) setPropiedadId((actual) => actual || ordenadas[0].id)
      })
      .catch((error) => setErrorCarga(mensajeError(error, 'No se pudieron cargar las propiedades.')))
      .finally(() => setCargandoPropiedades(false))
  }, [intentoCarga])

  async function cargarDatos() {
    if (!propiedadId) return
    const [resInformes, resNovedades, resContratos] = await Promise.all([
      api.get<Informe[]>('/informes', { params: { propiedad_id: propiedadId } }),
      api.get<Novedad[]>('/novedades', { params: { propiedad_id: propiedadId } }),
      api.get<ContratoAdministracion[]>('/contratos', { params: { propiedad_id: propiedadId } }),
    ])
    setInformes(resInformes.data)
    setNovedades(resNovedades.data)
    const administracion = resContratos.data.find((c) => c.tipo === 'administracion' && c.estado !== 'terminado')
    setPorcentajeVigente(administracion?.porcentaje_comision ? Number(administracion.porcentaje_comision) : null)
  }

  useEffect(() => {
    cargarDatos().catch((error) => setErrorCarga(mensajeError(error, 'No se pudieron cargar los informes.')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propiedadId])

  const {
    register: registrarInforme,
    handleSubmit: handleSubmitInforme,
    reset: resetInforme,
    watch: watchInforme,
    formState: { errors: errorsInforme },
  } = useForm<FormularioInformeEntrada, unknown, FormularioInforme>({ resolver: zodResolver(esquemaInforme) })
  const ingresoBrutoVigilado = watchInforme('ingreso_bruto')
  const mesInformeVigilado = watchInforme('mes')

  useEffect(() => {
    if (!propiedadId || !mesInformeVigilado) return
    api
      .get<{ estado: string }[]>('/cierre', { params: { propiedad_id: propiedadId, mes: mesInformeVigilado } })
      .then((respuesta) => setMesCerrado(respuesta.data[0]?.estado === 'cerrado'))
  }, [propiedadId, mesInformeVigilado])

  const {
    register: registrarNovedad,
    handleSubmit: handleSubmitNovedad,
    reset: resetNovedad,
    formState: { errors: errorsNovedad },
  } = useForm<FormularioNovedadEntrada, unknown, FormularioNovedad>({ resolver: zodResolver(esquemaNovedad) })

  function abrirNuevoInforme() {
    setErrorInforme(null)
    setArchivo(null)
    resetInforme({ mes: mesActual, ingreso_bruto: 0 })
    setModalInformeAbierto(true)
  }

  async function guardarInforme(datos: FormularioInforme) {
    setErrorInforme(null)
    if (!archivo) {
      setErrorInforme('Debes adjuntar el informe en PDF')
      return
    }
    const formData = new FormData()
    formData.append('propiedad_id', propiedadId)
    formData.append('mes', datos.mes)
    formData.append('ingreso_bruto', String(datos.ingreso_bruto))
    formData.append('pdf', archivo)

    try {
      await api.post('/informes', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setModalInformeAbierto(false)
      await cargarDatos()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorInforme(mensaje)
    }
  }

  function abrirNuevaNovedad() {
    setErrorNovedad(null)
    resetNovedad({ mes: mesActual, tipo: '', descripcion: '', costo: 0 })
    setModalNovedadAbierto(true)
  }

  async function guardarNovedad(datos: FormularioNovedad) {
    setErrorNovedad(null)
    try {
      await api.post('/novedades', { ...datos, propiedad_id: propiedadId })
      setModalNovedadAbierto(false)
      await cargarDatos()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorNovedad(mensaje)
    }
  }

  async function descargarPdf(informe: Informe) {
    const respuesta = await api.get(`/informes/${informe.id}/pdf`, { responseType: 'blob' })
    const url = URL.createObjectURL(respuesta.data as Blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `informe-${informe.mes.slice(0, 7)}.pdf`
    enlace.click()
    URL.revokeObjectURL(url)
  }

  if (cargandoPropiedades) return <EsqueletoTabla columnas={4} />
  if (errorCarga && propiedades.length === 0) {
    return <EstadoError mensaje={errorCarga} onReintentar={() => setIntentoCarga((n) => n + 1)} />
  }

  const comisionEnVivo =
    porcentajeVigente != null && ingresoBrutoVigilado
      ? (Number(ingresoBrutoVigilado) * porcentajeVigente) / 100
      : null

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Informes y novedades</h1>
      </div>

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="inf-propiedad">Propiedad</label>
          <select id="inf-propiedad" value={propiedadId} onChange={(e) => setPropiedadId(e.target.value)}>
            {propiedades.map((propiedad) => (
              <option key={propiedad.id} value={propiedad.id}>
                {propiedad.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {errorCarga && (
        <EstadoError
          mensaje={errorCarga}
          onReintentar={() => {
            setErrorCarga(null)
            cargarDatos().catch((error) => setErrorCarga(mensajeError(error, 'No se pudieron cargar los informes.')))
          }}
        />
      )}

      <div className="encabezado-pagina" style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16 }}>Informes mensuales</h2>
        <button type="button" onClick={abrirNuevoInforme} disabled={!propiedadId}>
          Nuevo informe
        </button>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Ingreso bruto</th>
              <th>% aplicado</th>
              <th>Comisión</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {informes.map((informe) => (
              <tr key={informe.id}>
                <td>{informe.mes.slice(0, 7)}</td>
                <td>${Number(informe.ingreso_bruto).toFixed(2)}</td>
                <td>{Number(informe.porcentaje_aplicado).toFixed(0)}%</td>
                <td>${Number(informe.comision).toFixed(2)}</td>
                <td>
                  <button type="button" className="boton-secundario" onClick={() => descargarPdf(informe)}>
                    PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="encabezado-pagina" style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16 }}>Novedades (daños o reposición)</h2>
        <button type="button" onClick={abrirNuevaNovedad} disabled={!propiedadId}>
          Nueva novedad
        </button>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Tipo</th>
              <th>Descripción</th>
              <th>Costo</th>
            </tr>
          </thead>
          <tbody>
            {novedades.map((novedad) => (
              <tr key={novedad.id}>
                <td>{novedad.mes.slice(0, 7)}</td>
                <td style={{ textTransform: 'capitalize' }}>{novedad.tipo}</td>
                <td>{novedad.descripcion}</td>
                <td>${Number(novedad.costo).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalInformeAbierto && (
        <div className="modal-fondo" onClick={() => setModalInformeAbierto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Nuevo informe mensual</h2>
            <form onSubmit={handleSubmitInforme(guardarInforme)} noValidate>
              <div className="campo">
                <label htmlFor="mes">Mes *</label>
                <input id="mes" type="month" {...registrarInforme('mes')} />
                {errorsInforme.mes && <p className="campo-error">{errorsInforme.mes.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="ingreso_bruto">Ingreso bruto *</label>
                <input id="ingreso_bruto" type="number" step="0.01" {...registrarInforme('ingreso_bruto')} />
                {errorsInforme.ingreso_bruto && <p className="campo-error">{errorsInforme.ingreso_bruto.message}</p>}
              </div>

              {mesCerrado && (
                <div className="aviso-banner">
                  <strong>Mes cerrado:</strong> este período quedó en solo lectura, no se pueden registrar informes.
                </div>
              )}

              {porcentajeVigente != null ? (
                <div className="tarjeta" style={{ padding: 12, margin: '8px 0' }}>
                  {Number(ingresoBrutoVigilado || 0).toFixed(2)} × {porcentajeVigente}% = $
                  {(comisionEnVivo ?? 0).toFixed(2)} de comisión
                </div>
              ) : (
                <p className="campo-error">Esta propiedad no tiene un contrato de administración vigente.</p>
              )}

              <div className="campo">
                <label htmlFor="pdf_informe">Informe en PDF *</label>
                <input
                  id="pdf_informe"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                />
              </div>

              {errorInforme && <p className="campo-error">{errorInforme}</p>}

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setModalInformeAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" disabled={mesCerrado}>
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalNovedadAbierto && (
        <div className="modal-fondo" onClick={() => setModalNovedadAbierto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Nueva novedad</h2>
            <form onSubmit={handleSubmitNovedad(guardarNovedad)} noValidate>
              <div className="campo">
                <label htmlFor="novedad_mes">Mes *</label>
                <input id="novedad_mes" type="month" {...registrarNovedad('mes')} />
                {errorsNovedad.mes && <p className="campo-error">{errorsNovedad.mes.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="novedad_tipo">Tipo *</label>
                <select id="novedad_tipo" {...registrarNovedad('tipo')}>
                  <option value="">Selecciona…</option>
                  {catalogos?.tipoNovedad.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
                {errorsNovedad.tipo && <p className="campo-error">{errorsNovedad.tipo.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="novedad_descripcion">Descripción *</label>
                <input id="novedad_descripcion" {...registrarNovedad('descripcion')} />
                {errorsNovedad.descripcion && <p className="campo-error">{errorsNovedad.descripcion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="novedad_costo">Costo</label>
                <input id="novedad_costo" type="number" step="0.01" {...registrarNovedad('costo')} />
              </div>

              {errorNovedad && <p className="campo-error">{errorNovedad}</p>}

              <div className="modal__acciones">
                <button type="button" className="boton-secundario" onClick={() => setModalNovedadAbierto(false)}>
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
