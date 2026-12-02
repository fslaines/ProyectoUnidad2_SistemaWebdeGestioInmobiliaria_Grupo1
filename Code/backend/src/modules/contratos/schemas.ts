import { z } from 'zod'

const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD')

export const tipoContratoSchema = z.enum(['arrendamiento', 'administracion', 'anticresis'])

export const crearContratoSchema = z
  .object({
    propiedad_id: z.string().min(1, 'Selecciona una propiedad'),
    tipo: tipoContratoSchema,
    fecha_firma: fechaSchema,
    fecha_inicio: fechaSchema,
    fecha_vencimiento: fechaSchema,
    garantia: z.coerce.number().min(0).default(0),
    porcentaje_comision: z.coerce.number().optional(),
    dias_aviso: z.coerce.number().int().min(0).optional(),
    inquilino_nombre: z.string().min(1).optional(),
    inquilino_cedula: z.string().optional(),
    inquilino_telefono: z.string().optional(),
    inquilino_email: z.string().email().optional().or(z.literal('')),
  })
  .refine((datos) => (datos.tipo === 'administracion') === (datos.porcentaje_comision !== undefined), {
    message: 'El porcentaje de comisión solo aplica al contrato de administración',
    path: ['porcentaje_comision'],
  })
  .refine((datos) => datos.porcentaje_comision === undefined || [20, 25, 30].includes(datos.porcentaje_comision), {
    message: 'El porcentaje debe ser 20, 25 o 30',
    path: ['porcentaje_comision'],
  })

export const filtrosContratoSchema = z.object({
  propiedad_id: z.string().min(1).optional(),
})

export type CrearContratoInput = z.infer<typeof crearContratoSchema>
export type FiltrosContratoInput = z.infer<typeof filtrosContratoSchema>
