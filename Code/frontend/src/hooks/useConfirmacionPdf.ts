import { useCallback, useEffect, useState } from 'react'
import { useWatch, type Control, type FieldValues } from 'react-hook-form'

/** El servidor no encontró en el PDF algún dato del contrato (o no pudo leerlo): hay que corregir o confirmar. */
export function faltaVerificarPdf(error: unknown) {
  return (error as { response?: { data?: { error?: string } } }).response?.data?.error === 'contrato_sin_verificar'
}

export interface ConfirmacionPdf {
  /** El servidor pidió revisar los datos contra el PDF: se muestra la casilla. */
  pedida: boolean
  marcada: boolean
  marcar: (marcada: boolean) => void
}

/**
 * Confirmación de que los datos del contrato se revisaron contra el PDF. Vale solo para los datos y el
 * archivo que se revisaron: si cambia cualquiera de los dos, el servidor vuelve a comparar.
 */
export function useConfirmacionPdf<T extends FieldValues, S extends FieldValues | undefined>(
  control: Control<T, unknown, S>,
  archivo: File | null,
): ConfirmacionPdf & { pedir: () => void; reiniciar: () => void } {
  const [estado, setEstado] = useState({ pedida: false, marcada: false })
  const huella = JSON.stringify(useWatch({ control }))

  const reiniciar = useCallback(() => setEstado({ pedida: false, marcada: false }), [])
  useEffect(reiniciar, [huella, archivo, reiniciar])

  return {
    ...estado,
    marcar: (marcada) => setEstado((actual) => ({ ...actual, marcada })),
    pedir: () => setEstado({ pedida: true, marcada: false }),
    reiniciar,
  }
}
