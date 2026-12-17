import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { extraerDatos } from './extraccionPdf.js'
import { leerTextoPdf } from './verificacionPdf.js'

describe('extraerDatos', () => {
  it('lee el contrato de prueba del repositorio', async () => {
    const texto = await leerTextoPdf(await readFile(new URL('../../../../../docs/Contrato_prueba_arrendamiento.pdf', import.meta.url)))
    expect(extraerDatos(texto!)).toEqual({
      tipo: 'arrendamiento',
      fecha_firma: '2026-12-15',
      fecha_inicio: '2027-01-01',
      fecha_vencimiento: '2027-12-31',
      garantia: 900,
      porcentaje_comision: undefined,
      inquilino_nombre: 'Carlos Andrés Demo Vintimilla',
      inquilino_cedula: '0102030405',
      inmueble: {
        nombre: 'Departamento Prueba 101',
        predio: '990101',
        ubicacion: 'Av. Remigio Crespo 1-01, Cuenca',
        clasificacion: 'Departamento',
        metros_cuadrados: 85,
        infraestructura: '2 dormitorios, 2 baños, sala, cocina y 1 parqueadero',
      },
    })
  })

  it('lee el predio dentro de una frase, sin inventar el resto de la ficha', () => {
    const { inmueble } = extraerDatos('Entrega el\ninmueble de 500 metros, predio 0101-001-001. El\nINMUEBLE será devuelto al final.\nUbicación: Sayausí, Cuenca.')
    expect(inmueble).toEqual({ predio: '0101-001-001', ubicacion: 'Sayausí, Cuenca' })
  })

  it('el nombre no arrastra la oración siguiente', () => {
    const nombre = (texto: string) => extraerDatos(texto).inmueble.nombre
    expect(nombre('Inmueble: DEP-NORTE-05. Valores de estado: NUEVO, BUENO')).toBe('DEP-NORTE-05')
    expect(nombre('Inmueble: Depto. Sol 3')).toBe('Depto. Sol 3')
  })

  it('lee otras redacciones', () => {
    expect(
      extraerDatos(`CONTRATO DE ADMINISTRACIÓN. Suscrito el 05/01/2026. Rige desde el 2026-01-10 hasta el nueve de enero del año dos mil veintisiete.
        El administrador cobrará una comisión del veinticinco por ciento (25 %) más el 15 % de IVA.`),
    ).toMatchObject({
      tipo: 'administracion',
      fecha_firma: '2026-01-05',
      fecha_inicio: '2026-01-10',
      fecha_vencimiento: '2027-01-09',
      porcentaje_comision: 25,
    })
    expect(extraerDatos('Arrendatario: MARÍA DE LA CRUZ PÉREZ Cédula: 010203040-5. Garantía: $ 1.500,00')).toMatchObject({
      inquilino_nombre: 'MARÍA DE LA CRUZ PÉREZ',
      inquilino_cedula: '0102030405',
      garantia: 1500,
    })
  })

  it('no toma al arrendador por inquilino', () => {
    const datos = extraerDatos('Comparece Ana Prueba, con cédula 0100000001, en calidad de ARRENDADOR, y Luis Demo, con cédula 0102030405, como ARRENDATARIO.')
    expect(datos).toMatchObject({ inquilino_nombre: 'Luis Demo', inquilino_cedula: '0102030405' })
  })

  it('no propone datos ambiguos, imposibles o ausentes', () => {
    const leidos = (texto: string) => {
      const { inmueble, ...contrato } = extraerDatos(texto)
      return Object.values({ ...contrato, ...inmueble }).filter((valor) => valor !== undefined)
    }
    expect(leidos('Fecha de inicio Fecha de vencimiento 01/01/2026 31/12/2026')).toEqual([])
    expect(leidos('Vence el 31/12/2026. Prórroga: vence el 31/12/2027.')).toEqual([])
    expect(leidos('Inicia el 31/12/2027 y vence el 01/01/2027.')).toEqual([])
    expect(leidos('Vence el 31/02/2027. Garantía de USD 500 o garantía de USD 900.')).toEqual([])
    expect(leidos('CasaControl - Documento de demostracion')).toEqual([])
  })
})
