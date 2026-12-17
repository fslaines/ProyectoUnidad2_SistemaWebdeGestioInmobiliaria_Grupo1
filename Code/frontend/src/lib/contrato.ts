import { z } from 'zod'
import { errorDocumento } from './documento'
import { fecha } from './formato'

// Datos de un contrato sin la propiedad: los comparten «Nuevo contrato» (Contratos) y la opción
// «Agregar nuevo contrato» dentro de «Nueva propiedad» (Propiedades).

export type TipoContrato = 'arrendamiento' | 'administracion' | 'anticresis'

// '0' es una comisión del 0 % (válida); '' significa que todavía no se eligió.
export const PORCENTAJES_COMISION = ['0', '20', '25', '30'] as const

const camposContrato = {
  // '' mientras el usuario no elige (p. ej. tras cambiar a un tipo de renta incompatible).
  tipo: z.enum(['arrendamiento', 'administracion', 'anticresis'], { message: 'Elige el tipo de contrato' }),
  fecha_firma: z.string().min(1, 'Indica la fecha en que se firmó el contrato'),
  fecha_inicio: z.string().min(1, 'Indica desde qué día rige el contrato'),
  fecha_vencimiento: z.string().min(1, 'Indica hasta qué día rige el contrato'),
  garantia: z.coerce
    .number({ message: 'Escribe la garantía en números, por ejemplo 500 o 0' })
    .min(0, 'La garantía no puede ser negativa; escribe 0 si no hay')
    .default(0),
  porcentaje_comision: z.string().optional(),
  administrador_propiedad_id: z.string().optional(),
  dias_aviso: z.string().optional(),
  inquilino_nombre: z.string().optional(),
  inquilino_cedula: z.string().optional(),
  inquilino_telefono: z.string().optional(),
  inquilino_email: z.string().optional(),
}

type ReglasContrato = {
  tipo: string
  fecha_firma: string
  fecha_inicio: string
  fecha_vencimiento: string
  porcentaje_comision?: string
  administrador_propiedad_id?: string
  dias_aviso?: string
  inquilino_cedula?: string
}

function diaSiguiente(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10)
}

// Reglas entre campos (se aplican después de .extend, que zod no permite sobre esquemas ya refinados).
function conReglas<T extends z.ZodType<ReglasContrato>>(esquema: T) {
  return esquema.superRefine((d, ctx) => {
    if (d.fecha_firma && d.fecha_inicio && d.fecha_inicio < d.fecha_firma) {
      ctx.addIssue({
        code: 'custom',
        path: ['fecha_inicio'],
        message: `No puede ser anterior a la firma (${fecha(d.fecha_firma)}). Elige ese día o uno posterior.`,
      })
    }
    if (d.fecha_inicio && d.fecha_vencimiento && d.fecha_vencimiento <= d.fecha_inicio) {
      ctx.addIssue({
        code: 'custom',
        path: ['fecha_vencimiento'],
        message: `Debe ser posterior al inicio (${fecha(d.fecha_inicio)}). Elige el ${fecha(diaSiguiente(d.fecha_inicio))} o una fecha más adelante.`,
      })
    }
    if (d.tipo === 'administracion' && !d.porcentaje_comision) {
      ctx.addIssue({ code: 'custom', path: ['porcentaje_comision'], message: 'Elige el porcentaje de comisión; si no se cobra, elige 0 %.' })
    }
    if (d.tipo === 'administracion' && !d.administrador_propiedad_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['administrador_propiedad_id'],
        message: 'Elige quién administrará la propiedad o regístralo con «Registrar administrador de la propiedad».',
      })
    }
    // En administración el inquilino está oculto y no se envía: no debe bloquear el guardado.
    const errorCedula = d.tipo === 'administracion' ? undefined : errorDocumento(d.inquilino_cedula)
    if (errorCedula) ctx.addIssue({ code: 'custom', path: ['inquilino_cedula'], message: errorCedula })
    if (d.dias_aviso && (!/^\d+$/.test(d.dias_aviso))) {
      ctx.addIssue({ code: 'custom', path: ['dias_aviso'], message: 'Escribe un número entero de días, por ejemplo 30.' })
    }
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
  administrador_propiedad_id: '',
  dias_aviso: '',
  inquilino_nombre: '',
  inquilino_cedula: '',
  inquilino_telefono: '',
  inquilino_email: '',
}

/** Contrato ya registrado, con lo que hace falta para editarlo. */
export interface ContratoRegistrado {
  id: string
  propiedad_id: string
  tipo: TipoContrato
  fecha_firma: string
  fecha_inicio: string
  fecha_vencimiento: string
  garantia: string
  porcentaje_comision: string | null
  administrador_propiedad_id: string | null
  dias_aviso: number | null
  inquilino_nombre: string | null
  inquilino_cedula: string | null
  estado: 'vigente' | 'vencido' | 'terminado'
}

/** Valores del formulario para editar un contrato registrado. */
export function valoresDeContrato(contrato: ContratoRegistrado): DatosContratoEntrada {
  return {
    ...VALORES_INICIALES_CONTRATO,
    tipo: contrato.tipo,
    fecha_firma: contrato.fecha_firma.slice(0, 10),
    fecha_inicio: contrato.fecha_inicio.slice(0, 10),
    fecha_vencimiento: contrato.fecha_vencimiento.slice(0, 10),
    garantia: Number(contrato.garantia),
    porcentaje_comision: contrato.porcentaje_comision == null ? '' : String(Number(contrato.porcentaje_comision)),
    administrador_propiedad_id: contrato.administrador_propiedad_id ?? '',
    dias_aviso: contrato.dias_aviso == null ? '' : String(contrato.dias_aviso),
    inquilino_nombre: contrato.inquilino_nombre ?? '',
    inquilino_cedula: contrato.inquilino_cedula ?? '',
  }
}

/**
 * Tipos de contrato que admite una propiedad según su tipo de renta (mismas reglas que el backend):
 * - Anticresis no se elige como contrato: se registra con el tipo de renta «Anticresis» y el contrato
 *   queda fijo como anticresis (así lo guarda el modelo actual: contrato.tipo = 'anticresis').
 * - La renta Tradicional no admite Administración.
 */
export function reglasTipoContrato(tipoRenta: string | null | undefined): { fijo: TipoContrato | null; permitidos: TipoContrato[] } {
  if (tipoRenta === 'anticresis') return { fijo: 'anticresis', permitidos: ['anticresis'] }
  if (tipoRenta === 'tradicional') return { fijo: null, permitidos: ['arrendamiento'] }
  return { fijo: null, permitidos: ['arrendamiento', 'administracion'] }
}

/** Por qué el tipo elegido dejó de ser compatible (para pedir otro), o null si sigue siéndolo. */
export function motivoTipoIncompatible(tipo: string, tipoRenta: string | null | undefined) {
  if (!tipo || reglasTipoContrato(tipoRenta).permitidos.includes(tipo as TipoContrato)) return null
  if (tipo === 'administracion') return 'La renta tradicional no admite contratos de administración. Elige un tipo compatible, por ejemplo «Arrendamiento».'
  if (tipo === 'anticresis') return 'La anticresis se registra eligiendo «Anticresis» como tipo de renta. Elige un tipo de contrato compatible.'
  return 'Este tipo de contrato no aplica al tipo de renta elegido. Elige otro.'
}

// Cuerpo multipart que esperan POST y PUT /api/contratos (al editar, sin archivo se conserva el PDF guardado). Solo envía los campos que aplican al tipo:
// los datos ocultos (p. ej. comisión al cambiar a arrendamiento) se conservan en el formulario, no se envían.
// `confirmado`: quien registra ya revisó contra el PDF los datos que el servidor no encontró en él.
export function formDataContrato(datos: DatosContrato, propiedadId: string, archivo: File | null, confirmado = false) {
  const esAdministracion = datos.tipo === 'administracion'
  const soloAdministracion = new Set(['porcentaje_comision', 'administrador_propiedad_id'])
  const soloInquilino = new Set(['inquilino_nombre', 'inquilino_cedula', 'inquilino_telefono', 'inquilino_email'])

  const formData = new FormData()
  formData.append('propiedad_id', propiedadId)
  for (const [clave, valor] of Object.entries(datos)) {
    if (valor === undefined || valor === '') continue
    if (soloAdministracion.has(clave) && !esAdministracion) continue
    // La administración no lleva inquilino ni garantía.
    if ((soloInquilino.has(clave) || clave === 'garantia') && esAdministracion) continue
    formData.append(clave, String(valor))
  }
  if (confirmado) formData.append('confirmar_diferencias', 'true')
  if (archivo) formData.append('pdf', archivo)
  return formData
}
