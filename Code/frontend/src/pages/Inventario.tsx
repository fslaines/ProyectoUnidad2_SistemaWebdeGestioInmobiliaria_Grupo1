import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import { EsqueletoTabla, EstadoError } from '../components/Estados'
import { useCatalogos } from '../hooks/useCatalogos'
import { mensajeError, moneda } from '../lib/formato'

interface Propiedad {
  id: string
  nombre: string
}

interface Bien {
  id: string
  descripcion: string
  categoria: string
  cantidad: number
  precio_unitario: string
  estado: string
  fecha: string
  observaciones: string | null
}

const esquemaBien = z.object({
  descripcion: z.string().min(1, 'La descripción es obligatoria'),
  categoria: z.string().min(1, 'La categoría es obligatoria'),
  cantidad: z.coerce.number().int().positive('Debe ser mayor a 0'),
  precio_unitario: z.coerce.number().min(0, 'No puede ser negativo'),
  estado: z.string().min(1),
  observaciones: z.string().optional(),
})

type FormularioBien = z.output<typeof esquemaBien>
type FormularioBienEntrada = z.input<typeof esquemaBien>

export function Inventario() {
  const catalogos = useCatalogos()
  const [propiedades, setPropiedades] = useState<Propiedad[]>([])
  const [propiedadId, setPropiedadId] = useState('')
  const [bienes, setBienes] = useState<Bien[]>([])
  const [valorTotal, setValorTotal] = useState(0)
  const [cargandoPropiedades, setCargandoPropiedades] = useState(true)

  const [modalAbierto, setModalAbierto] = useState(false)
  const [bienEdicion, setBienEdicion] = useState<Bien | null>(null)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)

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

  async function cargarInventario(id: string) {
    const [resBienes, resValor] = await Promise.all([
      api.get<Bien[]>(`/inventario/propiedad/${id}`),
      api.get<{ valor_total: number }>(`/inventario/propiedad/${id}/valor`),
    ])
    setBienes(resBienes.data)
    setValorTotal(resValor.data.valor_total)
  }

  useEffect(() => {
    if (propiedadId) {
      cargarInventario(propiedadId).catch((error) =>
        setErrorCarga(mensajeError(error, 'No se pudo cargar el inventario.')),
      )
    }
  }, [propiedadId])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormularioBienEntrada, unknown, FormularioBien>({ resolver: zodResolver(esquemaBien) })

  function abrirAlta() {
    setBienEdicion(null)
    setErrorFormulario(null)
    reset({ descripcion: '', categoria: '', cantidad: 1, precio_unitario: 0, estado: 'nuevo', observaciones: '' })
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
    try {
      if (bienEdicion) {
        await api.put(`/inventario/${bienEdicion.id}`, datos)
      } else {
        await api.post(`/inventario/propiedad/${propiedadId}`, datos)
      }
      setModalAbierto(false)
      await cargarInventario(propiedadId)
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ?? 'No se pudo guardar'
      setErrorFormulario(mensaje)
    }
  }

  async function darDeBaja(bien: Bien) {
    await api.put(`/inventario/${bien.id}`, { estado: 'dado_de_baja' })
    await cargarInventario(propiedadId)
  }

  async function descargarActa() {
    const respuesta = await api.get(`/inventario/propiedad/${propiedadId}/acta`, { responseType: 'blob' })
    const url = URL.createObjectURL(respuesta.data as Blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = 'acta-entrega.pdf'
    enlace.click()
    URL.revokeObjectURL(url)
  }

  if (cargandoPropiedades) return <EsqueletoTabla columnas={4} />
  if (errorCarga && propiedades.length === 0) {
    return <EstadoError mensaje={errorCarga} onReintentar={() => setIntentoCarga((n) => n + 1)} />
  }

  return (
    <div>
      <div className="encabezado-pagina">
        <h1>Inventario</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="boton-secundario" onClick={descargarActa} disabled={!propiedadId}>
            Descargar acta
          </button>
          <button type="button" onClick={abrirAlta} disabled={!propiedadId}>
            Nuevo bien
          </button>
        </div>
      </div>

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="inv-propiedad">Propiedad</label>
          <select id="inv-propiedad" value={propiedadId} onChange={(e) => setPropiedadId(e.target.value)}>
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
            if (propiedadId) cargarInventario(propiedadId).catch((error) => setErrorCarga(mensajeError(error, 'No se pudo cargar el inventario.')))
          }}
        />
      )}

      <div className="kpis">
        <div className="kpi">
          <span className="kpi__valor cifra">{moneda(valorTotal)}</span>
          <span className="kpi__etiqueta">Valor total (bienes activos)</span>
        </div>
        <div className="kpi">
          <span className="kpi__valor">{bienes.length}</span>
          <span className="kpi__etiqueta">Bienes registrados</span>
        </div>
      </div>

      <div className="tabla-contenedor">
        <table className="tabla">
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Categoría</th>
              <th>Cantidad</th>
              <th>Precio unitario</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {bienes.map((bien) => (
              <tr key={bien.id}>
                <td>{bien.descripcion}</td>
                <td>{bien.categoria}</td>
                <td>{bien.cantidad}</td>
                <td>${Number(bien.precio_unitario).toFixed(2)}</td>
                <td>
                  <span className={`etiqueta ${bien.estado === 'dado_de_baja' ? 'etiqueta--inactivo' : 'etiqueta--activo'}`}>
                    {bien.estado.replace('_', ' ')}
                  </span>
                </td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="boton-secundario" onClick={() => abrirEditar(bien)}>
                    Editar
                  </button>
                  {bien.estado !== 'dado_de_baja' && (
                    <button type="button" className="boton-secundario" onClick={() => darDeBaja(bien)}>
                      Dar de baja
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
            <h2>{bienEdicion ? 'Editar bien' : 'Nuevo bien'}</h2>
            <form onSubmit={handleSubmit(guardarBien)} noValidate>
              <div className="campo">
                <label htmlFor="descripcion">Descripción *</label>
                <input id="descripcion" {...register('descripcion')} />
                {errors.descripcion && <p className="campo-error">{errors.descripcion.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="categoria">Categoría *</label>
                <input id="categoria" {...register('categoria')} />
                {errors.categoria && <p className="campo-error">{errors.categoria.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="cantidad">Cantidad *</label>
                <input id="cantidad" type="number" {...register('cantidad')} />
                {errors.cantidad && <p className="campo-error">{errors.cantidad.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="precio_unitario">Precio unitario *</label>
                <input id="precio_unitario" type="number" step="0.01" {...register('precio_unitario')} />
                {errors.precio_unitario && <p className="campo-error">{errors.precio_unitario.message}</p>}
              </div>
              <div className="campo">
                <label htmlFor="estado">Estado *</label>
                <select id="estado" {...register('estado')}>
                  {catalogos?.estadoBien.map((opcion) => (
                    <option key={opcion.codigo} value={opcion.codigo}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="observaciones">Observaciones</label>
                <input id="observaciones" {...register('observaciones')} />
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
