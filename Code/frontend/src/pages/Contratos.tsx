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

const ETIQUETA_ESTADO: Record<Contrato['estado'], string> = {
  vigente: 'etiqueta--activo',
  vencido: 'etiqueta--inactivo',
  terminado: 'etiqueta--neutral',
}

const esquemaContrato = z.object({
  propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
  tipo: z.enum(['arrendamiento', 'administracion', 'anticresis']),
  fecha_firma: z.string().min(1, 'Obligatoria'),
  fecha_inicio: z.string().min(1, 'Obligatoria'),
  fecha_vencimiento: z.string().min(1, 'Obligatoria'),
  garantia: z.coerce.number().min(0).default(0),
  porcentaje_comision: z.string().optional(),
  dias_aviso: z.string().optional(),
  inquilino_nombre: z.string().optional(),
  inquilino_cedula: z.string().optional(),
  inquilino_telefono: z.string().optional(),
  inquilino_email: z.string().optional(),
})

type FormularioContrato = z.output<typeof esquemaContrato>
type FormularioContratoEntrada = z.input<typeof esquemaContrato>

export function Contratos() {
  const catalogos = useCatalogos()
  const [propiedades, setPropiedades] = useState<Propiedad[]>([])
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [cargando, setCargando] = useState(true)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormularioContratoEntrada, unknown, FormularioContrato>({ resolver: zodResolver(esquemaContrato) })
  const tipoSeleccionado = watch('tipo')

  async function cargarDatos() {
    setCargando(true)
    const [resPropiedades, resContratos, resAlertas] = await Promise.all([
      api.get<Propiedad[]>('/propiedades'),
      api.get<Contrato[]>('/contratos'),
      api.get<Alerta[]>('/alertas/contratos'),
    ])
    setPropiedades(resPropiedades.data)
    setContratos(resContratos.data)
    setAlertas(resAlertas.data)
    setCargando(false)
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  function abrirAlta() {
    setErrorFormulario(null)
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
      setErrorFormulario('Debes adjuntar el contrato en PDF')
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
      await cargarDatos()
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorFormulario(mensaje)
    }
  }

  async function descargarPdf(contrato: Contrato) {
    const respuesta = await api.get(`/contratos/${contrato.id}/pdf`, { responseType: 'blob' })
    const url = URL.createObjectURL(respuesta.data as Blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `contrato-${contrato.propiedad_nombre}.pdf`
    enlace.click()
    URL.revokeObjectURL(url)
  }

  async function terminarContrato(contrato: Contrato) {
    await api.patch(`/contratos/${contrato.id}/terminar`)
    await cargarDatos()
  }

  if (cargando) return <p>Cargando…</p>

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Contratos</h1>
        <button type="button" onClick={abrirAlta}>
          Nuevo contrato
        </button>
      </div>

      {alertas.length > 0 && (
        <div className="aviso-banner">
          <strong>Contratos por vencer</strong>
          <ul>
            {alertas.map((alerta) => (
              <li key={alerta.id}>
                {alerta.propiedad_nombre}: vence el {alerta.fecha_vencimiento.slice(0, 10)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Tipo</th>
              <th>Inquilino</th>
              <th>Vencimiento</th>
              <th>Comisión</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {contratos.map((contrato) => (
              <tr key={contrato.id}>
                <td>{contrato.propiedad_nombre}</td>
                <td style={{ textTransform: 'capitalize' }}>{contrato.tipo}</td>
                <td>{contrato.inquilino_nombre ?? '—'}</td>
                <td>{contrato.fecha_vencimiento.slice(0, 10)}</td>
                <td>{contrato.porcentaje_comision ? `${contrato.porcentaje_comision}%` : '—'}</td>
                <td>
                  <span className={`etiqueta ${ETIQUETA_ESTADO[contrato.estado]}`}>{contrato.estado}</span>
                </td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="boton-secundario" onClick={() => descargarPdf(contrato)}>
                    PDF
                  </button>
                  {contrato.estado !== 'terminado' && (
                    <button type="button" className="boton-secundario" onClick={() => terminarContrato(contrato)}>
                      Terminar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalAbierto && (
        <div className="modal-fondo" onClick={() => setModalAbierto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Nuevo contrato</h2>
            <form onSubmit={handleSubmit(guardarContrato)} noValidate>
              <div className="campo">
                <label htmlFor="propiedad_id">Propiedad *</label>
                <select id="propiedad_id" {...register('propiedad_id')}>
                  <option value="">Selecciona…</option>
                  {propiedades.map((propiedad) => (
                    <option key={propiedad.id} value={propiedad.id}>
                      {propiedad.nombre}
                    </option>
                  ))}
                </select>
                {errors.propiedad_id && <p className="campo-error">{errors.propiedad_id.message}</p>}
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
                <input id="fecha_firma" type="date" {...register('fecha_firma')} />
                {errors.fecha_firma && <p className="campo-error">{errors.fecha_firma.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="fecha_inicio">Fecha de inicio *</label>
                <input id="fecha_inicio" type="date" {...register('fecha_inicio')} />
                {errors.fecha_inicio && <p className="campo-error">{errors.fecha_inicio.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="fecha_vencimiento">Fecha de vencimiento *</label>
                <input id="fecha_vencimiento" type="date" {...register('fecha_vencimiento')} />
                {errors.fecha_vencimiento && <p className="campo-error">{errors.fecha_vencimiento.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="garantia">Garantía</label>
                <input id="garantia" type="number" step="0.01" {...register('garantia')} />
              </div>
              <div className="campo">
                <label htmlFor="dias_aviso">Días de aviso de vencimiento</label>
                <input id="dias_aviso" type="number" {...register('dias_aviso')} />
              </div>

              {tipoSeleccionado === 'administracion' && (
                <div className="campo">
                  <label htmlFor="porcentaje_comision">Porcentaje de comisión *</label>
                  <select id="porcentaje_comision" {...register('porcentaje_comision')}>
                    <option value="">Selecciona…</option>
                    <option value="20">20%</option>
                    <option value="25">25%</option>
                    <option value="30">30%</option>
                  </select>
                </div>
              )}

              {tipoSeleccionado !== 'administracion' && (
                <>
                  <div className="campo">
                    <label htmlFor="inquilino_nombre">Nombre del inquilino</label>
                    <input id="inquilino_nombre" {...register('inquilino_nombre')} />
                  </div>
                  <div className="campo">
                    <label htmlFor="inquilino_cedula">Cédula del inquilino</label>
                    <input id="inquilino_cedula" {...register('inquilino_cedula')} />
                  </div>
                </>
              )}

              <div className="campo">
                <label htmlFor="pdf">Contrato en PDF *</label>
                <input
                  id="pdf"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                />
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
