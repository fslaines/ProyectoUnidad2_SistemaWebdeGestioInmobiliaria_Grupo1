import { z } from 'zod'
import { idSchema } from '../../utils/alcance.js'
import { documentoOpcional } from '../../utils/documento.js'

const textoOpcional = z.preprocess(
  (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
  z.string().trim().optional(),
)

export const filtrosAdministradorSchema = z.object({
  propietario_id: idSchema.optional(),
})

export const crearAdministradorSchema = z.object({
  propietario_id: idSchema.optional(),
  nombre: z.string().trim().min(1, 'Escribe el nombre de quien administrará la propiedad'),
  cedula: documentoOpcional,
  telefono: textoOpcional,
  email: z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    z.email('Escribe un correo válido, por ejemplo nombre@dominio.com').optional(),
  ),
})

export type FiltrosAdministradorInput = z.infer<typeof filtrosAdministradorSchema>
export type CrearAdministradorInput = z.infer<typeof crearAdministradorSchema>
