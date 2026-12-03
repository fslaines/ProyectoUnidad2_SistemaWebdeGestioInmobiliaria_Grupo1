// Región viva siempre montada: los lectores de pantalla anuncian el texto cuando cambia.
export function AvisoConfirmacion({ mensaje }: { mensaje: string | null }) {
  return (
    <div className="aviso-confirmacion-region" role="status" aria-live="polite">
      {mensaje && <div className="aviso-confirmacion">{mensaje}</div>}
    </div>
  )
}
