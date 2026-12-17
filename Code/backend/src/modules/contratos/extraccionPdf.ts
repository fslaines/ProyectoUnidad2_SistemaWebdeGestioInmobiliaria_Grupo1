import { enPalabras, leerNumero, MESES, normalizar, NUMERO } from './verificacionPdf.js'

// Lee del texto del contrato los datos del formulario. Solo devuelve lo que se reconoce sin ambigüedad:
// si el contrato nombra dos garantías o dos vencimientos distintos, ese dato se deja a quien registra.

export interface DatosLeidos {
  tipo?: 'arrendamiento' | 'administracion' | 'anticresis'
  fecha_firma?: string
  fecha_inicio?: string
  fecha_vencimiento?: string
  garantia?: number
  porcentaje_comision?: number
  inquilino_nombre?: string
  inquilino_cedula?: string
  inmueble: InmuebleLeido
}

/** Ficha del inmueble, para completar «Nueva propiedad». */
export interface InmuebleLeido {
  nombre?: string
  predio?: string
  ubicacion?: string
  clasificacion?: string
  metros_cuadrados?: number
  infraestructura?: string
}

/** El único valor distinto de la lista; undefined si no hay ninguno o si se contradicen. */
function unico<T>(valores: T[]): T | undefined {
  const distintos = [...new Set(valores)]
  return distintos.length === 1 ? distintos[0] : undefined
}

// ---------- Fechas ----------

// De mayor a menor para que «treinta y uno» gane a «treinta».
const NUMEROS = Array.from({ length: 99 }, (_, i) => i + 1).reverse()
const EN_PALABRAS = new Map([...NUMEROS.map((n) => [enPalabras(n), n] as const), ['primero', 1] as const])
const PALABRAS_NUMERO = ['primero', ...NUMEROS.map(enPalabras)].join('|')

const SEPARADOR = '\\s?[/.-]\\s?'
const FECHA = new RegExp(
  [
    `(?<!\\d)(?<d1>\\d{1,2})${SEPARADOR}(?<m1>\\d{1,2})${SEPARADOR}(?<a1>\\d{4})(?!\\d)`,
    `(?<!\\d)(?<a2>\\d{4})${SEPARADOR}(?<m2>\\d{1,2})${SEPARADOR}(?<d2>\\d{1,2})(?!\\d)`,
    // «10 de enero de 2026», «quince (15) días del mes de enero del año dos mil veintiséis»
    `\\b(?:(?<d3>\\d{1,2})|(?<dp>${PALABRAS_NUMERO}))(?: ?\\([^)]{1,20}\\))?(?: dias?)?(?: del?)?(?: mes)?(?: de)? ` +
      `(?<m3>${MESES.join('|')}|setiembre),?(?: del?)?(?: ano)?(?: del?)? (?:(?<a3>\\d{4})|dos mil(?: (?<ap>${PALABRAS_NUMERO}))?)\\b`,
  ].join('|'),
  'g',
)

function aIso(g: Record<string, string | undefined>) {
  const dia = Number(g.d1 ?? g.d2 ?? g.d3 ?? EN_PALABRAS.get(g.dp ?? ''))
  const mes = g.m3 ? (g.m3 === 'setiembre' ? 9 : MESES.indexOf(g.m3) + 1) : Number(g.m1 ?? g.m2)
  const anio = Number(g.a1 ?? g.a2 ?? g.a3 ?? 2000 + (EN_PALABRAS.get(g.ap ?? '') ?? 0))
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  // Descarta fechas imposibles (31/02/2026).
  if (Number.isNaN(fecha.getTime()) || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return null
  return fecha.toISOString().slice(0, 10)
}

const INICIO = /\b(?:inici\w*|comienza|desde|a partir|rige)\b/
const VENCIMIENTO = /\b(?:venc\w*|hasta|termin\w*|finaliz\w*|conclu\w*|culmin\w*)\b/
const FIRMA = /\b(?:firm\w*|suscri\w*|celebra\w*|en la ciudad|en [a-z]+, a los|dad[oa] en)\b/

/** Cada fecha se interpreta por las palabras que la preceden («vence el…», «desde el…», «En Cuenca, a los…»). */
function leerFechas(texto: string) {
  const halladas = { firma: [] as string[], inicio: [] as string[], vencimiento: [] as string[] }
  let fin = 0
  for (const hallada of texto.matchAll(FECHA)) {
    const antes = texto.slice(Math.max(fin, hallada.index - 90), hallada.index)
    fin = hallada.index + hallada[0].length
    const iso = aIso(hallada.groups!)
    if (!iso) continue
    const esInicio = INICIO.test(antes)
    const esVencimiento = VENCIMIENTO.test(antes)
    // Dos papeles a la vez (p. ej. encabezados de una tabla): no se sabe cuál es.
    if (esInicio && esVencimiento) continue
    if (esInicio) halladas.inicio.push(iso)
    else if (esVencimiento) halladas.vencimiento.push(iso)
    else if (FIRMA.test(antes)) halladas.firma.push(iso)
  }

  let firma = unico(halladas.firma)
  let inicio = unico(halladas.inicio)
  let vencimiento = unico(halladas.vencimiento)
  // Un orden imposible significa que alguna se interpretó mal: no se propone ninguna de las dos.
  if (inicio && vencimiento && vencimiento <= inicio) inicio = vencimiento = undefined
  if (firma && inicio && inicio < firma) firma = inicio = undefined
  return { fecha_firma: firma, fecha_inicio: inicio, fecha_vencimiento: vencimiento }
}

// ---------- Importes ----------

const numeros = (texto: string, patron: string) => [...texto.matchAll(new RegExp(patron, 'g'))].map((m) => leerNumero(m[1]))

function leerGarantia(texto: string) {
  return unico([
    ...numeros(texto, `garantia[^;$]{0,80}?(?:usd|\\$)\\s?(${NUMERO})(?!\\d)`),
    ...numeros(texto, `garantia(?: \\(usd\\))?\\s?:?\\s?(${NUMERO})(?!\\d)`),
    ...numeros(texto, `garantia[^;\\d$]{0,60}?(${NUMERO})\\)?\\s?(?:usd|dolares)`),
  ])
}

const PORCENTAJES = [0, 20, 25, 30]

function leerComision(texto: string) {
  const enLetras = PORCENTAJES.filter((n) => n && new RegExp(`comision[^%;]{0,60}?\\b${enPalabras(n)} por ciento`).test(texto))
  return unico(
    [
      ...enLetras,
      ...numeros(texto, `comision[^%;]{0,80}?(?<![\\d.,])(${NUMERO})\\)?\\s?(?:%|por ciento)`),
      ...numeros(texto, `(?<![\\d.,])(${NUMERO})\\)?\\s?(?:%|por ciento)[^%.;]{0,40}comision`),
    ].filter((n) => PORCENTAJES.includes(n)),
  )
}

// ---------- Inquilino ----------

/** Patrón sin distinguir mayúsculas solo en ese trozo: los nombres propios sí las necesitan. */
const ci = (texto: string) => texto.replace(/\p{L}/gu, (l) => `[${l.toLowerCase()}${l.toUpperCase()}]`)

const PALABRA_NOMBRE = "\\p{Lu}[\\p{L}'’\\-]+"
const NOMBRE = `${PALABRA_NOMBRE}(?: (?:${ci('de')}${ci('l')}?|${ci('la')}[sS]?|${ci('los')}|y|${PALABRA_NOMBRE})(?!\\p{L})){1,6}`
const CEDULA = `(?:${ci('c')}[eéEÉ]${ci('dula')}|C\\.? ?[IC]\\.|R\\.?U\\.?C\\b)`
const DOCUMENTO = '(\\d[\\d .\\-]{7,15}\\d)(?!\\d)'
const ROL_INQUILINO = `(?:${ci('arrendatari')}[oaOA]|${ci('inquilin')}[oaOA]|${ci('acreedor')} ${ci('antic')})`
const OTRO_ROL = `(?:${ci('arrendador')}|${ci('propietari')}|${ci('mandante')})`

// «Carlos Demo, con cédula No. 0102030405, en calidad de ARRENDATARIO»
const NOMBRE_Y_ROL = new RegExp(
  `(${NOMBRE})[^.;\\d\\p{Lu}]{0,80}?${CEDULA}[^\\d;]{0,50}?${DOCUMENTO}(?:(?!${OTRO_ROL})[^;]){0,120}?${ROL_INQUILINO}`,
  'gu',
)
// «Arrendatario: Carlos Demo, cédula 0102030405»
const ROL_Y_NOMBRE = new RegExp(
  `${ROL_INQUILINO}(?: ?\\([aA]\\))? ?: ?(${NOMBRE})(?=\\s*(?:[,.;(]|$|${CEDULA}|con ))(?:[^;\\d]{0,60}?${CEDULA}[^\\d;]{0,30}?${DOCUMENTO})?`,
  'gu',
)

const TITULO = new RegExp(`^(?:${ROL_INQUILINO}|${ci('el')}|${ci('la')}|${ci('señor')}[aA]?|${ci('sr')}[aA]?) `, 'u')

function limpiarNombre(nombre: string) {
  let limpio = nombre
  while (TITULO.test(limpio)) limpio = limpio.replace(TITULO, '')
  return limpio.replace(/(?: (?:del?|las?|los|y))+$/i, '')
}

function leerInquilino(textoPdf: string) {
  const texto = textoPdf.replace(/\s+/g, ' ')
  const personas = [...texto.matchAll(NOMBRE_Y_ROL), ...texto.matchAll(ROL_Y_NOMBRE)].map((m) => ({
    nombre: limpiarNombre(m[1]),
    documento: m[2]?.replace(/\D/g, ''),
  }))
  return {
    inquilino_nombre: unico(personas.map((p) => p.nombre)),
    inquilino_cedula: unico(personas.flatMap((p) => (p.documento && /^(\d{10}|\d{13})$/.test(p.documento) ? [p.documento] : []))),
  }
}

// ---------- Inmueble ----------

/** Valor de una línea «Etiqueta: valor». Sin dos puntos, el valor debe empezar en mayúscula o número: así no se toma una frase. */
function leerLinea(textoPdf: string, etiquetas: string) {
  const patron = new RegExp(`^[ \\t]*(?:${etiquetas})(?:[ \\t]*:[ \\t]*|[ \\t]+(?=[\\p{Lu}\\d]))([^\\n]{2,150})$`, 'gmu')
  return unico([...textoPdf.matchAll(patron)].map((m) => m[1].replace(/\s+/g, ' ').trim().replace(/[.;,]$/, '')))
}

function leerInmueble(textoPdf: string): InmuebleLeido {
  const texto = normalizar(textoPdf)
  const predios = [...texto.matchAll(/\b(?:predio|clave catastral)(?: (?:n(?:o|ro|um)?\b\.?[°º]?|n[°º]|numero))?\s?:?\s?([a-z0-9][a-z0-9./-]{2,29})/g)]
    .map((m) => m[1].replace(/[./-]+$/, '').toUpperCase())
    .filter((predio) => /\d/.test(predio))
  return {
    // Si en la misma línea sigue otra oración, no es parte del nombre («DEP-05. Valores…»); «Depto. Sol» sí se conserva.
    nombre: leerLinea(textoPdf, `(?:${ci('nombre del')} )?${ci('inmueble')}`)?.replace(/(?<=\d|\p{L}{6})\.\s+\p{Lu}.*$/u, ''),
    predio: unico(predios),
    ubicacion: leerLinea(textoPdf, `${ci('ubicaci')}[oóOÓ]${ci('n')}|${ci('direcci')}[oóOÓ]${ci('n')}`),
    clasificacion: leerLinea(textoPdf, `${ci('clasificaci')}[oóOÓ]${ci('n')}`),
    metros_cuadrados: unico(numeros(texto, `(?:superficie|area)[^\\d\\n;]{0,30}(${NUMERO})\\s?(?:m2|m²|metros)`)),
    infraestructura: leerLinea(textoPdf, ci('infraestructura')),
  }
}

// ---------- Tipo ----------

function leerTipo(texto: string): DatosLeidos['tipo'] {
  const titulo = texto.match(/\bcontrato de (?:(arrendamiento|arriendo|alquiler)|(administracion)|(anticresis))\b/)
  if (!titulo) return undefined
  return titulo[1] ? 'arrendamiento' : titulo[2] ? 'administracion' : 'anticresis'
}

export function extraerDatos(textoPdf: string): DatosLeidos {
  const texto = normalizar(textoPdf)
  return {
    tipo: leerTipo(texto),
    ...leerFechas(texto),
    garantia: leerGarantia(texto),
    porcentaje_comision: leerComision(texto),
    ...leerInquilino(textoPdf),
    inmueble: leerInmueble(textoPdf),
  }
}
