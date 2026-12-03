import { z } from 'zod'

export const filtrosReporteSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM'),
  propiedad_id: z.string().min(1).optional(),
  tipo_renta: z.string().min(1).optional(),
  formato: z.enum(['json', 'pdf', 'csv']).optional().default('json'),
})

export type FiltrosReporteInput = z.infer<typeof filtrosReporteSchema>
