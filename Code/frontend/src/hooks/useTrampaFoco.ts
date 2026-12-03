import { useEffect, useRef, type RefObject } from 'react'

const SELECTOR_ENFOCABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function enfocables(contenedor: HTMLElement) {
  return Array.from(contenedor.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES)).filter(
    (elemento) => !elemento.hasAttribute('inert') && elemento.getClientRects().length > 0,
  )
}

/**
 * Diálogo modal accesible: mueve el foco al abrir, lo mantiene dentro con Tab y Shift+Tab,
 * cierra con Escape y devuelve el foco al control que lo abrió.
 */
export function useTrampaFoco(
  contenedorRef: RefObject<HTMLElement | null>,
  { activo, onEscape, focoInicialRef }: { activo: boolean; onEscape?: () => void; focoInicialRef?: RefObject<HTMLElement | null> },
) {
  const onEscapeRef = useRef(onEscape)
  onEscapeRef.current = onEscape
  // Se captura en el primer render, antes de que el fondo se vuelva inerte y pierda el foco.
  const anteriorRef = useRef(document.activeElement as HTMLElement | null)

  useEffect(() => {
    if (!activo) return
    const contenedor = contenedorRef.current
    if (!contenedor) return

    const anterior = anteriorRef.current
    const inicial = focoInicialRef?.current ?? enfocables(contenedor)[0] ?? contenedor
    inicial.focus()

    function alTeclado(evento: KeyboardEvent) {
      if (!contenedor) return
      if (evento.key === 'Escape' && onEscapeRef.current) {
        evento.stopPropagation()
        onEscapeRef.current()
        return
      }
      if (evento.key !== 'Tab') return
      const lista = enfocables(contenedor)
      if (lista.length === 0) {
        evento.preventDefault()
        contenedor.focus()
        return
      }
      const primero = lista[0]
      const ultimo = lista[lista.length - 1]
      const actual = document.activeElement as HTMLElement | null
      // Fuera de la lista también cuenta el elemento enfocado por programa con tabindex=-1 (p. ej. el título).
      const fuera = !actual || !contenedor.contains(actual) || !lista.includes(actual)

      if (evento.shiftKey && (actual === primero || fuera)) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && (actual === ultimo || fuera)) {
        evento.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', alTeclado, true)
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', alTeclado, true)
      document.body.style.overflow = overflowPrevio
      if (anterior && document.contains(anterior)) anterior.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo])
}
