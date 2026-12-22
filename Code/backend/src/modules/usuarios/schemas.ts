import { z } from 'zod'
import { rolSchema } from '../roles/schemas.js'

export const listarUsuariosQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  pagina: z.coerce.number().int().min(1).max(1_000_000).default(1),
  por_pagina: z.coerce.number().int().min(10).max(100).default(10),
})

export const crearUsuarioSchema = z.object({
  nombre: z.string().min(1, 'El nombre es obligatorio'),
  email: z.string().email('El correo no es válido'),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: rolSchema,
  cuenta_id: z.string().regex(/^\d+$/).optional(),
})

export const editarUsuarioSchema = z
  .object({
    nombre: z.string().min(1).optional(),
    rol: rolSchema.optional(),
    activo: z.boolean().optional(),
    clave: z.string().min(8).optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron campos para actualizar' })

export const permisosAsistenteSchema = z.object({
  propiedades: z.boolean(),
  contratos: z.boolean(),
  inventario: z.boolean(),
  movimientos: z.boolean(),
  informes: z.boolean(),
  reportes: z.boolean(),
  cierre: z.boolean(),
  usuarios: z.boolean(),
}).strict()

export type CrearUsuarioInput = z.infer<typeof crearUsuarioSchema>
export type EditarUsuarioInput = z.infer<typeof editarUsuarioSchema>
export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>
export type PermisosAsistenteInput = z.infer<typeof permisosAsistenteSchema>
