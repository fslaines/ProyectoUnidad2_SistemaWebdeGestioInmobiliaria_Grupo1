import { z } from 'zod'

// Código interno del rol (p. ej. 'contador_externo'). Que exista lo comprueba la base de datos.
export const rolSchema = z.string().regex(/^[a-z0-9_]{1,40}$/, 'Elige un rol de la lista')

const permisosSchema = z.object({
  propiedades: z.boolean().optional(),
  contratos: z.boolean().optional(),
  inventario: z.boolean().optional(),
  movimientos: z.boolean().optional(),
  informes: z.boolean().optional(),
  reportes: z.boolean().optional(),
  cierre: z.boolean().optional(),
  usuarios: z.boolean().optional(),
  catalogos: z.boolean().optional(),
})

export const crearRolSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre del rol debe tener al menos 3 caracteres')
    .max(40, 'El nombre del rol admite hasta 40 caracteres')
    .regex(/^[a-záéíóúüñ0-9 -]+$/i, 'Usa solo letras, números, espacios y guiones')
    .regex(/[a-záéíóúüñ]/i, 'El nombre del rol debe incluir letras'),
  permisos: permisosSchema.default({}),
})

export const actualizarPermisosSchema = permisosSchema.refine((datos) => Object.keys(datos).length > 0, {
  message: 'No se enviaron permisos para actualizar',
})

export type CrearRolInput = z.infer<typeof crearRolSchema>
export type ActualizarPermisosInput = z.infer<typeof actualizarPermisosSchema>
