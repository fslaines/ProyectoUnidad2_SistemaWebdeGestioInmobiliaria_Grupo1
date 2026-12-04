import type { FieldErrors, FieldValues, Path, UseFormRegister } from 'react-hook-form'
import type { Catalogos } from '../hooks/useCatalogos'
import type { DatosContratoEntrada } from '../lib/contrato'
import { porcentaje } from '../lib/formato'
import { CampoPdf } from './CampoPdf'
import { ErrorCampo, propsCampo } from './ErrorCampo'

interface CamposContratoProps<T extends FieldValues> {
  register: UseFormRegister<T>
  errors: FieldErrors<T>
  tipo: string | undefined
  catalogos: Catalogos | null
  // Prefijo de los id: evita choques cuando el formulario convive con otro (p. ej. el de la propiedad).
  prefijo?: string
  archivo: File | null
  errorArchivo: string | null
  onArchivo: (archivo: File | null, error: string | null) => void
  deshabilitado?: boolean
}

/** Campos de un contrato (sin la propiedad), compartidos por «Nuevo contrato» y «Nueva propiedad». */
export function CamposContrato<T extends FieldValues>({
  register,
  errors,
  tipo,
  catalogos,
  prefijo = '',
  archivo,
  errorArchivo,
  onArchivo,
  deshabilitado,
}: CamposContratoProps<T>) {
  const campo = (nombre: keyof DatosContratoEntrada) => register(nombre as Path<T>, { disabled: deshabilitado })
  const error = (nombre: keyof DatosContratoEntrada) => (errors as Record<string, { message?: string } | undefined>)[nombre]
  const id = (nombre: string) => `${prefijo}${nombre}`

  return (
    <>
      <div className="rejilla-formulario">
        <div className="campo">
          <label htmlFor={id('tipo')}>Tipo de contrato *</label>
          <select id={id('tipo')} {...campo('tipo')}>
            {catalogos?.tipoContrato.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_firma')}>Fecha de firma *</label>
          <input type="date" {...propsCampo(id('fecha_firma'), error('fecha_firma'))} {...campo('fecha_firma')} />
          <ErrorCampo id={id('fecha_firma')} error={error('fecha_firma')} />
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_inicio')}>Fecha de inicio *</label>
          <input type="date" {...propsCampo(id('fecha_inicio'), error('fecha_inicio'))} {...campo('fecha_inicio')} />
          <ErrorCampo id={id('fecha_inicio')} error={error('fecha_inicio')} />
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_vencimiento')}>Fecha de vencimiento *</label>
          <input type="date" {...propsCampo(id('fecha_vencimiento'), error('fecha_vencimiento'))} {...campo('fecha_vencimiento')} />
          <ErrorCampo id={id('fecha_vencimiento')} error={error('fecha_vencimiento')} />
        </div>
        <div className="campo">
          <label htmlFor={id('garantia')}>Garantía (USD)</label>
          <input type="number" step="0.01" min="0" inputMode="decimal" {...propsCampo(id('garantia'), error('garantia'))} {...campo('garantia')} />
          <ErrorCampo id={id('garantia')} error={error('garantia')} />
        </div>
        <div className="campo">
          <label htmlFor={id('dias_aviso')}>Días de aviso antes del vencimiento</label>
          <input id={id('dias_aviso')} type="number" min="0" inputMode="numeric" aria-describedby={id('dias_aviso-ayuda')} {...campo('dias_aviso')} />
          <p className="campo-ayuda" id={id('dias_aviso-ayuda')}>
            Sin este dato, el contrato no aparecerá en los avisos de vencimiento.
          </p>
        </div>

        {tipo === 'administracion' ? (
          <div className="campo">
            <label htmlFor={id('porcentaje_comision')}>Porcentaje de comisión *</label>
            <select {...propsCampo(id('porcentaje_comision'), error('porcentaje_comision'))} {...campo('porcentaje_comision')}>
              <option value="">Selecciona…</option>
              <option value="20">{porcentaje(20)}</option>
              <option value="25">{porcentaje(25)}</option>
              <option value="30">{porcentaje(30)}</option>
            </select>
            <ErrorCampo id={id('porcentaje_comision')} error={error('porcentaje_comision')} />
          </div>
        ) : (
          <>
            <div className="campo">
              <label htmlFor={id('inquilino_nombre')}>Nombre del inquilino</label>
              <input id={id('inquilino_nombre')} autoComplete="off" {...campo('inquilino_nombre')} />
            </div>
            <div className="campo">
              <label htmlFor={id('inquilino_cedula')}>Cédula del inquilino</label>
              <input id={id('inquilino_cedula')} inputMode="numeric" autoComplete="off" {...campo('inquilino_cedula')} />
            </div>
          </>
        )}
      </div>

      <CampoPdf etiqueta="Contrato firmado (PDF)" obligatorio archivo={archivo} error={errorArchivo} onCambio={onArchivo} />
    </>
  )
}
