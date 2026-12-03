import { z } from 'zod'

export const filtrosCierreSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM'),
  propiedad_id: z.string().min(1).optional(),
})

export const accionCierreSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM'),
})

export type FiltrosCierreInput = z.infer<typeof filtrosCierreSchema>
export type AccionCierreInput = z.infer<typeof accionCierreSchema>
