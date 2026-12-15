import { useId, useState } from 'react'
import { fecha, moneda, porcentaje } from '../lib/formato'

// Liquidación con el administrador (misma vista del servidor en Informes y en Cierre de mes).
export interface FilaLiquidacion {
  contrato_id: string | null
  informe_id: string | null
  origen_comision: 'informe' | 'cobros'
  porcentaje: string
  base_comision: string
  comision: string
  recibido_administrador: string
  depositos: number
  saldo: string
  administrador_nombre: string | null
  contrato_inicio: string | null
  contrato_vencimiento: string | null
}

export interface DepositoDirecto {
  id: string
  fecha: string
  categoria: string
  valor: string
  monto_recibido_administrador: string
  descripcion: string | null
  contrato_id: string | null
}

export interface DatosLiquidacion {
  liquidacion: FilaLiquidacion[]
  depositos: DepositoDirecto[]
}

/** Etiqueta del saldo: positivo → se le debe al administrador; negativo → el administrador debe entregar al propietario. */
export function textoSaldo(saldo: number | string) {
  const valor = Number(saldo)
  if (valor > 0) return { etiqueta: 'Pendiente de pagar al administrador', importe: moneda(valor) }
  if (valor < 0) return { etiqueta: 'Saldo a entregar al propietario', importe: moneda(-valor) }
  return { etiqueta: 'Liquidado', importe: moneda(0) }
}

function DetalleDepositos({ depositos }: { depositos: DepositoDirecto[] }) {
  const [abierto, setAbierto] = useState(false)
  const id = useId()
  if (!depositos.length) return null
  return (
    <div className="liquidacion__depositos">
      <button type="button" className="boton-enlace" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)}>
        {abierto ? 'Ocultar' : 'Ver'} {depositos.length === 1 ? 'el cobro' : `los ${depositos.length} cobros`} que componen lo recibido
      </button>
      {abierto && (
        <table className="tabla tabla--compacta" id={id}>
          <caption className="sr-only">Cobros con depósito directo al administrador</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Detalle</th>
              <th scope="col" className="cifra">
                Cobro
              </th>
              <th scope="col" className="cifra">
                Recibió el administrador
              </th>
            </tr>
          </thead>
          <tbody>
            {depositos.map((d) => (
              <tr key={d.id}>
                <td>{fecha(d.fecha)}</td>
                <td>{d.descripcion || (d.categoria === 'canon' ? 'Valor bruto de ganancias' : 'Reserva')}</td>
                <td className="cifra">{moneda(d.valor)}</td>
                <td className="cifra">{moneda(d.monto_recibido_administrador)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function Liquidacion({ datos, sinDatos }: { datos: DatosLiquidacion; sinDatos?: string }) {
  const { liquidacion, depositos } = datos
  if (!liquidacion.length) {
    return <p className="texto-suave">{sinDatos ?? 'Sin cobros de alquiler ni informe con contrato de administración en este mes.'}</p>
  }
  return (
    <div className="liquidacion">
      {liquidacion.map((fila) => {
        const saldo = textoSaldo(fila.saldo)
        const propios = depositos.filter((d) => d.contrato_id === fila.contrato_id)
        return (
          <div key={fila.contrato_id ?? 'sin-contrato'} className="liquidacion__bloque">
            {(liquidacion.length > 1 || fila.administrador_nombre) && (
              <p className="liquidacion__contrato">
                {fila.administrador_nombre ? `Administra ${fila.administrador_nombre}` : 'Contrato de administración'}
                {fila.contrato_inicio && fila.contrato_vencimiento && (
                  <span className="texto-suave">
                    {' '}
                    · {fecha(fila.contrato_inicio)} – {fecha(fila.contrato_vencimiento)}
                  </span>
                )}
              </p>
            )}
            <dl className="filas-importe">
              <div>
                <dt>
                  Comisión del mes
                  <span className="filas-importe__nota">
                    {porcentaje(fila.porcentaje)} de {moneda(fila.base_comision)}
                    {fila.origen_comision === 'informe' ? ' (informe mensual)' : ' (cobros de alquiler)'}
                  </span>
                </dt>
                <dd className="cifra">{moneda(fila.comision)}</dd>
              </div>
              <div>
                <dt>Total ya recibido por el administrador</dt>
                <dd className="cifra">− {moneda(fila.recibido_administrador)}</dd>
              </div>
              <div className="filas-importe__total">
                <dt>{saldo.etiqueta}</dt>
                <dd className="cifra">{saldo.importe}</dd>
              </div>
            </dl>
            <DetalleDepositos depositos={propios} />
          </div>
        )
      })}
    </div>
  )
}
