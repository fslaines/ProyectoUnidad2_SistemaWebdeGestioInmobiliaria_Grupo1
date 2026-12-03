import { z } from 'zod'

export const crearNovedadSchema = z.object({
  propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
  bien_id: z.string().optional(),
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM'),
  tipo: z.string().min(1, 'Selecciona un tipo de novedad'),
  descripcion: z.string().min(1, 'La descripción es obligatoria'),
  costo: z.coerce.number().min(0).default(0),
})

export const filtrosNovedadSchema = z.object({
  propiedad_id: z.string().min(1).optional(),
})

export type CrearNovedadInput = z.infer<typeof crearNovedadSchema>
export type FiltrosNovedadInput = z.infer<typeof filtrosNovedadSchema>
