import { z } from 'zod'

// Datos de un contrato sin la propiedad: los comparten «Nuevo contrato» (Contratos) y la opción
// «Agregar nuevo contrato» dentro de «Nueva propiedad» (Propiedades).
const camposContrato = {
  tipo: z.enum(['arrendamiento', 'administracion', 'anticresis']),
  fecha_firma: z.string().min(1, 'La fecha de firma es obligatoria'),
  fecha_inicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
  fecha_vencimiento: z.string().min(1, 'La fecha de vencimiento es obligatoria'),
  garantia: z.coerce.number({ message: 'Ingresa un número' }).min(0, 'No puede ser negativa').default(0),
  porcentaje_comision: z.string().optional(),
  dias_aviso: z.string().optional(),
  inquilino_nombre: z.string().optional(),
  inquilino_cedula: z.string().optional(),
  inquilino_telefono: z.string().optional(),
  inquilino_email: z.string().optional(),
}

type ReglasContrato = { tipo: string; fecha_inicio: string; fecha_vencimiento: string; porcentaje_comision?: string }

// Reglas entre campos (se aplican después de .extend, que zod no permite sobre esquemas ya refinados).
function conReglas<T extends z.ZodType<ReglasContrato>>(esquema: T) {
  return esquema
    .refine((d) => !d.fecha_inicio || !d.fecha_vencimiento || d.fecha_vencimiento > d.fecha_inicio, {
      message: 'Debe ser posterior a la fecha de inicio',
      path: ['fecha_vencimiento'],
    })
    .refine((d) => d.tipo !== 'administracion' || !!d.porcentaje_comision, {
      message: 'Selecciona el porcentaje de comisión',
      path: ['porcentaje_comision'],
    })
}

export const esquemaDatosContrato = conReglas(z.object(camposContrato))
export const esquemaContrato = conReglas(
  z.object({ propiedad_id: z.string().min(1, 'Selecciona una propiedad'), ...camposContrato }),
)

export type DatosContrato = z.output<typeof esquemaDatosContrato>
export type DatosContratoEntrada = z.input<typeof esquemaDatosContrato>

export const VALORES_INICIALES_CONTRATO: DatosContratoEntrada = {
  tipo: 'arrendamiento',
  fecha_firma: '',
  fecha_inicio: '',
  fecha_vencimiento: '',
  garantia: 0,
  porcentaje_comision: '',
  dias_aviso: '',
  inquilino_nombre: '',
  inquilino_cedula: '',
  inquilino_telefono: '',
  inquilino_email: '',
}

// Cuerpo multipart que espera POST /api/contratos.
export function formDataContrato(datos: DatosContrato, propiedadId: string, archivo: File) {
  const formData = new FormData()
  formData.append('propiedad_id', propiedadId)
  for (const [clave, valor] of Object.entries(datos)) {
    if (valor !== undefined && valor !== '') formData.append(clave, String(valor))
  }
  formData.append('pdf', archivo)
  return formData
}
