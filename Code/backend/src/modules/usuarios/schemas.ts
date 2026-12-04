import { z } from 'zod'

export const rolSchema = z.enum(['propietario', 'administrador', 'asistente'])

export const crearUsuarioSchema = z.object({
  nombre: z.string().min(1, 'El nombre es obligatorio'),
  email: z.string().email('El correo no es válido'),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: rolSchema,
})

export const editarUsuarioSchema = z
  .object({
    nombre: z.string().min(1).optional(),
    rol: rolSchema.optional(),
    activo: z.boolean().optional(),
    clave: z.string().min(8).optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron campos para actualizar' })

export type CrearUsuarioInput = z.infer<typeof crearUsuarioSchema>
export type EditarUsuarioInput = z.infer<typeof editarUsuarioSchema>
