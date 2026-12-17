import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { api } from '../api/cliente'
import {
  esquemaDatosContrato,
  formDataContrato,
  valoresDeContrato,
  VALORES_INICIALES_CONTRATO,
  type ContratoRegistrado,
  type DatosContrato,
  type DatosContratoEntrada,
} from '../lib/contrato'
import { camposError, mensajeError } from '../lib/formato'
import { faltaVerificarPdf, useConfirmacionPdf } from './useConfirmacionPdf'

/**
 * El contrato dentro de «Editar propiedad»: se edita uno de los no terminados o, si no hay ninguno, se registra.
 * `contratos` es null mientras se consultan.
 */
export function useContratoDePropiedad() {
  const [contratos, setContratos] = useState<ContratoRegistrado[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [activo, setActivo] = useState(false)
  // null: contrato nuevo.
  const [elegido, setElegido] = useState<ContratoRegistrado | null>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)
  const form = useForm<DatosContratoEntrada, unknown, DatosContrato>({
    resolver: zodResolver(esquemaDatosContrato),
    defaultValues: VALORES_INICIALES_CONTRATO,
    mode: 'onTouched',
  })
  const confirmacionPdf = useConfirmacionPdf(form.control, archivo)
  // Si se abre otra propiedad mientras se consulta, la respuesta anterior se descarta.
  const turno = useRef(0)

  function elegir(contrato: ContratoRegistrado | null) {
    setElegido(contrato)
    setArchivo(null)
    setErrorArchivo(null)
    confirmacionPdf.reiniciar()
    form.reset(contrato ? valoresDeContrato(contrato) : VALORES_INICIALES_CONTRATO)
  }

  async function cargar(propiedadId: string) {
    const propio = ++turno.current
    setContratos(null)
    setErrorCarga(null)
    setActivo(false)
    elegir(null)
    try {
      const { data } = await api.get<ContratoRegistrado[]>('/contratos', { params: { propiedad_id: propiedadId } })
      if (propio !== turno.current) return
      const editables = data.filter((c) => c.estado !== 'terminado')
      setContratos(editables)
      elegir(editables.find((c) => c.estado === 'vigente') ?? editables[0] ?? null)
    } catch (error) {
      if (propio === turno.current) setErrorCarga(mensajeError(error, 'No se pudo consultar el contrato de esta propiedad.'))
    }
  }

  /** Datos listos para enviar, o null si hay errores (quedan señalados junto a cada campo). */
  async function validar() {
    let datos: DatosContrato | null = null
    await form.handleSubmit((valores) => {
      datos = valores
    })()
    if (!elegido && !archivo) {
      setErrorArchivo('Adjunta el contrato firmado: pulsa «Elegir PDF» y selecciona el archivo.')
      return null
    }
    return datos as DatosContrato | null
  }

  /** Guarda el contrato. Devuelve null si salió bien, o el mensaje y los errores por campo del servidor. */
  async function guardar(propiedadId: string, datos: DatosContrato) {
    const cuerpo = formDataContrato(datos, propiedadId, archivo, confirmacionPdf.marcada)
    const opciones = { headers: { 'Content-Type': 'multipart/form-data' } }
    try {
      if (elegido) await api.put(`/contratos/${elegido.id}`, cuerpo, opciones)
      else await api.post('/contratos', cuerpo, opciones)
      return null
    } catch (error) {
      if (faltaVerificarPdf(error)) confirmacionPdf.pedir()
      const campos = camposError(error)
      for (const [campo, texto] of Object.entries(campos)) {
        if (campo === 'pdf') setErrorArchivo(texto)
        else if (campo in VALORES_INICIALES_CONTRATO) form.setError(campo as keyof DatosContratoEntrada, { type: 'server', message: texto })
      }
      return { mensaje: mensajeError(error, 'No se pudo guardar el contrato.'), campos }
    }
  }

  return {
    contratos,
    errorCarga,
    activo,
    setActivo,
    elegido,
    elegir,
    archivo,
    errorArchivo,
    onArchivo: (nuevo: File | null, problema: string | null) => {
      setArchivo(nuevo)
      setErrorArchivo(problema)
    },
    form,
    confirmacionPdf,
    cargar,
    validar,
    guardar,
  }
}
