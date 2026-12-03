import { useEffect, useId, useRef, useState } from 'react'
import { Icono } from './Icono'

interface Accion {
  etiqueta: string
  onClick: () => void
  disabled?: boolean
}

// Menú compacto por fila: agrupa acciones cuando los botones no caben (móvil).
export function MenuAcciones({ etiqueta, acciones }: { etiqueta: string; acciones: Accion[] }) {
  const [abierto, setAbierto] = useState(false)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const botonRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!abierto) return
    contenedorRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus()

    function alClicFuera(evento: MouseEvent) {
      if (!contenedorRef.current?.contains(evento.target as Node)) setAbierto(false)
    }
    function alTeclado(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setAbierto(false)
        botonRef.current?.focus()
        return
      }
      if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
      const items = Array.from(contenedorRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])
      const indice = items.indexOf(document.activeElement as HTMLButtonElement)
      const siguiente = evento.key === 'ArrowDown' ? (indice + 1) % items.length : (indice - 1 + items.length) % items.length
      items[siguiente]?.focus()
      evento.preventDefault()
    }
    document.addEventListener('mousedown', alClicFuera)
    document.addEventListener('keydown', alTeclado)
    return () => {
      document.removeEventListener('mousedown', alClicFuera)
      document.removeEventListener('keydown', alTeclado)
    }
  }, [abierto])

  return (
    <div className="menu-acciones" ref={contenedorRef}>
      <button
        type="button"
        ref={botonRef}
        className="boton-icono"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={etiqueta}
        onClick={() => setAbierto((v) => !v)}
      >
        <Icono nombre="puntos" />
      </button>
      {abierto && (
        <div className="menu-acciones__lista" role="menu" id={id}>
          {acciones.map((accion) => (
            <button
              key={accion.etiqueta}
              type="button"
              role="menuitem"
              disabled={accion.disabled}
              onClick={() => {
                setAbierto(false)
                // El foco vuelve al botón del menú; el diálogo que se abra lo recordará como origen.
                botonRef.current?.focus()
                accion.onClick()
              }}
            >
              {accion.etiqueta}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
