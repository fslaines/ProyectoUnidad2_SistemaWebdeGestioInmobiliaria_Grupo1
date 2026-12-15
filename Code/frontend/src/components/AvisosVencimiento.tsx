import type { ReactNode } from 'react'
import { diasHasta, fecha, textoDiasRestantes } from '../lib/formato'
import { Icono } from './Icono'

export interface AlertaContrato {
  id: string
  propiedad_id: string
  propiedad_nombre: string
  fecha_vencimiento: string
}

/**
 * Avisos de contratos en plazo de aviso, separados en «Vencidos» (rojo) y «Por vencer» (ámbar).
 * Cada aviso dice la propiedad, la fecha y los días; el color siempre va con texto.
 */
export function AvisosVencimiento({ alertas, accion }: { alertas: AlertaContrato[]; accion: (alerta: AlertaContrato) => ReactNode }) {
  const conDias = alertas.map((a) => ({ ...a, dias: diasHasta(a.fecha_vencimiento) })).sort((a, b) => a.dias - b.dias)
  const grupos = [
    { clave: 'vencidos', titulo: 'Vencidos', items: conDias.filter((a) => a.dias < 0), etiqueta: 'etiqueta--inactivo' },
    { clave: 'por-vencer', titulo: 'Por vencer', items: conDias.filter((a) => a.dias >= 0), etiqueta: 'etiqueta--advertencia' },
  ].filter((g) => g.items.length > 0)

  return (
    <div className="avisos">
      {grupos.map((grupo) => (
        <div key={grupo.clave} className={`avisos__grupo avisos__grupo--${grupo.clave}`}>
          <h3 className="avisos__titulo">
            <Icono nombre="alerta" tamano={16} />
            {grupo.titulo} ({grupo.items.length})
          </h3>
          <ul className="lista-avisos">
            {grupo.items.map((alerta) => (
              <li key={alerta.id} className="lista-avisos__item">
                <div>
                  <strong>{alerta.propiedad_nombre}</strong>
                  <span className="texto-suave">
                    {' '}
                    · {alerta.dias < 0 ? 'venció' : 'vence'} el {fecha(alerta.fecha_vencimiento)}
                  </span>
                </div>
                <span className={`etiqueta ${grupo.etiqueta}`}>{textoDiasRestantes(alerta.dias)}</span>
                {accion(alerta)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
