import { useEffect, useRef, useState } from 'react'

// Revela una sola vez cuando el elemento entra en el viewport (landing: aparición del dashboard y tarjetas al hacer scroll).
export function useEnVista<T extends HTMLElement>(umbral = 0.2) {
  const ref = useRef<T | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const nodo = ref.current
    if (!nodo) return

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisible(true)
          observador.disconnect()
        }
      },
      { threshold: umbral },
    )
    observador.observe(nodo)
    return () => observador.disconnect()
  }, [umbral])

  return { ref, visible }
}
