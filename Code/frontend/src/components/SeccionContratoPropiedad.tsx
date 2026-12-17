import { etiquetaCatalogo, type Catalogos } from '../hooks/useCatalogos'
import type { useContratoDePropiedad } from '../hooks/useContratoDePropiedad'
import type { CambioPdf, InmuebleLeido } from '../hooks/useDatosPdf'
import { fecha } from '../lib/formato'
import { CamposContrato } from './CamposContrato'

interface SeccionContratoPropiedadProps {
  contrato: ReturnType<typeof useContratoDePropiedad>
  catalogos: Catalogos | null
  propiedadId: string
  tipoRenta: string | null
  propietarioId: string | null
  sesionEsPropietario: boolean
  /** La propiedad está activa y no está libre. */
  admiteContratoNuevo: boolean
  deshabilitado: boolean
  onInmueble: (inmueble: InmuebleLeido) => CambioPdf[]
  onUsarDatosPdf: () => void
}

/** «Editar propiedad»: opción que despliega su contrato para editarlo (o registrarlo si no tiene). */
export function SeccionContratoPropiedad({
  contrato,
  catalogos,
  propiedadId,
  tipoRenta,
  propietarioId,
  sesionEsPropietario,
  admiteContratoNuevo,
  deshabilitado,
  onInmueble,
  onUsarDatosPdf,
}: SeccionContratoPropiedadProps) {
  const { contratos, errorCarga, activo, elegido } = contrato

  if (errorCarga) {
    return (
      <p className="campo-error">
        {errorCarga}{' '}
        <button type="button" className="boton-enlace" onClick={() => void contrato.cargar(propiedadId)}>
          Reintentar
        </button>
      </p>
    )
  }
  if (!contratos) return <p className="campo-ayuda">Consultando el contrato de esta propiedad…</p>
  if (!contratos.length && !admiteContratoNuevo) {
    return <p className="campo-ayuda">Sin contrato activo. Una propiedad libre o inactiva no admite contratos nuevos.</p>
  }

  return (
    <>
      <label className={`opcion-contrato${activo ? ' opcion-contrato--activa' : ''}`} htmlFor="editar-contrato">
        <input
          id="editar-contrato"
          type="checkbox"
          className="casilla"
          checked={activo}
          disabled={deshabilitado}
          aria-controls="editar-seccion-contrato"
          onChange={(e) => contrato.setActivo(e.target.checked)}
        />
        <span className="opcion-contrato__texto">
          <strong>{contratos.length ? 'Editar también su contrato' : 'Agregar contrato'}</strong>
          <span>
            {contratos.length
              ? 'Corrige aquí los datos del contrato o reemplaza su PDF, sin pasar por Contratos.'
              : 'Esta propiedad no tiene un contrato activo: regístralo aquí, sin pasar por Contratos.'}
          </span>
        </span>
      </label>

      {activo && (
        <fieldset className="seccion-contrato" id="editar-seccion-contrato">
          <legend>{elegido ? 'Contrato' : 'Nuevo contrato'}</legend>
          {contratos.length > 1 && (
            <div className="campo">
              <label htmlFor="editar-contrato-elegido">Contrato que vas a editar</label>
              <select
                id="editar-contrato-elegido"
                value={elegido?.id}
                disabled={deshabilitado}
                onChange={(e) => contrato.elegir(contratos.find((c) => c.id === e.target.value) ?? null)}
              >
                {contratos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {etiquetaCatalogo(catalogos?.tipoContrato, c.tipo)} · {fecha(c.fecha_inicio)} – {fecha(c.fecha_vencimiento)}
                    {c.estado === 'vencido' ? ' (vencido)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
          <CamposContrato
            key={elegido?.id ?? 'nuevo'}
            edicion={!!elegido}
            rutaPdfGuardado={elegido ? `/contratos/${elegido.id}/pdf` : undefined}
            form={contrato.form}
            catalogos={catalogos}
            tipoRenta={tipoRenta}
            propietarioId={propietarioId}
            sesionEsPropietario={sesionEsPropietario}
            prefijo="editar-ctr-"
            archivo={contrato.archivo}
            errorArchivo={contrato.errorArchivo}
            onArchivo={contrato.onArchivo}
            confirmacionPdf={contrato.confirmacionPdf}
            onUsarDatosPdf={onUsarDatosPdf}
            onInmueble={onInmueble}
          />
        </fieldset>
      )}
    </>
  )
}
