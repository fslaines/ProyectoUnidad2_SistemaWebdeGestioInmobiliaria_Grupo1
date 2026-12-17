import { useEffect, useRef, useState } from 'react'
import type { FieldValues, Path, PathValue, UseFormReturn } from 'react-hook-form'
import { api } from '../api/cliente'
import { etiquetaCatalogo, type Catalogos } from './useCatalogos'
import { reglasTipoContrato, type TipoContrato } from '../lib/contrato'
import { fecha, mensajeError, moneda, porcentaje } from '../lib/formato'

/** Lo que el servidor reconoció en el PDF (POST /contratos/leer-pdf): solo trae los datos sin ambigüedad. */
interface DatosLeidos {
  propiedad_id?: string
  tipo?: TipoContrato
  fecha_firma?: string
  fecha_inicio?: string
  fecha_vencimiento?: string
  garantia?: number
  porcentaje_comision?: number
  administrador_propiedad_id?: string
  administrador_nombre?: string
  inquilino_nombre?: string
  inquilino_cedula?: string
  inmueble?: InmuebleLeido
}

export interface InmuebleLeido {
  nombre?: string
  predio?: string
  ubicacion?: string
  clasificacion?: string
  metros_cuadrados?: number
  infraestructura?: string
}

export interface PropiedadElegible {
  id: string
  nombre: string
  tipo_renta: string | null
}

export interface CambioPdf {
  etiqueta: string
  /** null: el campo estaba vacío. */
  antes: string | null
  ahora: string
}

export type LecturaPdf =
  | { estado: 'leyendo' }
  | { estado: 'leido'; cambios: CambioPdf[]; hayDatos: boolean; nota?: string }
  | { estado: 'ilegible' }
  | { estado: 'error'; mensaje: string }

interface Opciones<T extends FieldValues> {
  form: UseFormReturn<T>
  catalogos: Catalogos | null
  tipoRenta: string | null | undefined
  propietarioId: string | null
  /** Contrato ya registrado: ni la propiedad ni el tipo cambian. */
  edicion: boolean
  /** Solo si el formulario permite elegir la propiedad. */
  propiedades?: PropiedadElegible[]
  /** En «Nueva propiedad»: completa la ficha del inmueble y devuelve lo que cambió. */
  onInmueble?: (inmueble: InmuebleLeido) => CambioPdf[]
}

const palabras = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

/** «Pérez Juan» y «Juan Pérez» son la misma persona que «Juan Carlos Pérez» en el contrato: no se reemplaza. */
const mismoNombre = (escrito: string, leido: string) => palabras(escrito).every((p) => palabras(leido).includes(p))

/** Completa el formulario del contrato con los datos del PDF y recuerda qué cambió, para mostrarlo. */
export function useDatosPdf<T extends FieldValues>({ form, catalogos, tipoRenta, propietarioId, edicion, propiedades, onInmueble }: Opciones<T>) {
  const [lectura, setLectura] = useState<LecturaPdf | null>(null)
  // Si se elige otro archivo (o se cierra el formulario) mientras se lee, la respuesta anterior se descarta.
  const turno = useRef(0)
  useEffect(
    () => () => {
      turno.current++
    },
    [],
  )

  function aplicar(datos: DatosLeidos): LecturaPdf {
    const cambios: CambioPdf[] = []
    const cambiados: string[] = []
    const valor = (campo: string) => String(form.getValues(campo as Path<T>) ?? '')
    const poner = (campo: string, etiqueta: string, nuevo: string | number | undefined, mostrar: (v: string) => string = (v) => v) => {
      if (nuevo === undefined) return
      const actual = valor(campo)
      // La garantía empieza en 0: cuenta como vacía.
      const vacio = actual === '' || (campo === 'garantia' && Number(actual) === 0)
      const igual =
        campo === 'garantia' ? Number(actual) === nuevo : campo === 'inquilino_nombre' && !vacio ? mismoNombre(actual, String(nuevo)) : actual === String(nuevo)
      if (igual) return
      form.setValue(campo as Path<T>, nuevo as PathValue<T, Path<T>>, { shouldDirty: true })
      cambiados.push(campo)
      cambios.push({ etiqueta, antes: vacio ? null : mostrar(actual), ahora: mostrar(String(nuevo)) })
    }

    if (datos.inmueble && onInmueble) cambios.push(...onInmueble(datos.inmueble))

    let renta = tipoRenta
    if (propiedades && datos.propiedad_id) {
      const hallada = propiedades.find((p) => p.id === datos.propiedad_id)
      if (hallada) {
        poner('propiedad_id', 'Propiedad', hallada.id, (id) => propiedades.find((p) => p.id === id)?.nombre ?? id)
        renta = hallada.tipo_renta
      }
    }

    let nota: string | undefined
    const nombreTipo = (tipo: string) => etiquetaCatalogo(catalogos?.tipoContrato, tipo)
    if (datos.tipo && datos.tipo !== valor('tipo')) {
      if (!edicion && reglasTipoContrato(renta).permitidos.includes(datos.tipo)) poner('tipo', 'Tipo de contrato', datos.tipo, nombreTipo)
      else nota = `El PDF es de tipo «${nombreTipo(datos.tipo)}», distinto al de este formulario. Revisa que sea el contrato correcto.`
    }

    poner('fecha_firma', 'Fecha de firma', datos.fecha_firma, fecha)
    poner('fecha_inicio', 'Fecha de inicio', datos.fecha_inicio, fecha)
    poner('fecha_vencimiento', 'Fecha de vencimiento', datos.fecha_vencimiento, fecha)
    // Solo los campos visibles para el tipo de contrato.
    if (valor('tipo') === 'administracion') {
      poner('porcentaje_comision', 'Porcentaje de comisión', datos.porcentaje_comision === undefined ? undefined : String(datos.porcentaje_comision), (v) =>
        porcentaje(Number(v)),
      )
      const anterior = valor('administrador_propiedad_id')
      poner('administrador_propiedad_id', 'Administrador a cargo', datos.administrador_propiedad_id, (id) =>
        id === anterior ? 'otra persona' : (datos.administrador_nombre ?? id),
      )
    } else {
      poner('garantia', 'Garantía', datos.garantia, (v) => moneda(Number(v)))
      poner('inquilino_nombre', 'Nombre del inquilino', datos.inquilino_nombre)
      poner('inquilino_cedula', 'Cédula o RUC del inquilino', datos.inquilino_cedula)
    }

    // Quita los errores de lo corregido; las fechas se validan entre sí.
    if (cambiados.length) void form.trigger(cambiados as Path<T>[])
    return { estado: 'leido', cambios, nota, hayDatos: Object.entries(datos).some(([clave, v]) => clave !== 'inmueble' && v !== undefined) }
  }

  /** `origen`: el PDF elegido, o la ruta del que ya está guardado (al editar). */
  async function leer(origen: File | string) {
    const propio = ++turno.current
    setLectura({ estado: 'leyendo' })
    try {
      const archivo = typeof origen === 'string' ? (await api.get<Blob>(origen, { responseType: 'blob' })).data : origen
      const cuerpo = new FormData()
      const propiedadId = form.getValues('propiedad_id' as Path<T>) as string | undefined
      if (propiedadId) cuerpo.append('propiedad_id', propiedadId)
      if (propietarioId) cuerpo.append('propietario_id', propietarioId)
      cuerpo.append('pdf', archivo, 'contrato.pdf')
      const { data } = await api.post<{ legible: boolean; datos: DatosLeidos }>('/contratos/leer-pdf', cuerpo, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (propio !== turno.current) return
      setLectura(data.legible ? aplicar(data.datos) : { estado: 'ilegible' })
    } catch (error) {
      if (propio === turno.current) setLectura({ estado: 'error', mensaje: mensajeError(error, 'No se pudieron leer los datos del PDF.') })
    }
  }

  function descartar() {
    turno.current++
    setLectura(null)
  }

  return { lectura, leer, descartar }
}
