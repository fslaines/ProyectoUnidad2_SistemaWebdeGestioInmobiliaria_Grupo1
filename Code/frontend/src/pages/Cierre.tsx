import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/cliente'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion } from '../components/Dialogo'
import { Liquidacion, textoSaldo, type DatosLiquidacion } from '../components/Liquidacion'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { useAuth } from '../context/AuthContext'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { useConsulta } from '../hooks/useConsulta'
import { mensajeError, moneda, mes as nombreMes, mesActual } from '../lib/formato'

interface EstadoCierre {
  propiedad_id: string
  propiedad_nombre: string
  estado: 'abierto' | 'en_revision' | 'cerrado'
  cerrado_en: string | null
  tiene_ingresos: boolean
  liquidacion_comision: string | null
  liquidacion_recibido: string | null
  liquidacion_saldo: string | null
}

const ETIQUETA_ESTADO: Record<EstadoCierre['estado'], { clase: string; texto: string }> = {
  abierto: { clase: 'etiqueta--info', texto: 'Abierto' },
  en_revision: { clase: 'etiqueta--advertencia', texto: 'En revisión' },
  cerrado: { clase: 'etiqueta--activo', texto: 'Cerrado' },
}

const formatoFechaHora = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' })

export function Cierre() {
  const [params, setParams] = useSearchParams()
  const mes = params.get('mes') || mesActual()
  const periodo = nombreMes(mes)
  const [error, setError] = useState<string | null>(null)
  const [procesando, setProcesando] = useState<string | null>(null)
  const [filaCerrar, setFilaCerrar] = useState<EstadoCierre | null>(null)
  const [filaReabrir, setFilaReabrir] = useState<EstadoCierre | null>(null)
  const { sesion } = useAuth()
  // Misma regla que el servidor: reabrir un mes cerrado es exclusivo del administrador general.
  const puedeReabrir = sesion?.rol === 'administrador'
  const { mensaje: confirmacion, confirmar } = useConfirmacion()

  const consulta = useConsulta(() => api.get<EstadoCierre[]>('/cierre', { params: { mes } }).then((r) => r.data), [mes])
  const filas = consulta.datos ?? []

  // Detalle de la liquidación con el administrador de la fila que se va a cerrar (misma consulta que Informes).
  const [liquidacionCerrar, setLiquidacionCerrar] = useState<DatosLiquidacion | null>(null)
  function abrirCierre(fila: EstadoCierre) {
    setError(null)
    setLiquidacionCerrar(null)
    setFilaCerrar(fila)
    api
      .get<DatosLiquidacion>('/informes/liquidacion', { params: { propiedad_id: fila.propiedad_id, mes } })
      .then((r) => setLiquidacionCerrar(r.data))
      .catch(() => setLiquidacionCerrar(null))
  }

  async function pasarARevision(fila: EstadoCierre) {
    setError(null)
    setProcesando(fila.propiedad_id)
    try {
      await api.patch(`/cierre/${fila.propiedad_id}/revision`, { mes })
      confirmar(`${fila.propiedad_nombre}: ${periodo} pasó a revisión.`)
      await consulta.recargar()
    } catch (fallo) {
      setError(mensajeError(fallo, 'No se pudo actualizar el estado.'))
    } finally {
      setProcesando(null)
    }
  }

  async function cerrarMes() {
    if (!filaCerrar) return
    setError(null)
    setProcesando(filaCerrar.propiedad_id)
    try {
      await api.patch(`/cierre/${filaCerrar.propiedad_id}/cerrar`, { mes })
      confirmar(`${filaCerrar.propiedad_nombre}: ${periodo} quedó cerrado.`)
      setFilaCerrar(null)
      await consulta.recargar()
    } catch (fallo) {
      setError(mensajeError(fallo, 'No se pudo cerrar el mes.'))
    } finally {
      setProcesando(null)
    }
  }

  async function reabrirMes() {
    if (!filaReabrir) return
    setError(null)
    setProcesando(filaReabrir.propiedad_id)
    try {
      await api.patch(`/cierre/${filaReabrir.propiedad_id}/reabrir`, { mes })
      confirmar(`${filaReabrir.propiedad_nombre}: ${periodo} se reabrió y quedó en revisión.`)
      setFilaReabrir(null)
      await consulta.recargar()
    } catch (fallo) {
      setError(mensajeError(fallo, 'No se pudo reabrir el mes.'))
    } finally {
      setProcesando(null)
    }
  }

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Cierre de mes</h1>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="cierre-mes">Mes</label>
          <input
            id="cierre-mes"
            type="month"
            value={mes}
            onChange={(e) => e.target.value && setParams({ mes: e.target.value }, { replace: true })}
          />
        </div>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {error && !filaCerrar && !filaReabrir && (
        <p className="alerta alerta--error" role="alert">
          {error}
        </p>
      )}

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : filas.length === 0 ? (
        <EstadoVacio titulo={`Sin propiedades para ${periodo}`}>No hay propiedades con período que cerrar en este mes.</EstadoVacio>
      ) : (
        <AreaTabla etiqueta={`Estado de cierre de ${periodo}`} actualizando={consulta.actualizando}>
          <table className="tabla tabla--responsiva">
            <caption className="sr-only">Estado de cierre de {periodo}</caption>
            <thead>
              <tr>
                <th scope="col">Propiedad</th>
                <th scope="col">Estado</th>
                <th scope="col" className="cifra">
                  Liquidación administrador
                </th>
                <th scope="col" className="col-secundaria">
                  Cerrado el
                </th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => (
                <tr key={fila.propiedad_id}>
                  <td>
                    <strong className="celda-principal">{fila.propiedad_nombre}</strong>
                  </td>
                  <td>
                    <span className={`etiqueta ${ETIQUETA_ESTADO[fila.estado].clase}`}>{ETIQUETA_ESTADO[fila.estado].texto}</span>
                    {fila.estado !== 'cerrado' && !fila.tiene_ingresos && (
                      <span className="celda-detalle" id={`sin-ingresos-${fila.propiedad_id}`}>
                        Sin ingresos registrados: no se puede cerrar
                      </span>
                    )}
                  </td>
                  <td className="cifra">
                    {fila.liquidacion_saldo != null ? (
                      <>
                        {textoSaldo(fila.liquidacion_saldo).importe}
                        <span className="celda-detalle">{textoSaldo(fila.liquidacion_saldo).etiqueta}</span>
                        <span className="celda-detalle">
                          Comisión {moneda(fila.liquidacion_comision)} · recibido {moneda(fila.liquidacion_recibido)}
                        </span>
                      </>
                    ) : (
                      <span className="texto-suave">Sin liquidación</span>
                    )}
                  </td>
                  <td className="col-secundaria">{fila.estado === 'cerrado' && fila.cerrado_en ? formatoFechaHora.format(new Date(fila.cerrado_en)) : '—'}</td>
                  <td className="celda-acciones">
                    <div className="acciones-fila">
                      {fila.estado === 'abierto' && (
                        <button
                          type="button"
                          className="boton-secundario boton-pequeno"
                          onClick={() => pasarARevision(fila)}
                          disabled={procesando === fila.propiedad_id}
                        >
                          {procesando === fila.propiedad_id ? 'Actualizando…' : 'Pasar a revisión'}
                          <span className="sr-only"> {fila.propiedad_nombre}</span>
                        </button>
                      )}
                      {fila.estado !== 'cerrado' && (
                        <button
                          type="button"
                          className="boton-secundario boton-pequeno"
                          onClick={() => abrirCierre(fila)}
                          disabled={!fila.tiene_ingresos}
                          aria-describedby={fila.tiene_ingresos ? undefined : `sin-ingresos-${fila.propiedad_id}`}
                        >
                          Cerrar mes<span className="sr-only"> de {fila.propiedad_nombre}</span>
                        </button>
                      )}
                      {fila.estado === 'cerrado' && puedeReabrir && (
                        <button
                          type="button"
                          className="boton-secundario boton-pequeno"
                          onClick={() => {
                            setError(null)
                            setFilaReabrir(fila)
                          }}
                        >
                          Reabrir mes<span className="sr-only"> de {fila.propiedad_nombre}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AreaTabla>
      )}

      {filaCerrar && (
        <Confirmacion
          titulo={`¿Cerrar ${periodo}?`}
          textoConfirmar="Cerrar mes"
          peligro
          procesando={procesando === filaCerrar.propiedad_id}
          error={error}
          onConfirmar={cerrarMes}
          onCancelar={() => setFilaCerrar(null)}
        >
          <p>
            Se cerrará <strong>{periodo}</strong> de <strong>{filaCerrar.propiedad_nombre}</strong>.
          </p>
          <p>
            Los ingresos, egresos e informes de ese período quedarán en solo lectura y no se podrán registrar ni editar.
            Después, solo el administrador general podrá reabrir el mes.
          </p>
          {liquidacionCerrar && liquidacionCerrar.liquidacion.length > 0 && (
            <>
              <p>
                <strong>Liquidación con el administrador</strong>
              </p>
              <Liquidacion datos={liquidacionCerrar} />
            </>
          )}
        </Confirmacion>
      )}

      {filaReabrir && (
        <Confirmacion
          titulo={`¿Reabrir ${periodo}?`}
          textoConfirmar="Reabrir mes"
          peligro
          procesando={procesando === filaReabrir.propiedad_id}
          error={error}
          onConfirmar={reabrirMes}
          onCancelar={() => {
            setError(null)
            setFilaReabrir(null)
          }}
        >
          <p>
            <strong>{periodo}</strong> de <strong>{filaReabrir.propiedad_nombre}</strong> volverá a «En revisión»: se podrán
            registrar y editar sus ingresos, egresos e informes hasta que se cierre de nuevo.
          </p>
        </Confirmacion>
      )}
    </div>
  )
}
