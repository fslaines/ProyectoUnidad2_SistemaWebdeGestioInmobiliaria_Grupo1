import { z } from 'zod'
import { idSchema } from '../../utils/alcance.js'
import { tieneCentavosValidos } from '../movimientos/schemas.js'

const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD')
const mesSchema = z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM')

const dinero = (minimoCero = true) => {
  const base = z.coerce.number({ message: 'Escribe un importe en números' })
  return (minimoCero ? base.min(0, 'No puede ser negativo') : base).refine(tieneCentavosValidos, 'Usa como máximo 2 decimales')
}

// Una fila del «Informe detallado» (renta temporal): mismos conceptos que el reporte de la plataforma.
export const reservaSchema = z
  .object({
    codigo: z.string().trim().min(1, 'Escribe el código de confirmación').max(40, 'Máximo 40 caracteres'),
    fecha_inicio: fechaSchema,
    fecha_fin: fechaSchema,
    noches: z.coerce.number().int('Las noches son un número entero').min(0, 'No puede ser negativo'),
    ingreso_bruto: dinero(),
    ajustes: dinero(false).default(0),
    tarifa_servicio: dinero().default(0),
    retencion_impuestos: dinero().default(0),
    tarifa_limpieza: dinero().default(0),
  })
  .refine((r) => r.fecha_fin >= r.fecha_inicio, { message: 'La salida no puede ser anterior a la entrada', path: ['fecha_fin'] })

export type ReservaInput = z.infer<typeof reservaSchema>

// En multipart las reservas llegan como texto JSON.
const reservasSchema = z.preprocess((valor) => {
  if (valor === undefined || valor === '') return undefined
  if (typeof valor !== 'string') return valor
  try {
    return JSON.parse(valor)
  } catch {
    return valor
  }
}, z.array(reservaSchema, { message: 'El detalle de reservas no es válido' }).max(200).optional())

export const crearInformeSchema = z
  .object({
    propiedad_id: idSchema,
    mes: mesSchema,
    // Sin detalle por reserva: base de la comisión escrita a mano (forma de registro anterior).
    ingreso_bruto: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().optional()),
    reservas: reservasSchema,
    dias_disponibles: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().min(1).max(31).optional()),
  })
  .superRefine((datos, ctx) => {
    if (datos.reservas?.length) {
      datos.reservas.forEach((reserva, indice) => {
        if (!reserva.fecha_inicio.startsWith(datos.mes)) {
          ctx.addIssue({
            code: 'custom',
            path: ['reservas', indice, 'fecha_inicio'],
            message: `La reserva ${reserva.codigo} empieza fuera del mes del informe`,
          })
        }
      })
      return
    }
    if (datos.ingreso_bruto === undefined || !(datos.ingreso_bruto > 0)) {
      ctx.addIssue({ code: 'custom', path: ['ingreso_bruto'], message: 'El ingreso bruto debe ser mayor a 0' })
    } else if (!tieneCentavosValidos(datos.ingreso_bruto)) {
      ctx.addIssue({ code: 'custom', path: ['ingreso_bruto'], message: 'Usa como máximo 2 decimales' })
    }
  })

export const filtrosInformeSchema = z.object({
  propiedad_id: idSchema.optional(),
})

export const filtrosLiquidacionSchema = z.object({
  propiedad_id: idSchema,
  mes: mesSchema,
})

export type CrearInformeInput = z.infer<typeof crearInformeSchema>
export type FiltrosInformeInput = z.infer<typeof filtrosInformeSchema>
