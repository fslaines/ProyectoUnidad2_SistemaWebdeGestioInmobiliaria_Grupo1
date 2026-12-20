import { z } from 'zod'

export const crearCuentaSchema = z.object({
  nombre: z.string().trim().min(1).max(120).optional(),
  propietario_nombre: z.string().trim().min(1).max(120),
  propietario_email: z.string().trim().email().max(160),
  propietario_clave: z.string().min(8),
})

export const actualizarCuentaSchema = z.object({
  activa: z.boolean(),
})

export const cuentaIdSchema = z.string().regex(/^\d+$/, 'Identificador de cuenta inválido')

export type CrearCuentaInput = z.infer<typeof crearCuentaSchema>
