import { useId, useRef } from 'react'

export const TAMANO_MAXIMO_PDF = 10 * 1024 * 1024

// Mismas reglas que el backend (middlewares/upload.ts): extensión .pdf, tipo application/pdf, máx. 10 MB.
export function validarPdf(archivo: File): string | null {
  if (!archivo.name.toLowerCase().endsWith('.pdf') || (archivo.type && archivo.type !== 'application/pdf')) {
    return `«${archivo.name}» no es un PDF. Elige un archivo con extensión .pdf.`
  }
  if (archivo.size > TAMANO_MAXIMO_PDF) {
    return `«${archivo.name}» pesa ${(archivo.size / 1024 / 1024).toLocaleString('es-EC', { maximumFractionDigits: 1 })} MB; el máximo es 10 MB.`
  }
  return null
}

interface CampoPdfProps {
  etiqueta: string
  archivo: File | null
  error: string | null
  onCambio: (archivo: File | null, error: string | null) => void
  obligatorio?: boolean
}

// Muestra el nombre del archivo elegido, cómo reemplazarlo y los errores junto al campo.
export function CampoPdf({ etiqueta, archivo, error, onCambio, obligatorio }: CampoPdfProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio ? ' *' : ''}
      </label>
      <div className={`campo-archivo${error ? ' campo-archivo--error' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          onChange={(evento) => {
            const elegido = evento.target.files?.[0] ?? null
            if (!elegido) return
            const problema = validarPdf(elegido)
            onCambio(problema ? null : elegido, problema)
            evento.target.value = ''
          }}
        />
        <span className="campo-archivo__nombre" id={`${id}-nombre`}>
          {archivo ? archivo.name : 'Ningún archivo seleccionado'}
        </span>
        <button
          type="button"
          className="boton-secundario boton-pequeno"
          onClick={() => inputRef.current?.click()}
          aria-label={`${etiqueta}: ${archivo ? `reemplazar ${archivo.name}` : 'elegir archivo PDF'}`}
          aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`}
          aria-invalid={error ? true : undefined}
        >
          {archivo ? 'Reemplazar archivo' : 'Elegir PDF'}
        </button>
      </div>
      <p className="campo-ayuda" id={`${id}-ayuda`}>
        Solo PDF, hasta 10 MB.
        {archivo ? ` Seleccionado: ${(archivo.size / 1024).toLocaleString('es-EC', { maximumFractionDigits: 0 })} KB.` : ''}
      </p>
      {error && (
        <p className="campo-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
