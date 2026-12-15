import PDFDocument from 'pdfkit'
import { describe, expect, it } from 'vitest'
import { compararConPdf, leerTextoPdf, type DatosAVerificar } from './verificacionPdf.js'

const propiedad = { nombre: 'Depto. Río Norte 101', predio: '0101-001-001', ubicacion: 'Av. Ordóñez Lasso 1-20' }

const arriendo: DatosAVerificar = {
  tipo: 'arrendamiento',
  fecha_firma: '2026-01-05',
  fecha_inicio: '2026-01-10',
  fecha_vencimiento: '2027-01-09',
  garantia: 1500,
  inquilino_nombre: 'Juan Pérez',
  inquilino_cedula: '0102030405',
  propiedad,
}

const administracion: DatosAVerificar = {
  tipo: 'administracion',
  fecha_firma: '2026-01-05',
  fecha_inicio: '2026-01-10',
  fecha_vencimiento: '2027-01-09',
  garantia: 0,
  porcentaje_comision: 25,
  administrador_nombre: 'Lucía Gómez',
  propiedad,
}

const TEXTO_ARRIENDO = `CONTRATO DE ARRENDAMIENTO. En Cuenca, a los cinco (5) días del mes de enero del año dos mil veintiséis,
  comparece PÉREZ LOOR JUAN CARLOS, con cédula 010203040-5. Inmueble de 500 metros, predio 0101-001-001.
  Rige desde el 10 de enero de 2026 hasta el 09/01/2027. Entrega como garantía USD 1.500,00.`

const TEXTO_ADMINISTRACION = `Contrato de administración firmado el 5 de enero del 2026 con Lucía Gómez. Predio 0101-001-001.
  Vigente del 2026-01-10 al 9 de enero de 2027. Comisión del veinticinco por ciento (25 %).`

const campos = (texto: string, datos: DatosAVerificar) => compararConPdf(texto, datos).map((d) => d.campo)

function crearPdf(texto: string) {
  return new Promise<Buffer>((resolver) => {
    const doc = new PDFDocument()
    const partes: Buffer[] = []
    doc.on('data', (parte: Buffer) => partes.push(parte))
    doc.on('end', () => resolver(Buffer.concat(partes)))
    if (texto) doc.text(texto)
    doc.end()
  })
}

describe('compararConPdf', () => {
  it('acepta los mismos datos aunque cambie la forma de escribirlos', () => {
    expect(campos(TEXTO_ARRIENDO, arriendo)).toEqual([])
    expect(campos(TEXTO_ADMINISTRACION, administracion)).toEqual([])
  })

  it('señala cada dato que no coincide', () => {
    expect(
      campos(TEXTO_ARRIENDO, {
        ...arriendo,
        fecha_firma: '2026-01-06',
        fecha_inicio: '2026-01-01',
        fecha_vencimiento: '2027-01-19',
        garantia: 150,
        inquilino_nombre: 'María Pérez',
        inquilino_cedula: '0102030406',
        propiedad: { nombre: 'Casa Sayausí', predio: '0101-001-002', ubicacion: 'Sayausí' },
      }),
    ).toEqual(['propiedad_id', 'fecha_firma', 'fecha_inicio', 'fecha_vencimiento', 'garantia', 'inquilino_nombre', 'inquilino_cedula'])
    expect(campos(TEXTO_ADMINISTRACION, { ...administracion, porcentaje_comision: 20, administrador_nombre: 'Ana Gómez' })).toEqual([
      'porcentaje_comision',
      'administrador_propiedad_id',
    ])
    expect(campos(TEXTO_ARRIENDO, { ...arriendo, tipo: 'anticresis' })).toEqual(['tipo'])
  })

  it('no confunde la garantía con números que no son dinero', () => {
    expect(campos(TEXTO_ARRIENDO, { ...arriendo, garantia: 500 })).toEqual(['garantia'])
  })

  it('no busca garantía si es 0', () => {
    expect(campos(TEXTO_ARRIENDO, { ...arriendo, garantia: 0 })).toEqual([])
  })
})

describe('leerTextoPdf', () => {
  it('extrae el texto de un PDF y lo compara', async () => {
    const texto = await leerTextoPdf(await crearPdf(TEXTO_ARRIENDO))
    expect(campos(texto!, arriendo)).toEqual([])
  })

  it('devuelve null si el PDF no tiene texto o está dañado', async () => {
    expect(await leerTextoPdf(await crearPdf(''))).toBeNull()
    expect(await leerTextoPdf(Buffer.from('%PDF-1.4 roto'))).toBeNull()
  })
})
