// Estado calculado al consultar (plan, Fase 2): terminado si se marcó a mano,
// vencido si hoy > fecha_vencimiento, vigente en otro caso. Nunca se escribe en la BD.

const dosDigitos = (n: number) => String(n).padStart(2, '0')

/** pg entrega las columnas DATE como Date a la medianoche local: se leen sus partes locales. */
export function aIso(valor: Date | string) {
  if (typeof valor === 'string') return valor.slice(0, 10)
  return `${valor.getFullYear()}-${dosDigitos(valor.getMonth() + 1)}-${dosDigitos(valor.getDate())}`
}

// El día de Ecuador, no el del servidor (UTC): si no, vencería desde las 19:00 de su último día.
const hoyEnEcuador = (ahora: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora)

export function calcularEstado(fila: { estado: string; fecha_vencimiento: Date | string }, ahora = new Date()) {
  if (fila.estado === 'terminado') return 'terminado' as const
  return aIso(fila.fecha_vencimiento) < hoyEnEcuador(ahora) ? ('vencido' as const) : ('vigente' as const)
}
