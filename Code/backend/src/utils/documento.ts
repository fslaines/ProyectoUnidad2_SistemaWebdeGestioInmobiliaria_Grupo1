import { z } from 'zod'

/** Documento de identidad opcional: cédula (10 dígitos) o RUC (13 dígitos). Vacío significa «sin dato». */
export const documentoOpcional = z.preprocess(
  (valor) => (valor === null || (typeof valor === 'string' && valor.trim() === '') ? undefined : valor),
  z
    .string()
    .trim()
    .regex(/^(\d{10}|\d{13})$/, 'Debe tener 10 dígitos si es cédula o 13 si es RUC')
    .optional(),
)
