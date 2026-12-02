import { z } from 'zod'

export const tipoMovimientoSchema = z.enum(['ingreso', 'egreso'])

export const crearMovimientoSchema = z.object({
  propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
  tipo: tipoMovimientoSchema,
  categoria: z.string().min(1, 'La categoría es obligatoria'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD'),
  valor: z.coerce.number().positive('El valor debe ser mayor a 0'),
  descripcion: z.string().optional(),
})

export const editarMovimientoSchema = z.object({
  valor: z.coerce.number().positive('El valor debe ser mayor a 0'),
})

export const filtrosMovimientoSchema = z.object({
  propiedad_id: z.string().min(1).optional(),
  mes: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM')
    .optional(),
})

export type CrearMovimientoInput = z.infer<typeof crearMovimientoSchema>
export type EditarMovimientoInput = z.infer<typeof editarMovimientoSchema>
export type FiltrosMovimientoInput = z.infer<typeof filtrosMovimientoSchema>
