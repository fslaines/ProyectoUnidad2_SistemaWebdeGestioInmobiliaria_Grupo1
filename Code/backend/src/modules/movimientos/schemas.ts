import { z } from 'zod'
import { idSchema } from '../../utils/alcance.js'

export const tipoMovimientoSchema = z.enum(['ingreso', 'egreso'])

// Importes en USD con centavos: como máximo 2 decimales (se guardan en NUMERIC(12,2), sin redondeos ocultos).
export function tieneCentavosValidos(valor: number) {
  return Math.abs(Math.round(valor * 100) - valor * 100) < 1e-6
}

const importe = (mensajePositivo: string) =>
  z.coerce
    .number({ message: 'Escribe un importe en números, por ejemplo 100.50' })
    .positive(mensajePositivo)
    .refine(tieneCentavosValidos, 'Usa como máximo 2 decimales (centavos)')

const opcional = <T extends z.ZodType>(esquema: T) =>
  z.preprocess((valor) => (valor === '' || valor === null ? undefined : valor), esquema.optional())

// Depósito directo: parte del cobro que el cliente pagó en la cuenta del administrador.
// Con la casilla desmarcada el monto aplicado es 0 (cualquier monto enviado se ignora).
function validarDeposito(
  datos: { deposito_directo?: boolean; monto_recibido_administrador?: number; valor?: number; tipo?: string },
  ctx: z.RefinementCtx,
) {
  if (!datos.deposito_directo) return
  const monto = datos.monto_recibido_administrador
  if (datos.tipo === 'egreso') {
    ctx.addIssue({ code: 'custom', path: ['deposito_directo'], message: 'El depósito directo solo aplica a ingresos por alquiler' })
    return
  }
  if (monto === undefined || Number.isNaN(monto)) {
    ctx.addIssue({ code: 'custom', path: ['monto_recibido_administrador'], message: 'Indica cuánto recibió el administrador' })
    return
  }
  if (monto <= 0) {
    ctx.addIssue({ code: 'custom', path: ['monto_recibido_administrador'], message: 'El monto recibido por el administrador debe ser mayor que 0' })
  }
  if (!tieneCentavosValidos(monto)) {
    ctx.addIssue({ code: 'custom', path: ['monto_recibido_administrador'], message: 'Usa como máximo 2 decimales (centavos)' })
  }
  if (datos.valor !== undefined && monto > datos.valor) {
    ctx.addIssue({
      code: 'custom',
      path: ['monto_recibido_administrador'],
      message: `No puede superar el total del cobro (${datos.valor.toFixed(2)} USD)`,
    })
  }
}

export const crearMovimientoSchema = z
  .object({
    propiedad_id: idSchema,
    tipo: tipoMovimientoSchema,
    categoria: z.string().min(1, 'La categoría es obligatoria'),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD'),
    // Importe principal = cobro completo (incluye lo que haya recibido el administrador).
    valor: importe('El valor debe ser mayor a 0'),
    descripcion: z.string().optional(),
    deposito_directo: z.boolean().optional().default(false),
    monto_recibido_administrador: opcional(z.coerce.number({ message: 'Escribe el monto en números, por ejemplo 100.50' })),
  })
  .superRefine(validarDeposito)

// Editar: el valor y, si se envía, el depósito directo. Sin deposito_directo se conserva el monto actual.
export const editarMovimientoSchema = z
  .object({
    valor: importe('El valor debe ser mayor a 0'),
    deposito_directo: z.boolean().optional(),
    monto_recibido_administrador: opcional(z.coerce.number({ message: 'Escribe el monto en números, por ejemplo 100.50' })),
  })
  .superRefine(validarDeposito)

export const filtrosMovimientoSchema = z.object({
  propiedad_id: idSchema.optional(),
  mes: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'El mes debe tener formato AAAA-MM')
    .optional(),
})

export type CrearMovimientoInput = z.infer<typeof crearMovimientoSchema>
export type EditarMovimientoInput = z.infer<typeof editarMovimientoSchema>
export type FiltrosMovimientoInput = z.infer<typeof filtrosMovimientoSchema>
