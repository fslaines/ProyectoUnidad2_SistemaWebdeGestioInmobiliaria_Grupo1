import { z } from 'zod'

export const crearBienSchema = z.object({
  descripcion: z.string().min(1, 'La descripción es obligatoria'),
  categoria: z.string().min(1, 'La categoría es obligatoria'),
  cantidad: z.coerce.number().int().positive('La cantidad debe ser mayor a 0'),
  precio_unitario: z.coerce.number().min(0, 'El precio no puede ser negativo'),
  estado: z.string().default('nuevo'),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  observaciones: z.string().optional(),
})

export const editarBienSchema = z
  .object({
    descripcion: z.string().min(1).optional(),
    categoria: z.string().min(1).optional(),
    cantidad: z.coerce.number().int().positive().optional(),
    precio_unitario: z.coerce.number().min(0).optional(),
    estado: z.string().optional(),
    observaciones: z.string().optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron campos para actualizar' })

export type CrearBienInput = z.infer<typeof crearBienSchema>
export type EditarBienInput = z.infer<typeof editarBienSchema>
