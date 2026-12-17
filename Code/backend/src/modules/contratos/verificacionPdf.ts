// unpdf 1.x: las versiones 2 y 3 no funcionan en Node 20 (imagen de producción).
import { extractText, getDocumentProxy } from 'unpdf'

// Compara lo escrito en el formulario con el texto del contrato firmado (PDF).
// La redacción de un contrato es libre, así que «no encontrado» no prueba que el dato esté mal:
// quien registra revisa el PDF y corrige el dato o confirma que es correcto.

export interface DatosAVerificar {
  tipo: 'arrendamiento' | 'administracion' | 'anticresis'
  fecha_firma: string
  fecha_inicio: string
  fecha_vencimiento: string
  garantia: number
  porcentaje_comision?: number
  inquilino_nombre?: string
  inquilino_cedula?: string
  administrador_nombre?: string
  propiedad: { nombre: string; predio: string; ubicacion: string }
}

/** Dato del formulario que no aparece en el PDF. `campo` es el nombre del campo del formulario. */
export interface Diferencia {
  campo: string
  etiqueta: string
  valor: string
}

// Un escaneo sin OCR no trae texto (o solo restos, como un número de página).
const MINIMO_LETRAS = 40

/** Texto del PDF con sus saltos de línea, o null si no se puede leer (escaneado, protegido con clave o dañado). */
export async function leerTextoPdf(archivo: Buffer): Promise<string | null> {
  try {
    // pdf.js se queda con el arreglo que recibe: se le pasa una copia.
    const documento = await getDocumentProxy(new Uint8Array(archivo))
    try {
      // Por páginas se conservan los saltos de línea, que separan los datos de una ficha («Predio…», «Ubicación…»).
      const { text: paginas } = await extractText(documento, { mergePages: false })
      const text = paginas.join('\n')
      return (text.match(/\p{L}/gu)?.length ?? 0) >= MINIMO_LETRAS ? text : null
    } finally {
      await documento.loadingTask.destroy()
    }
  } catch (error) {
    // Queda en el log: distingue un PDF dañado de un fallo del propio lector.
    console.warn('No se pudo leer el PDF del contrato:', error instanceof Error ? error.message : error)
    return null
  }
}

export function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Solo palabras y números separados por un espacio: ignora puntuación. */
export const soloPalabras = (texto: string) => normalizar(texto).replace(/[^a-z0-9]+/g, ' ').trim()

// ---------- Fechas ----------

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const UNIDADES = [
  '', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco',
  'veintiseis', 'veintisiete', 'veintiocho', 'veintinueve',
]
const DECENAS: Record<number, string> = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' }

export function enPalabras(n: number) {
  if (n < 30) return UNIDADES[n]
  const unidad = n % 10
  return DECENAS[Math.floor(n / 10)] + (unidad ? ` y ${UNIDADES[unidad]}` : '')
}

function contieneFecha(texto: string, iso: string) {
  const [anio, mes, dia] = iso.split('-').map(Number)

  // 10/01/2026, 10-1-2026, 10.01.2026 y 2026-01-10
  const separador = '\\s?[/.-]\\s?'
  if (new RegExp(`(?<!\\d)0?${dia}${separador}0?${mes}${separador}${anio}(?!\\d)`).test(texto)) return true
  if (new RegExp(`(?<!\\d)${anio}${separador}0?${mes}${separador}0?${dia}(?!\\d)`).test(texto)) return true

  // «10 de enero de 2026», «diez (10) días del mes de enero del año dos mil veintiséis»
  const palabras = soloPalabras(texto)
  const diaTexto = [`0?${dia}`, enPalabras(dia), ...(dia === 1 ? ['primero', '1ro', '1ero'] : [])].join('|')
  const mesTexto = mes === 9 ? 'sep?tiembre' : MESES[mes - 1]
  const anioTexto = [`${anio}`, ...(anio > 2000 && anio < 2100 ? [`dos mil ${enPalabras(anio - 2000)}`] : [])].join('|')
  return new RegExp(
    `\\b(?:${diaTexto})(?: dias?)?(?: del?)?(?: mes)?(?: de)? ${mesTexto}(?: del?)?(?: ano)?(?: del?)? (?:${anioTexto})\\b`,
  ).test(palabras)
}

// ---------- Importes y porcentajes ----------

/** Lee «1.500,00», «1,500.00», «1 500» o «500» como número. */
export function leerNumero(crudo: string) {
  const limpio = crudo.replace(/\s/g, '')
  const decimales = limpio.match(/[.,](\d{1,2})$/)
  const entero = (decimales ? limpio.slice(0, -decimales[0].length) : limpio).replace(/[.,]/g, '')
  return Number(`${entero}.${decimales?.[1] ?? '0'}`)
}

export const NUMERO = '\\d{1,3}(?:[ .,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?'

function contieneNumero(texto: string, patron: string, valor: number) {
  for (const hallado of texto.matchAll(new RegExp(patron, 'g'))) {
    if (Math.abs(leerNumero(hallado[1]) - valor) < 0.005) return true
  }
  return false
}

// Solo cuentan los números que son dinero: el 500 de «500 metros» no es la garantía.
function contieneImporte(texto: string, valor: number) {
  return (
    contieneNumero(texto, `(?:\\$|usd)\\s?(${NUMERO})(?!\\d)`, valor) ||
    contieneNumero(texto, `(?<![\\d.,])(${NUMERO})\\)?\\s?(?:usd|dolares|00/100)`, valor) ||
    contieneNumero(texto, `garantia(?: \\(usd\\))?\\s?:?\\s?(${NUMERO})(?!\\d)`, valor)
  )
}

function contienePorcentaje(texto: string, valor: number) {
  if (contieneNumero(texto, `(?<![\\d.,])(${NUMERO})\\)?\\s?(?:%|por ciento)`, valor)) return true
  if (valor === 0) return /\b(?:sin comision|cero por ciento)\b/.test(texto)
  return new RegExp(`\\b${enPalabras(valor)} por ciento\\b`).test(texto)
}

// ---------- Personas, propiedad y tipo ----------

/** Todas las palabras del nombre, en cualquier orden («Pérez Juan» = «Juan Pérez»). */
export function contieneNombre(palabras: Set<string>, nombre: string) {
  const partes = soloPalabras(nombre).split(' ').filter((parte) => parte.length > 1)
  return partes.every((parte) => palabras.has(parte))
}

function contieneDocumento(texto: string, documento: string) {
  const digitos = documento.replace(/\D/g, '')
  if (!digitos) return texto.includes(normalizar(documento))
  return new RegExp(`(?<!\\d)${digitos.split('').join('[\\s.-]?')}(?!\\d)`).test(texto)
}

const PALABRA_TIPO = {
  arrendamiento: /\b(?:sub)?arr(?:iendo|end)|\balquiler/,
  administracion: /\badministra/,
  anticresis: /\banticre/,
} as const

const ETIQUETA_TIPO = { arrendamiento: 'Arrendamiento', administracion: 'Administración', anticresis: 'Anticresis' } as const

const formatoFecha = (iso: string) => iso.split('-').reverse().join('/')

/** `frase`: el texto del PDF pasado por soloPalabras, con un espacio a cada lado. */
export function contieneFrase(frase: string, dato: string) {
  const buscado = soloPalabras(dato)
  return buscado !== '' && frase.includes(` ${buscado} `)
}

/** Datos del formulario que no se encontraron en el texto del contrato. */
export function compararConPdf(textoPdf: string, datos: DatosAVerificar): Diferencia[] {
  const texto = normalizar(textoPdf)
  const frase = ` ${soloPalabras(textoPdf)} `
  const palabras = new Set(frase.trim().split(' '))
  const diferencias: Diferencia[] = []
  const revisar = (coincide: boolean, campo: string, etiqueta: string, valor: string) => {
    if (!coincide) diferencias.push({ campo, etiqueta, valor })
  }

  // La propiedad se reconoce por cualquiera de sus datos: el nombre suele ser interno de la plataforma.
  const { nombre, predio, ubicacion } = datos.propiedad
  const propiedadEncontrada = [nombre, predio, ubicacion].some((dato) => contieneFrase(frase, dato))
  revisar(propiedadEncontrada, 'propiedad_id', 'Propiedad', `${nombre}, predio ${predio}`)

  revisar(PALABRA_TIPO[datos.tipo].test(texto), 'tipo', 'Tipo de contrato', ETIQUETA_TIPO[datos.tipo])
  revisar(contieneFecha(texto, datos.fecha_firma), 'fecha_firma', 'Fecha de firma', formatoFecha(datos.fecha_firma))
  revisar(contieneFecha(texto, datos.fecha_inicio), 'fecha_inicio', 'Fecha de inicio', formatoFecha(datos.fecha_inicio))
  revisar(contieneFecha(texto, datos.fecha_vencimiento), 'fecha_vencimiento', 'Fecha de vencimiento', formatoFecha(datos.fecha_vencimiento))

  if (datos.tipo === 'administracion') {
    if (datos.porcentaje_comision !== undefined) {
      revisar(contienePorcentaje(texto, datos.porcentaje_comision), 'porcentaje_comision', 'Porcentaje de comisión', `${datos.porcentaje_comision} %`)
    }
    if (datos.administrador_nombre) {
      revisar(contieneNombre(palabras, datos.administrador_nombre), 'administrador_propiedad_id', 'Administrador a cargo', datos.administrador_nombre)
    }
  } else {
    // Garantía 0 significa «sin garantía»: no hay importe que buscar.
    if (datos.garantia > 0) {
      revisar(contieneImporte(texto, datos.garantia), 'garantia', 'Garantía', `USD ${datos.garantia.toFixed(2)}`)
    }
    if (datos.inquilino_nombre) {
      revisar(contieneNombre(palabras, datos.inquilino_nombre), 'inquilino_nombre', 'Nombre del inquilino', datos.inquilino_nombre)
    }
    if (datos.inquilino_cedula) {
      revisar(contieneDocumento(texto, datos.inquilino_cedula), 'inquilino_cedula', 'Cédula del inquilino', datos.inquilino_cedula)
    }
  }

  return diferencias
}
