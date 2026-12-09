import { api } from '../api/cliente'
import { useConsulta } from '../hooks/useConsulta'
import { fecha, moneda, mes as nombreMes, porcentaje } from '../lib/formato'
import { Dialogo } from './Dialogo'
import { EsqueletoTabla, EstadoError } from './Estados'
import { Liquidacion, type DatosLiquidacion } from './Liquidacion'

interface ReservaDetalle {
  id: string
  codigo: string
  fecha_inicio: string
  fecha_fin: string
  noches: number
  ingreso_bruto: string
  tarifa_servicio: string
  cobro_recibido: string
  tarifa_limpieza: string
  reserva_neto: string
  comision_propietario: string
  comision_administracion: string
}

interface RespuestaDetalle extends DatosLiquidacion {
  informe: { id: string; periodo: string; ingreso_bruto: string; porcentaje_aplicado: string; comision: string; propiedad_nombre: string }
  reservas: ReservaDetalle[]
  resumen_ganancias: {
    ingresos_brutos: string
    ajustes: string
    tarifas_servicio: string
    retencion_impuestos: string
    total: string
  } | null
  totales: {
    noches: number
    ingreso_bruto: string
    tarifa_servicio: string
    cobro_recibido: string
    tarifa_limpieza: string
    reserva_neto: string
    comision_administracion: string
    comision_propietario: number
  } | null
  estadisticas: {
    reservas: number
    dias_disponibles: number
    noches_vendidas: number
    ocupacion: number
    tarifa_promedio_noche: number
    promedio_noches_estadia: number
  } | null
}

const formatoOcupacion = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 0 })
const formatoDecimal = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })
const negativo = (valor: string | number) => (Number(valor) ? `−${moneda(valor)}` : moneda(0))

export function DetalleInforme({ informeId, onCerrar, onDescargarPdf }: { informeId: string; onCerrar: () => void; onDescargarPdf: () => void }) {
  const consulta = useConsulta(() => api.get<RespuestaDetalle>(`/informes/${informeId}`).then((r) => r.data), [informeId])
  const datos = consulta.datos
  const pct = datos ? Number(datos.informe.porcentaje_aplicado) : 0

  return (
    <Dialogo
      titulo={datos ? `Informe de ${nombreMes(datos.informe.periodo)}` : 'Informe mensual'}
      descripcion={datos?.informe.propiedad_nombre}
      onCerrar={onCerrar}
      ancho="amplio"
      className="modal--informe"
    >
      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={4} />
      ) : consulta.error || !datos ? (
        <EstadoError mensaje={consulta.error ?? 'No se pudo cargar el informe.'} onReintentar={consulta.recargar} />
      ) : (
        <div className="detalle-informe">
          {datos.resumen_ganancias && (
            <section aria-labelledby="det-ganancias">
              <h3 id="det-ganancias" className="seccion__titulo">
                Informe de ganancias
              </h3>
              <dl className="filas-importe">
                <div>
                  <dt>Ingresos brutos</dt>
                  <dd className="cifra">{moneda(datos.resumen_ganancias.ingresos_brutos)}</dd>
                </div>
                <div>
                  <dt>Ajustes</dt>
                  <dd className="cifra">{moneda(datos.resumen_ganancias.ajustes)}</dd>
                </div>
                <div>
                  <dt>Tarifas por servicio</dt>
                  <dd className="cifra">{negativo(datos.resumen_ganancias.tarifas_servicio)}</dd>
                </div>
                <div>
                  <dt>Retención de impuestos</dt>
                  <dd className="cifra">{negativo(datos.resumen_ganancias.retencion_impuestos)}</dd>
                </div>
                <div className="filas-importe__total">
                  <dt>Total</dt>
                  <dd className="cifra">{moneda(datos.resumen_ganancias.total)}</dd>
                </div>
              </dl>
              {datos.estadisticas && (
                <p className="estadisticas-informe">
                  <span>
                    Noches reservadas <strong>{datos.estadisticas.noches_vendidas}</strong>
                  </span>
                  <span>
                    Promedio de noches por estadía <strong>{formatoDecimal.format(datos.estadisticas.promedio_noches_estadia)}</strong>
                  </span>
                </p>
              )}
            </section>
          )}

          {datos.reservas.length > 0 && datos.totales && (
            <section aria-labelledby="det-reservas">
              <h3 id="det-reservas" className="seccion__titulo">
                Detalle por reserva
              </h3>
              <div className="tabla-desplazable" tabIndex={0} aria-label="Detalle por reserva (desplazable)">
                <table className="tabla tabla--compacta tabla--detalle-informe">
                  <thead>
                    <tr>
                      <th scope="col">Código</th>
                      <th scope="col">Entrada</th>
                      <th scope="col">Salida</th>
                      <th scope="col" className="cifra">
                        Noches
                      </th>
                      <th scope="col" className="cifra">
                        Ingresos brutos
                      </th>
                      <th scope="col" className="cifra">
                        Tarifa por servicio
                      </th>
                      <th scope="col" className="cifra">
                        Cobro recibido
                      </th>
                      <th scope="col" className="cifra">
                        Limpieza
                      </th>
                      <th scope="col" className="cifra">
                        Reserva neto
                      </th>
                      <th scope="col" className="cifra">
                        Propietario ({porcentaje(100 - pct)})
                      </th>
                      <th scope="col" className="cifra">
                        Administración ({porcentaje(pct)})
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.reservas.map((r) => (
                      <tr key={r.id} className={r.noches === 0 ? 'fila-reserva-anulada' : undefined}>
                        <th scope="row">
                          {r.codigo}
                          {r.noches === 0 && <span className="sr-only"> (sin noches: cancelación con cobro)</span>}
                        </th>
                        <td>{fecha(r.fecha_inicio)}</td>
                        <td>{fecha(r.fecha_fin)}</td>
                        <td className="cifra">{r.noches}</td>
                        <td className="cifra">{moneda(r.ingreso_bruto)}</td>
                        <td className="cifra">{moneda(r.tarifa_servicio)}</td>
                        <td className="cifra">{moneda(r.cobro_recibido)}</td>
                        <td className="cifra">{moneda(r.tarifa_limpieza)}</td>
                        <td className="cifra">{moneda(r.reserva_neto)}</td>
                        <td className="cifra">{moneda(r.comision_propietario)}</td>
                        <td className="cifra">{moneda(r.comision_administracion)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={3}>
                        Total
                      </th>
                      <td className="cifra">{datos.totales.noches}</td>
                      <td className="cifra">{moneda(datos.totales.ingreso_bruto)}</td>
                      <td className="cifra">{moneda(datos.totales.tarifa_servicio)}</td>
                      <td className="cifra">{moneda(datos.totales.cobro_recibido)}</td>
                      <td className="cifra">{moneda(datos.totales.tarifa_limpieza)}</td>
                      <td className="cifra">{moneda(datos.totales.reserva_neto)}</td>
                      <td className="cifra">{moneda(datos.totales.comision_propietario)}</td>
                      <td className="cifra">{moneda(datos.totales.comision_administracion)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="campo-ayuda">
                La comisión total se calcula sobre la suma de «Reserva neto»; por redondeo puede diferir en centavos de la suma por fila.
              </p>
              {datos.estadisticas && (
                <dl className="filas-importe">
                  <div>
                    <dt>Total de reservas</dt>
                    <dd className="cifra">{datos.estadisticas.reservas}</dd>
                  </div>
                  <div>
                    <dt>Días abiertos</dt>
                    <dd className="cifra">{datos.estadisticas.dias_disponibles}</dd>
                  </div>
                  <div>
                    <dt>Noches vendidas</dt>
                    <dd className="cifra">{datos.estadisticas.noches_vendidas}</dd>
                  </div>
                  <div>
                    <dt>Ocupación</dt>
                    <dd className="cifra">{formatoOcupacion.format(datos.estadisticas.ocupacion)}</dd>
                  </div>
                  <div>
                    <dt>Tarifa promedio por noche</dt>
                    <dd className="cifra">{moneda(datos.estadisticas.tarifa_promedio_noche)}</dd>
                  </div>
                </dl>
              )}
            </section>
          )}

          {!datos.reservas.length && (
            <dl className="filas-importe">
              <div>
                <dt>Ingreso bruto</dt>
                <dd className="cifra">{moneda(datos.informe.ingreso_bruto)}</dd>
              </div>
              <div>
                <dt>Comisión ({porcentaje(pct)})</dt>
                <dd className="cifra">{moneda(datos.informe.comision)}</dd>
              </div>
            </dl>
          )}

          <section aria-labelledby="det-liquidacion">
            <h3 id="det-liquidacion" className="seccion__titulo">
              Liquidación con el administrador
            </h3>
            <Liquidacion datos={datos} />
          </section>
        </div>
      )}

      <div className="modal__acciones">
        <button type="button" className="boton-secundario" onClick={onDescargarPdf}>
          Descargar PDF
        </button>
        <button type="button" onClick={onCerrar}>
          Cerrar
        </button>
      </div>
    </Dialogo>
  )
}
