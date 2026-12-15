import type { ReactNode } from 'react'
import { diasHasta, textoDiasRestantes } from '../lib/formato'
import type { AlertaContrato } from './AvisosVencimiento'
import { MaquetaIso } from './MaquetaIso'

interface DatosTarjeta {
  nombre: string
  predio: string
  ubicacion: string
  estado: string
  activa: boolean
}

interface TarjetaPropiedadProps {
  propiedad: DatosTarjeta
  etiquetaEstado: string
  claseEstado: string
  modalidad: string
  detalle: string
  propietario?: string
  administra?: string
  // Contrato dentro de su plazo de aviso (o vencido), si lo hay.
  alerta?: AlertaContrato
  acciones: ReactNode
}

export function TarjetaPropiedad({ propiedad, etiquetaEstado, claseEstado, modalidad, detalle, propietario, administra, alerta, acciones }: TarjetaPropiedadProps) {
  const dias = alerta ? diasHasta(alerta.fecha_vencimiento) : 0
  return (
    <li className={`tarjeta-propiedad${propiedad.activa ? '' : ' tarjeta-propiedad--inactiva'}`}>
      <div className="tarjeta-propiedad__escena">
        <div className="tarjeta-propiedad__estado">
          <span className={`etiqueta etiqueta--punto ${claseEstado}`}>{etiquetaEstado}</span>
          {!propiedad.activa && <span className="etiqueta etiqueta--inactivo">Inactiva</span>}
        </div>
        <MaquetaIso vacia={propiedad.estado !== 'rentada'} />
      </div>
      <div className="tarjeta-propiedad__info">
        <div>
          <h2 className="tarjeta-propiedad__nombre">{propiedad.nombre}</h2>
          <p className="tarjeta-propiedad__sub">
            Predio {propiedad.predio} · {propiedad.ubicacion}
          </p>
        </div>
        <dl className="filas">
          <div>
            <dt>Modalidad</dt>
            <dd>{modalidad}</dd>
          </div>
          <div>
            <dt>Inmueble</dt>
            <dd>{detalle}</dd>
          </div>
          {propietario && (
            <div>
              <dt>Propietario</dt>
              <dd>{propietario}</dd>
            </div>
          )}
          {administra && (
            <div>
              <dt>Administra</dt>
              <dd>{administra}</dd>
            </div>
          )}
          {alerta && (
            <div>
              <dt>Contrato</dt>
              <dd>
                <span className={`etiqueta ${dias < 0 ? 'etiqueta--inactivo' : 'etiqueta--advertencia'}`}>{textoDiasRestantes(dias)}</span>
              </dd>
            </div>
          )}
        </dl>
        <div className="tarjeta-propiedad__acciones">{acciones}</div>
      </div>
    </li>
  )
}
