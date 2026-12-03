import { useEffect, useState } from 'react'

export function usePrefersReducedMotion() {
  const [reducido, setReducido] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const consulta = window.matchMedia('(prefers-reduced-motion: reduce)')
    const manejador = (evento: MediaQueryListEvent) => setReducido(evento.matches)
    consulta.addEventListener('change', manejador)
    return () => consulta.removeEventListener('change', manejador)
  }, [])

  return reducido
}
