import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useTrampaFoco } from '../hooks/useTrampaFoco'

export function useFondoInerte() {
  useEffect(() => {
    const raiz = document.getElementById('root')
    raiz?.setAttribute('inert', '')
    return () => raiz?.removeAttribute('inert')
  }, [])
}

interface DialogoProps {
  titulo: ReactNode
  descripcion?: ReactNode
  onCerrar: () => void
  children: ReactNode
  ancho?: 'normal' | 'amplio'
  // Evita cerrar con clic fuera o Escape mientras se guarda.
  bloqueado?: boolean
  focoInicialRef?: RefObject<HTMLElement | null>
  className?: string
}

/**
 * Modal accesible: se monta fuera de #root, deja el fondo inerte, atrapa el foco,
 * cierra con Escape y devuelve el foco al control que lo abrió.
 */
export function Dialogo({ titulo, descripcion, onCerrar, children, ancho = 'normal', bloqueado, focoInicialRef, className }: DialogoProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const idTitulo = useId()
  const idDescripcion = useId()

  // Va antes de la trampa: al desmontar, el fondo deja de ser inerte antes de devolverle el foco.
  useFondoInerte()
  useTrampaFoco(panelRef, { activo: true, onEscape: bloqueado ? undefined : onCerrar, focoInicialRef })

  return createPortal(
    <div className="modal-fondo" onMouseDown={(evento) => evento.target === evento.currentTarget && !bloqueado && onCerrar()}>
      <div
        ref={panelRef}
        className={`modal${ancho === 'amplio' ? ' modal--amplio' : ''}${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={descripcion ? idDescripcion : undefined}
        tabIndex={-1}
      >
        <div className="modal__encabezado">
          <h2 id={idTitulo}>{titulo}</h2>
          <button type="button" className="boton-icono" onClick={onCerrar} disabled={bloqueado} aria-label="Cerrar">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {descripcion && (
          <p className="modal__descripcion" id={idDescripcion}>
            {descripcion}
          </p>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

interface ConfirmacionProps {
  titulo: string
  children: ReactNode
  textoConfirmar: string
  peligro?: boolean
  procesando?: boolean
  error?: string | null
  onConfirmar: () => void
  onCancelar: () => void
}

// Para acciones delicadas: dice qué registro se afecta y qué consecuencia tiene.
export function Confirmacion({ titulo, children, textoConfirmar, peligro, procesando, error, onConfirmar, onCancelar }: ConfirmacionProps) {
  const cancelarRef = useRef<HTMLButtonElement>(null)
  return (
    <Dialogo titulo={titulo} onCerrar={onCancelar} bloqueado={procesando} focoInicialRef={cancelarRef}>
      <div className="modal__cuerpo-texto">{children}</div>
      {error && (
        <p className="alerta alerta--error" role="alert">
          {error}
        </p>
      )}
      <div className="modal__acciones">
        <button type="button" className="boton-secundario" onClick={onCancelar} ref={cancelarRef} disabled={procesando}>
          Cancelar
        </button>
        <button type="button" className={peligro ? 'boton-peligro' : undefined} onClick={onConfirmar} disabled={procesando} aria-busy={procesando}>
          {procesando ? 'Procesando…' : textoConfirmar}
        </button>
      </div>
    </Dialogo>
  )
}
