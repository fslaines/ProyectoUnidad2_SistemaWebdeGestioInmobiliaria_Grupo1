import { z } from 'zod'
import { idSchema } from '../../utils/alcance.js'

// El estado viene del catálogo editable (pantalla «Estados»); el servicio comprueba que exista y esté activo.
export const estadoPropiedadSchema = z.string().trim().min(1, 'Elige el estado de la propiedad')

// Número de predio (clave catastral): letras, números, guiones, puntos y barras.
const predioSchema = z
  .string()
  .trim()
  .min(1, 'El número de predio es obligatorio')
  .max(30, 'El número de predio admite hasta 30 caracteres')
  .regex(/^[A-Za-z0-9][A-Za-z0-9.\-/ ]*$/, 'Usa solo letras, números, guiones, puntos o barras')
  .transform((v) => v.toUpperCase())

export const crearPropiedadSchema = z
  .object({
    // Obligatorio para el administrador del sistema; un propietario no lo envía (se usa su sesión).
    propietario_id: idSchema.optional(),
    predio: predioSchema,
    nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
    ubicacion: z.string().min(1, 'La ubicación es obligatoria'),
    clasificacion: z.string().min(1, 'La clasificación es obligatoria'),
    metros_cuadrados: z.coerce.number().positive('Los metros cuadrados deben ser mayores a 0'),
    infraestructura: z.string().optional(),
    tipo_renta: z.string().optional(),
    estado: estadoPropiedadSchema.default('libre'),
  })
  .refine((datos) => datos.estado !== 'rentada' || !!datos.tipo_renta, {
    message: 'Una propiedad rentada debe indicar su tipo de renta',
    path: ['tipo_renta'],
  })

export const editarPropiedadSchema = z
  .object({
    // Reasignar el dueño: solo roles que ven todo el portafolio y sin historial registrado.
    propietario_id: idSchema.optional(),
    predio: predioSchema.optional(),
    nombre: z.string().trim().min(1).optional(),
    ubicacion: z.string().min(1).optional(),
    clasificacion: z.string().min(1).optional(),
    metros_cuadrados: z.coerce.number().positive().optional(),
    infraestructura: z.string().optional(),
    estado: estadoPropiedadSchema.optional(),
    // Baja lógica: una propiedad inactiva no admite contratos, bienes, movimientos ni informes nuevos.
    activa: z.boolean().optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, { message: 'No se enviaron campos para actualizar' })

export const cambiarModalidadSchema = z.object({
  tipo_renta: z.string().min(1, 'El tipo de renta es obligatorio'),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD'),
})

export const filtrosPropiedadSchema = z.object({
  tipo_renta: z.string().optional(),
  estado: estadoPropiedadSchema.optional(),
  activa: z.enum(['true', 'false']).optional(),
})

export type CrearPropiedadInput = z.infer<typeof crearPropiedadSchema>
export type EditarPropiedadInput = z.infer<typeof editarPropiedadSchema>
export type CambiarModalidadInput = z.infer<typeof cambiarModalidadSchema>
export type FiltrosPropiedadInput = z.infer<typeof filtrosPropiedadSchema>
