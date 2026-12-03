// Asocia el mensaje de validación con su campo (aria-describedby + aria-invalid).
export function propsCampo(id: string, error?: { message?: string } | string | null) {
  return error ? { id, 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : { id }
}

export function ErrorCampo({ id, error }: { id: string; error?: { message?: string } | string | null }) {
  if (!error) return null
  return (
    <p className="campo-error" id={`${id}-error`}>
      {typeof error === 'string' ? error : error.message}
    </p>
  )
}
