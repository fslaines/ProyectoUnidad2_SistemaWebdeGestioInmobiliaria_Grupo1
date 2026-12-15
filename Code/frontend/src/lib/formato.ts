// Formato único de fechas, meses, importes y porcentajes (es-EC, USD) para landing, demo y app.

const LOCALE = 'es-EC'

const formatoMoneda = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD' })
const formatoMonedaCorta = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const formatoPorcentaje = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 })
const formatoFecha = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatoMes = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const formatoMesCorto = new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' })

export function moneda(valor: number | string | null | undefined, opciones?: { sinDecimales?: boolean }) {
  const numero = Number(valor ?? 0)
  return (opciones?.sinDecimales ? formatoMonedaCorta : formatoMoneda).format(Number.isFinite(numero) ? numero : 0)
}

// Recibe 25 (no 0.25): así viene el porcentaje de comisión desde la API.
export function porcentaje(valor: number | string | null | undefined) {
  const numero = Number(valor ?? 0)
  return formatoPorcentaje.format((Number.isFinite(numero) ? numero : 0) / 100)
}

// Las fechas de la API llegan como 'AAAA-MM-DD' o ISO: se toman en UTC para no correr un día.
function aFechaUtc(valor: string) {
  const [anio, mes, dia] = valor.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(anio, (mes ?? 1) - 1, dia ?? 1))
}

export function fecha(valor: string | null | undefined) {
  if (!valor) return '—'
  return formatoFecha.format(aFechaUtc(valor))
}

// 'AAAA-MM' → «diciembre de 2026»
export function mes(valor: string) {
  return formatoMes.format(aFechaUtc(`${valor}-01`))
}

export function mesCorto(valor: string) {
  return formatoMesCorto.format(aFechaUtc(`${valor}-01`)).replace('.', '')
}

export function mesActual() {
  const hoy = new Date()
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
}

export function hoyIso() {
  const hoy = new Date()
  return `${mesActual()}-${String(hoy.getDate()).padStart(2, '0')}`
}

export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

// «Domingo, 13 de diciembre» con la fecha de hoy.
export function fechaLarga() {
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
}

export function iniciales(nombre: string) {
  const [primera = '', segunda = ''] = nombre.trim().split(/\s+/)
  return (segunda ? primera.charAt(0) + segunda.charAt(0) : primera.slice(0, 2)).toUpperCase()
}

export function diasHasta(valor: string) {
  const hoy = aFechaUtc(hoyIso())
  return Math.round((aFechaUtc(valor).getTime() - hoy.getTime()) / 86_400_000)
}

export function textoDiasRestantes(dias: number) {
  if (dias < 0) return dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días`
  if (dias === 0) return 'Vence hoy'
  if (dias === 1) return 'Vence mañana'
  return `Vence en ${dias} días`
}

// Texto legible para códigos de catálogo ('casa_campo' → 'Casa campo').
export function etiquetaCodigo(valor: string | null | undefined) {
  if (!valor) return '—'
  const texto = valor.replace(/_/g, ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

// Errores por campo que devuelve la API (`campos`: nombre del campo → cómo corregirlo).
export function camposError(error: unknown): Record<string, string> {
  const respuesta = (error as { response?: { data?: { campos?: Record<string, string> } } }).response
  return respuesta?.data?.campos ?? {}
}

export function mensajeError(error: unknown, porDefecto: string) {
  const respuesta = (error as { response?: { data?: { mensaje?: string } } }).response
  if (!respuesta) return 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.'
  return respuesta.data?.mensaje ?? porDefecto
}
