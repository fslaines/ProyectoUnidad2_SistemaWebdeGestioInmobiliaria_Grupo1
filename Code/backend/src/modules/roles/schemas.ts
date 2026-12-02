import { z } from 'zod'

export const rolParamSchema = z.enum(['propietario', 'administrador', 'asistente'])

export const actualizarPermisosSchema = z
  .object({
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
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron permisos para actualizar' })

export type ActualizarPermisosInput = z.infer<typeof actualizarPermisosSchema>
