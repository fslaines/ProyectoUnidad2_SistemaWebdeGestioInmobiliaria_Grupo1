import { z } from 'zod'

// Ámbitos con estados editables. Los estados de contratos (vigente/vencido/terminado) y de cierre
// de mes (abierto/en revisión/cerrado) los calcula el sistema, por eso no se editan aquí.
export const ambitoSchema = z.enum(['propiedad', 'bien'])

const etiquetaSchema = z
  .string()
  .trim()
  .min(2, 'Escribe un nombre de al menos 2 letras')
  .max(60, 'El nombre admite hasta 60 caracteres')

export const crearEstadoSchema = z.object({
  etiqueta: etiquetaSchema,
})

export const editarEstadoSchema = z
  .object({
    etiqueta: etiquetaSchema.optional(),
    activo: z.boolean().optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron campos para actualizar' })

export type Ambito = z.infer<typeof ambitoSchema>
export type CrearEstadoInput = z.infer<typeof crearEstadoSchema>
export type EditarEstadoInput = z.infer<typeof editarEstadoSchema>
