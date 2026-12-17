import { z } from 'zod'
import { idSchema } from '../../utils/alcance.js'
import { documentoOpcional } from '../../utils/documento.js'

const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD')

// En multipart todo llega como texto: '' significa «sin dato» y no debe convertirse en 0.
// Así, porcentaje_comision='0' es una comisión del 0 % y su ausencia (o '') es «sin seleccionar».
function opcional<T extends z.ZodType>(esquema: T) {
  return z.preprocess((valor) => (valor === '' || valor === null ? undefined : valor), esquema.optional())
}

export const PORCENTAJES_COMISION = [0, 20, 25, 30] as const

export const tipoContratoSchema = z.enum(['arrendamiento', 'administracion', 'anticresis'], {
  message: 'Elige un tipo de contrato válido',
})

export const crearContratoSchema = z
  .object({
    propiedad_id: idSchema,
    tipo: tipoContratoSchema,
    fecha_firma: fechaSchema,
    fecha_inicio: fechaSchema,
    fecha_vencimiento: fechaSchema,
    garantia: z.coerce.number().min(0, 'La garantía no puede ser negativa').default(0),
    porcentaje_comision: opcional(z.coerce.number({ message: 'El porcentaje debe ser un número' })),
    dias_aviso: opcional(z.coerce.number().int().min(0, 'Los días de aviso no pueden ser negativos')),
    administrador_propiedad_id: opcional(idSchema),
    inquilino_nombre: opcional(z.string().min(1)),
    inquilino_cedula: documentoOpcional,
    inquilino_telefono: z.string().optional(),
    inquilino_email: z.string().email().optional().or(z.literal('')),
    // Quien registra revisó el PDF y confirma los datos que el sistema no encontró en él.
    confirmar_diferencias: opcional(z.enum(['true', 'false'])).transform((valor) => valor === 'true'),
  })
  .superRefine((datos, ctx) => {
    const esAdministracion = datos.tipo === 'administracion'

    if (esAdministracion && datos.porcentaje_comision === undefined) {
      ctx.addIssue({ code: 'custom', path: ['porcentaje_comision'], message: 'Selecciona el porcentaje de comisión (0 %, 20 %, 25 % o 30 %)' })
    }
    if (!esAdministracion && datos.porcentaje_comision !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['porcentaje_comision'], message: 'El porcentaje de comisión solo aplica al contrato de administración' })
    }
    if (datos.porcentaje_comision !== undefined && !(PORCENTAJES_COMISION as readonly number[]).includes(datos.porcentaje_comision)) {
      ctx.addIssue({ code: 'custom', path: ['porcentaje_comision'], message: 'El porcentaje debe ser 0, 20, 25 o 30' })
    }

    if (esAdministracion && !datos.administrador_propiedad_id) {
      ctx.addIssue({ code: 'custom', path: ['administrador_propiedad_id'], message: 'Elige quién administrará la propiedad' })
    }
    if (!esAdministracion && datos.administrador_propiedad_id) {
      ctx.addIssue({ code: 'custom', path: ['administrador_propiedad_id'], message: 'El administrador a cargo solo aplica al contrato de administración' })
    }

    if (esAdministracion && datos.garantia > 0) {
      ctx.addIssue({ code: 'custom', path: ['garantia'], message: 'El contrato de administración no lleva garantía' })
    }

    // Misma regla que el cliente (y compatible con ck_fechas_contrato).
    if (datos.fecha_inicio < datos.fecha_firma) {
      ctx.addIssue({ code: 'custom', path: ['fecha_inicio'], message: 'La fecha de inicio no puede ser anterior a la de firma' })
    }
    if (datos.fecha_vencimiento <= datos.fecha_inicio) {
      ctx.addIssue({ code: 'custom', path: ['fecha_vencimiento'], message: 'La fecha de vencimiento debe ser posterior a la de inicio' })
    }
  })

export const filtrosContratoSchema = z.object({
  propiedad_id: idSchema.optional(),
})

/** Lo ya elegido en el formulario: ayuda a reconocer la propiedad y al administrador en el PDF. */
export const leerPdfSchema = z.object({
  propiedad_id: opcional(idSchema),
  propietario_id: opcional(idSchema),
})

export type LeerPdfInput = z.infer<typeof leerPdfSchema>
export type CrearContratoInput = z.infer<typeof crearContratoSchema>
export type FiltrosContratoInput = z.infer<typeof filtrosContratoSchema>
