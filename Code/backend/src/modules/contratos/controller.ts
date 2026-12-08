import { envolverAsync } from '../../utils/envolverAsync.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { crearContratoSchema, filtrosContratoSchema } from './schemas.js'
import {
  crearContrato,
  listarAlertasContratos,
  listarContratos,
  obtenerContrato,
  obtenerRutaPdfContrato,
  terminarContrato,
} from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosContratoSchema.parse(req.query)
  res.json(await listarContratos(filtros, req.usuario!))
})

export const obtener = envolverAsync(async (req, res) => {
  res.json(await obtenerContrato(String(req.params.id), req.usuario!))
})

export const crear = envolverAsync(async (req, res) => {
  // Primero los datos (para señalar cada campo); el PDF se exige después.
  const datos = crearContratoSchema.parse(req.body)
  if (!req.file) {
    throw new ErrorHttp(415, 'archivo_invalido', 'Debes adjuntar el contrato en PDF (máx. 10 MB)', {
      pdf: 'Adjunta el contrato firmado en PDF (máx. 10 MB).',
    })
  }
  res.status(201).json(await crearContrato(datos, req.file.buffer, req.usuario!))
})

export const terminar = envolverAsync(async (req, res) => {
  res.json(await terminarContrato(String(req.params.id), req.usuario!))
})

export const descargarPdf = envolverAsync(async (req, res) => {
  const ruta = await obtenerRutaPdfContrato(String(req.params.id), req.usuario!)
  res.download(ruta)
})

export const alertas = envolverAsync(async (req, res) => {
  res.json(await listarAlertasContratos(req.usuario!))
})
