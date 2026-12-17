import { useEffect, useRef } from 'react'
import { useController, useWatch, type FieldValues, type Path, type PathValue, type UseFormReturn } from 'react-hook-form'
import { etiquetaCatalogo, type Catalogos } from '../hooks/useCatalogos'
import type { ConfirmacionPdf } from '../hooks/useConfirmacionPdf'
import { useDatosPdf, type CambioPdf, type InmuebleLeido, type PropiedadElegible } from '../hooks/useDatosPdf'
import { motivoTipoIncompatible, PORCENTAJES_COMISION, reglasTipoContrato, type DatosContratoEntrada } from '../lib/contrato'
import { limpiarDocumento } from '../lib/documento'
import { porcentaje } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'
import { CampoPdf } from './CampoPdf'
import { ErrorCampo, propsCampo } from './ErrorCampo'
import { SelectorAdministrador } from './SelectorAdministrador'

interface CamposContratoProps<T extends FieldValues> {
  form: UseFormReturn<T>
  catalogos: Catalogos | null
  /** Tipo de renta de la propiedad: define qué tipos de contrato se pueden elegir. */
  tipoRenta: string | null | undefined
  /** Dueño del inmueble (para «Administrador a cargo»). */
  propietarioId: string | null
  sesionEsPropietario: boolean
  // Prefijo de los id: evita choques cuando el formulario convive con otro (p. ej. el de la propiedad).
  prefijo?: string
  archivo: File | null
  errorArchivo: string | null
  onArchivo: (archivo: File | null, error: string | null) => void
  confirmacionPdf: ConfirmacionPdf
  deshabilitado?: boolean
  avisoSinPropietario?: string
  /** Contrato ya registrado: el tipo no cambia y el PDF solo se adjunta para reemplazarlo. */
  edicion?: boolean
  /** Ruta del PDF ya guardado (al editar), para leer sus datos sin volver a adjuntarlo. */
  rutaPdfGuardado?: string
  /** Si el formulario incluye `propiedad_id`: propiedades entre las que se reconoce la del PDF. */
  propiedades?: PropiedadElegible[]
  /** Al volver a tomar los datos del PDF: el aviso del intento anterior ya no aplica. */
  onUsarDatosPdf?: () => void
  /** En «Nueva propiedad»: completa también la ficha del inmueble con el PDF. */
  onInmueble?: (inmueble: InmuebleLeido) => CambioPdf[]
}

type CampoContrato = keyof DatosContratoEntrada
const FECHAS: CampoContrato[] = ['fecha_firma', 'fecha_inicio', 'fecha_vencimiento']

/** Campos de un contrato (sin la propiedad), compartidos por «Nuevo contrato» y «Nueva propiedad». */
export function CamposContrato<T extends FieldValues>({
  form,
  catalogos,
  tipoRenta,
  propietarioId,
  sesionEsPropietario,
  prefijo = '',
  archivo,
  errorArchivo,
  onArchivo,
  confirmacionPdf,
  deshabilitado,
  avisoSinPropietario,
  edicion = false,
  rutaPdfGuardado,
  propiedades,
  onUsarDatosPdf,
  onInmueble,
}: CamposContratoProps<T>) {
  const { register, setValue, getValues, setError, clearErrors, trigger, getFieldState, control, formState } = form
  const nombre = (campo: CampoContrato) => campo as Path<T>
  const campo = (c: CampoContrato, opciones?: { onChange?: () => void }) =>
    register(nombre(c), { disabled: deshabilitado, ...(opciones?.onChange && { onChange: opciones.onChange }) })
  const error = (c: CampoContrato) => (formState.errors as Record<string, { message?: string } | undefined>)[c]
  const id = (c: string) => `${prefijo}${c}`

  const tipo = useWatch({ control, name: nombre('tipo') }) as string | undefined
  const reglas = reglasTipoContrato(tipoRenta)
  const opcionesTipo = catalogos?.tipoContrato.filter((opcion) => reglas.permitidos.includes(opcion.codigo as never)) ?? []

  // Al cambiar el tipo de renta: fija Anticresis, o pide otro tipo si el elegido dejó de ser compatible.
  // Los demás campos (fechas, comisión, inquilino, PDF…) se conservan.
  const fijadoPorRenta = useRef(false)
  useEffect(() => {
    if (edicion) return
    const actual = (getValues(nombre('tipo')) ?? '') as string
    if (reglas.fijo) {
      if (actual !== reglas.fijo) {
        setValue(nombre('tipo'), reglas.fijo as PathValue<T, Path<T>>, { shouldValidate: true })
        fijadoPorRenta.current = true
      }
      return
    }
    const motivo = fijadoPorRenta.current && actual === 'anticresis'
      ? 'Con este tipo de renta elige el tipo de contrato.'
      : motivoTipoIncompatible(actual, tipoRenta)
    fijadoPorRenta.current = false
    if (motivo) {
      setValue(nombre('tipo'), '' as PathValue<T, Path<T>>)
      setError(nombre('tipo'), { type: 'manual', message: motivo })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipoRenta])

  // Si cambia una fecha, se revalidan juntas las tres (firma ≤ inicio < vencimiento) de inmediato,
  // sin marcar como error las que el usuario todavía no ha tocado.
  function revalidarFechas() {
    const nombres = FECHAS.filter(
      (f) => !!getValues(nombre(f)) || getFieldState(nombre(f), formState).isTouched || formState.isSubmitted,
    ).map(nombre)
    if (nombres.length) void trigger(nombres)
  }

  function alCambiarTipo() {
    // La administración no lleva garantía: se limpia para que un valor oculto no bloquee el guardado.
    if (getValues(nombre('tipo')) === 'administracion') {
      setValue(nombre('garantia'), 0 as PathValue<T, Path<T>>)
      clearErrors(nombre('garantia'))
    }
    void trigger(nombre('tipo'))
  }

  const { field: campoAdministrador } = useController({ name: nombre('administrador_propiedad_id'), control, disabled: deshabilitado })

  const { lectura, leer, descartar } = useDatosPdf({ form, catalogos, tipoRenta, propietarioId, edicion, propiedades, onInmueble })
  const origenPdf = archivo ?? rutaPdfGuardado

  const esAdministracion = tipo === 'administracion'
  const campoCedula = campo('inquilino_cedula')

  return (
    <>
      <div className="rejilla-formulario">
        <div className="campo">
          <label htmlFor={id('tipo')}>Tipo de contrato *</label>
          {edicion ? (
            <>
              <input id={id('tipo')} className="campo-solo-lectura" readOnly value={etiquetaCatalogo(catalogos?.tipoContrato, tipo)} aria-describedby={id('tipo-ayuda')} />
              <p className="campo-ayuda" id={id('tipo-ayuda')}>
                El tipo no se puede cambiar: para eso termina este contrato y registra otro.
              </p>
            </>
          ) : reglas.fijo ? (
            <>
              <input type="hidden" {...campo('tipo')} />
              <input id={id('tipo')} className="campo-solo-lectura" readOnly value={etiquetaCatalogo(catalogos?.tipoContrato, reglas.fijo)} aria-describedby={id('tipo-ayuda')} />
              <p className="campo-ayuda" id={id('tipo-ayuda')}>
                Lo define el tipo de renta «Anticresis».
              </p>
            </>
          ) : (
            <>
              <select {...propsCampo(id('tipo'), error('tipo'))} {...campo('tipo', { onChange: alCambiarTipo })}>
                <option value="">Selecciona…</option>
                {opcionesTipo.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              {tipoRenta === 'tradicional' && !error('tipo') && (
                <p className="campo-ayuda">La renta tradicional no admite contratos de administración.</p>
              )}
              <ErrorCampo id={id('tipo')} error={error('tipo')} />
            </>
          )}
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_firma')}>Fecha de firma *</label>
          <input type="date" {...propsCampo(id('fecha_firma'), error('fecha_firma'))} {...campo('fecha_firma', { onChange: revalidarFechas })} />
          <ErrorCampo id={id('fecha_firma')} error={error('fecha_firma')} />
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_inicio')}>Fecha de inicio *</label>
          <input type="date" {...propsCampo(id('fecha_inicio'), error('fecha_inicio'))} {...campo('fecha_inicio', { onChange: revalidarFechas })} />
          <ErrorCampo id={id('fecha_inicio')} error={error('fecha_inicio')} />
        </div>
        <div className="campo">
          <label htmlFor={id('fecha_vencimiento')}>Fecha de vencimiento *</label>
          <input
            type="date"
            {...propsCampo(id('fecha_vencimiento'), error('fecha_vencimiento'))}
            {...campo('fecha_vencimiento', { onChange: revalidarFechas })}
          />
          <ErrorCampo id={id('fecha_vencimiento')} error={error('fecha_vencimiento')} />
        </div>
        {!esAdministracion && (
          <div className="campo">
            <label htmlFor={id('garantia')}>Garantía (USD)</label>
            <input type="number" step="0.01" {...sinNegativos} inputMode="decimal" {...propsCampo(id('garantia'), error('garantia'))} {...campo('garantia')} />
            <ErrorCampo id={id('garantia')} error={error('garantia')} />
          </div>
        )}
        <div className="campo">
          <label htmlFor={id('dias_aviso')}>Días de aviso antes del vencimiento</label>
          <input
            type="number"
            {...sinNegativos}
            inputMode="numeric"
            {...propsCampo(id('dias_aviso'), error('dias_aviso'))}
            aria-describedby={`${id('dias_aviso')}-ayuda${error('dias_aviso') ? ` ${id('dias_aviso')}-error` : ''}`}
            {...campo('dias_aviso')}
          />
          <p className="campo-ayuda" id={`${id('dias_aviso')}-ayuda`}>
            Sin este dato, el contrato no aparecerá en los avisos de vencimiento.
          </p>
          <ErrorCampo id={id('dias_aviso')} error={error('dias_aviso')} />
        </div>

        {esAdministracion ? (
          <div className="campo">
            <label htmlFor={id('porcentaje_comision')}>Porcentaje de comisión *</label>
            <select {...propsCampo(id('porcentaje_comision'), error('porcentaje_comision'))} {...campo('porcentaje_comision')}>
              <option value="">Selecciona…</option>
              {PORCENTAJES_COMISION.map((valor) => (
                <option key={valor} value={valor}>
                  {porcentaje(Number(valor))}
                  {valor === '0' ? ' (sin comisión)' : ''}
                </option>
              ))}
            </select>
            <ErrorCampo id={id('porcentaje_comision')} error={error('porcentaje_comision')} />
          </div>
        ) : (
          <>
            <div className="campo">
              <label htmlFor={id('inquilino_nombre')}>Nombre del inquilino</label>
              <input autoComplete="off" {...propsCampo(id('inquilino_nombre'), error('inquilino_nombre'))} {...campo('inquilino_nombre')} />
              <ErrorCampo id={id('inquilino_nombre')} error={error('inquilino_nombre')} />
            </div>
            <div className="campo">
              <label htmlFor={id('inquilino_cedula')}>Cédula o RUC del inquilino</label>
              <input
                inputMode="numeric"
                autoComplete="off"
                placeholder="10 dígitos, o 13 si es RUC"
                {...propsCampo(id('inquilino_cedula'), error('inquilino_cedula'))}
                {...campoCedula}
                onChange={(evento) => {
                  evento.target.value = limpiarDocumento(evento.target.value)
                  return campoCedula.onChange(evento)
                }}
              />
              <ErrorCampo id={id('inquilino_cedula')} error={error('inquilino_cedula')} />
            </div>
          </>
        )}
      </div>

      {esAdministracion && (
        <SelectorAdministrador
          id={id('administrador_propiedad_id')}
          propietarioId={propietarioId}
          sesionEsPropietario={sesionEsPropietario}
          valor={(campoAdministrador.value as string | undefined) ?? ''}
          onCambio={(valor) => {
            campoAdministrador.onChange(valor)
            if (valor || getFieldState(nombre('administrador_propiedad_id'), formState).isTouched) {
              void trigger(nombre('administrador_propiedad_id'))
            }
          }}
          onBlur={campoAdministrador.onBlur}
          inputRef={campoAdministrador.ref}
          error={error('administrador_propiedad_id')?.message}
          deshabilitado={deshabilitado}
          avisoSinPropietario={avisoSinPropietario}
        />
      )}

      <CampoPdf etiqueta={edicion ? 'Reemplazar el PDF guardado (opcional)' : 'Contrato firmado (PDF)'} obligatorio={!edicion} archivo={archivo} error={errorArchivo}
        onCambio={(nuevo, problema) => {
          onArchivo(nuevo, problema)
          if (nuevo) void leer(nuevo)
          else descartar()
        }}
      />

      <div aria-live="polite">
        {lectura?.estado === 'leyendo' && <p className="campo-ayuda">Leyendo los datos del PDF…</p>}
        {lectura?.estado === 'leido' && lectura.cambios.length > 0 && (
          <div className="alerta alerta--info">
            <strong>Actualizamos estos datos según el PDF. Revísalos antes de guardar:</strong>
            <ul className="cambios-pdf">
              {lectura.cambios.map(({ etiqueta, antes, ahora }) => (
                <li key={etiqueta}>
                  {etiqueta}: {antes !== null && <>{antes} → </>}
                  <strong>{ahora}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}
        {lectura?.estado === 'leido' && lectura.cambios.length === 0 && (
          <p className="alerta alerta--info">
            {lectura.hayDatos ? 'Los datos que reconocimos en el PDF coinciden con el formulario.' : 'No reconocimos datos del contrato en el PDF: llena los campos a mano.'}
          </p>
        )}
        {lectura?.estado === 'leido' && lectura.nota && <p className="alerta alerta--conexion">{lectura.nota}</p>}
        {lectura?.estado === 'ilegible' && (
          <p className="alerta alerta--conexion">Este PDF no tiene texto que se pueda leer (puede ser un escaneo): llena los campos a mano.</p>
        )}
        {lectura?.estado === 'error' && <p className="alerta alerta--conexion">{lectura.mensaje} Puedes llenar los campos a mano.</p>}
      </div>

      {confirmacionPdf.pedida && origenPdf && lectura?.estado !== 'ilegible' && (
        <button
          type="button"
          className="boton-secundario boton-pequeno usar-datos-pdf"
          disabled={deshabilitado || lectura?.estado === 'leyendo'}
          onClick={() => {
            onUsarDatosPdf?.()
            void leer(origenPdf)
          }}
        >
          Usar los datos del PDF
        </button>
      )}

      {confirmacionPdf.pedida && (
        <div className="campo campo--casilla">
          <label htmlFor={id('confirmar_pdf')}>
            <input
              id={id('confirmar_pdf')}
              type="checkbox"
              className="casilla"
              checked={confirmacionPdf.marcada}
              disabled={deshabilitado}
              onChange={(e) => confirmacionPdf.marcar(e.target.checked)}
            />
            Revisé el PDF y confirmo que los datos ingresados son los del contrato
          </label>
        </div>
      )}
    </>
  )
}
