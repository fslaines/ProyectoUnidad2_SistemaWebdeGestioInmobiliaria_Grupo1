import { useState, type FormEvent } from 'react'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { AreaTabla, EsqueletoTabla, EstadoError, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { camposError, mensajeError } from '../lib/formato'

type Ambito = 'propiedad' | 'bien'

interface Estado {
  codigo: string
  etiqueta: string
  orden: number
  activo: boolean
  sistema: boolean
  en_uso: number | null
}

type ListaEstados = Record<Ambito, Estado[]>

const SECCIONES: { ambito: Ambito; titulo: string; ayuda: string; registros: string }[] = [
  {
    ambito: 'propiedad',
    titulo: 'Estados de propiedades',
    ayuda: 'Se eligen al registrar o editar una propiedad (p. ej. Libre, Rentada, Mantenimiento).',
    registros: 'propiedades',
  },
  {
    ambito: 'bien',
    titulo: 'Estados de bienes de inventario',
    ayuda: 'Se eligen al registrar o editar un bien del inventario (p. ej. Nuevo, Bueno, Dañado).',
    registros: 'bienes',
  },
]

/** Estados que calcula el sistema: se muestran como referencia, no se editan. */
const ESTADOS_CALCULADOS = [
  { titulo: 'Contratos', estados: ['Vigente', 'Vencido', 'Terminado'], ayuda: 'Se calculan con las fechas del contrato.' },
  { titulo: 'Cierre de mes', estados: ['Abierto', 'En revisión', 'Cerrado'], ayuda: 'Cambian al revisar y cerrar el mes.' },
]

function SeccionEstados({
  ambito,
  titulo,
  ayuda,
  registros,
  estados,
  onCambio,
}: {
  ambito: Ambito
  titulo: string
  ayuda: string
  registros: string
  estados: Estado[]
  onCambio: (mensaje: string) => Promise<void>
}) {
  const [nuevo, setNuevo] = useState('')
  const [errorNuevo, setErrorNuevo] = useState<string | null>(null)
  const [creando, setCreando] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [textoEdicion, setTextoEdicion] = useState('')
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null)
  const [guardando, setGuardando] = useState<string | null>(null)
  const [errorFila, setErrorFila] = useState<string | null>(null)
  const idNuevo = `estado-nuevo-${ambito}`

  async function crear(evento: FormEvent) {
    evento.preventDefault()
    const etiqueta = nuevo.trim()
    if (etiqueta.length < 2) {
      setErrorNuevo('Escribe un nombre de al menos 2 letras.')
      return
    }
    setCreando(true)
    setErrorNuevo(null)
    try {
      await api.post(`/estados/${ambito}`, { etiqueta })
      setNuevo('')
      await onCambio(`Estado «${etiqueta}» creado.`)
    } catch (error) {
      setErrorNuevo(camposError(error).etiqueta ?? mensajeError(error, 'No se pudo crear el estado.'))
    } finally {
      setCreando(false)
    }
  }

  function empezarEdicion(estado: Estado) {
    setEditando(estado.codigo)
    setTextoEdicion(estado.etiqueta)
    setErrorEdicion(null)
  }

  async function guardarEdicion(estado: Estado) {
    const etiqueta = textoEdicion.trim()
    if (etiqueta.length < 2) {
      setErrorEdicion('Escribe un nombre de al menos 2 letras.')
      return
    }
    if (etiqueta === estado.etiqueta) {
      setEditando(null)
      return
    }
    setGuardando(estado.codigo)
    setErrorEdicion(null)
    try {
      await api.put(`/estados/${ambito}/${estado.codigo}`, { etiqueta })
      setEditando(null)
      await onCambio(`«${estado.etiqueta}» ahora se llama «${etiqueta}».`)
    } catch (error) {
      setErrorEdicion(camposError(error).etiqueta ?? mensajeError(error, 'No se pudo cambiar el nombre.'))
    } finally {
      setGuardando(null)
    }
  }

  async function alternarActivo(estado: Estado) {
    setGuardando(estado.codigo)
    setErrorFila(null)
    try {
      await api.put(`/estados/${ambito}/${estado.codigo}`, { activo: !estado.activo })
      await onCambio(`Estado «${estado.etiqueta}» ${estado.activo ? 'desactivado' : 'activado'}.`)
    } catch (error) {
      setErrorFila(mensajeError(error, 'No se pudo cambiar el estado.'))
    } finally {
      setGuardando(null)
    }
  }

  return (
    <section className="seccion" aria-labelledby={`titulo-${ambito}`}>
      <h2 id={`titulo-${ambito}`} className="seccion__titulo">
        {titulo} ({estados.length})
      </h2>
      <p className="seccion__ayuda">{ayuda}</p>

      <form className="estados-alta" onSubmit={crear} noValidate>
        <div className="campo">
          <label htmlFor={idNuevo}>Nuevo estado</label>
          <input
            id={idNuevo}
            value={nuevo}
            maxLength={60}
            placeholder="Nombre del estado"
            aria-invalid={errorNuevo ? true : undefined}
            aria-describedby={errorNuevo ? `${idNuevo}-error` : undefined}
            onChange={(e) => {
              setNuevo(e.target.value)
              setErrorNuevo(null)
            }}
          />
        </div>
        <button type="submit" disabled={creando} aria-busy={creando}>
          <Icono nombre="mas" /> {creando ? 'Creando…' : 'Crear estado'}
        </button>
      </form>
      {errorNuevo && (
        <p className="campo-error" id={`${idNuevo}-error`}>
          {errorNuevo}
        </p>
      )}
      {errorFila && (
        <p className="alerta alerta--error" role="alert">
          {errorFila}
        </p>
      )}

      <AreaTabla etiqueta={titulo}>
        <table className="tabla tabla--responsiva">
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col" className="col-secundaria">
                Código
              </th>
              <th scope="col" className="cifra col-secundaria">
                En uso
              </th>
              <th scope="col">Situación</th>
              <th scope="col">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {estados.map((estado) => {
              const enEdicion = editando === estado.codigo
              const ocupado = guardando === estado.codigo
              const idEdicion = `estado-${ambito}-${estado.codigo}`
              return (
                <tr key={estado.codigo}>
                  <td>
                    {enEdicion ? (
                      <>
                        <div className="estado-edicion">
                          <label htmlFor={idEdicion} className="sr-only">
                            Nuevo nombre de {estado.etiqueta}
                          </label>
                          <input
                            id={idEdicion}
                            value={textoEdicion}
                            maxLength={60}
                            autoFocus
                            aria-invalid={errorEdicion ? true : undefined}
                            aria-describedby={errorEdicion ? `${idEdicion}-error` : undefined}
                            onChange={(e) => setTextoEdicion(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                void guardarEdicion(estado)
                              } else if (e.key === 'Escape') {
                                e.preventDefault()
                                setEditando(null)
                              }
                            }}
                          />
                        </div>
                        {errorEdicion && (
                          <p className="campo-error" id={`${idEdicion}-error`}>
                            {errorEdicion}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <strong className="celda-principal">{estado.etiqueta}</strong>
                        {estado.sistema && <span className="celda-detalle">Lo usa el sistema: se puede renombrar, no desactivar</span>}
                      </>
                    )}
                  </td>
                  <td className="col-secundaria">
                    <code>{estado.codigo}</code>
                  </td>
                  <td className="cifra col-secundaria">
                    {estado.en_uso === null ? '—' : `${estado.en_uso} ${registros}`}
                  </td>
                  <td>
                    <span className={`etiqueta ${estado.activo ? 'etiqueta--activo' : 'etiqueta--neutral'}`}>
                      {estado.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="celda-acciones">
                    <div className="grupo-botones">
                      {enEdicion ? (
                        <>
                          <button type="button" className="boton-pequeno" onClick={() => void guardarEdicion(estado)} disabled={ocupado}>
                            {ocupado ? 'Guardando…' : 'Guardar'}
                          </button>
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => setEditando(null)} disabled={ocupado}>
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => empezarEdicion(estado)} disabled={ocupado}>
                            Editar<span className="sr-only"> {estado.etiqueta}</span>
                          </button>
                          {!estado.sistema && (
                            <button
                              type="button"
                              className="boton-secundario boton-pequeno"
                              onClick={() => void alternarActivo(estado)}
                              disabled={ocupado}
                              aria-busy={ocupado}
                            >
                              {estado.activo ? 'Desactivar' : 'Activar'}
                              <span className="sr-only"> {estado.etiqueta}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </AreaTabla>
    </section>
  )
}

export function Estados() {
  const consulta = useConsulta(() => api.get<ListaEstados>('/estados').then((r) => r.data), [])
  const { mensaje, confirmar } = useConfirmacion()

  async function alCambiar(texto: string) {
    confirmar(texto)
    await consulta.recargar()
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Estados</h1>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>
      <p className="seccion__ayuda">
        Los estados no se eliminan: se desactivan. Un estado inactivo deja de ofrecerse en los formularios, pero los registros que ya lo
        tienen lo conservan.
      </p>

      <AvisoConfirmacion mensaje={mensaje} />

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={5} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : (
        consulta.datos && (
          <>
            {SECCIONES.map((seccion) => (
              <SeccionEstados key={seccion.ambito} {...seccion} estados={consulta.datos![seccion.ambito]} onCambio={alCambiar} />
            ))}

            <section className="seccion" aria-labelledby="titulo-calculados">
              <h2 id="titulo-calculados" className="seccion__titulo">
                Estados calculados por el sistema
              </h2>
              <p className="seccion__ayuda">Dependen de fechas y procesos, por eso no se editan aquí.</p>
              <ul className="lista-historial">
                {ESTADOS_CALCULADOS.map((grupo) => (
                  <li key={grupo.titulo}>
                    <strong>{grupo.titulo}:</strong> {grupo.estados.join(', ')}. {grupo.ayuda}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )
      )}
    </div>
  )
}
