import { lazy, Suspense, useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

// El renderizador WebGL es un chunk aparte: el formulario y la composición estática se muestran primero.
const cargarEscultura = () => import('./EsculturaLiquida')
const EsculturaLiquida = lazy(cargarEscultura)

function elegirModo(): 'interactivo' | 'ambiental' | 'estatico' {
  const tactil = window.matchMedia('(pointer: coarse)').matches
  const estrecho = window.matchMedia('(max-width: 640px)').matches
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  // Dispositivos modestos o con ahorro de datos: solo la composición estática.
  if (nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || (navigator.hardwareConcurrency || 8) <= 2) {
    return 'estatico'
  }
  return tactil || estrecho ? 'ambiental' : 'interactivo'
}

/**
 * Fondo del login: halo pastel + escultura líquida. Capas decorativas, fuera del árbol accesible y sin
 * eventos de puntero. Con movimiento reducido, sin WebGL o en equipos modestos queda la composición
 * estática (la misma forma, horneada con el mismo shader).
 */
export function FondoEscultura({ ritmo }: { ritmo: number }) {
  const reducirMovimiento = usePrefersReducedMotion()
  const [modo] = useState(elegirModo)
  const [cargar, setCargar] = useState(false)
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState(false)

  const animar = !reducirMovimiento && modo !== 'estatico' && !fallo

  // Pide el chunk cuando el navegador queda libre, después del primer pintado del formulario.
  useEffect(() => {
    if (!animar) return
    const pedir = () => {
      void cargarEscultura().then(() => setCargar(true), () => setFallo(true))
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(pedir, { timeout: 800 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(pedir, 120)
    return () => clearTimeout(id)
  }, [animar])

  return (
    <div className={`escultura${animar && listo ? ' escultura--viva' : ''}`} aria-hidden="true">
      <div className="escultura__halo" />
      <div className="escultura__estatica" />
      {animar && cargar && (
        <Suspense fallback={null}>
          <EsculturaLiquida
            modo={modo === 'interactivo' ? 'interactivo' : 'ambiental'}
            ritmo={ritmo}
            onListo={() => setListo(true)}
            onFallo={() => setFallo(true)}
          />
        </Suspense>
      )}
    </div>
  )
}
