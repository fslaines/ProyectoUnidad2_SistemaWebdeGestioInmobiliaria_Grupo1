import { z } from 'zod'

export const crearInformeSchema = z.object({
  propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM'),
  ingreso_bruto: z.coerce.number().positive('El ingreso bruto debe ser mayor a 0'),
})

export const filtrosInformeSchema = z.object({
  propiedad_id: z.string().min(1).optional(),
})

export type CrearInformeInput = z.infer<typeof crearInformeSchema>
export type FiltrosInformeInput = z.infer<typeof filtrosInformeSchema>
