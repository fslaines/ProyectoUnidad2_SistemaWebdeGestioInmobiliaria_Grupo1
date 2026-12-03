import { useCallback, useEffect, useState } from 'react'

// Mensaje breve de confirmación ("Propiedad guardada") que se retira solo.
export function useConfirmacion(duracionMs = 4500) {
  const [mensaje, setMensaje] = useState<string | null>(null)

  useEffect(() => {
    if (!mensaje) return
    const temporizador = window.setTimeout(() => setMensaje(null), duracionMs)
    return () => window.clearTimeout(temporizador)
  }, [mensaje, duracionMs])

  const confirmar = useCallback((texto: string) => setMensaje(texto), [])
  return { mensaje, confirmar }
}
