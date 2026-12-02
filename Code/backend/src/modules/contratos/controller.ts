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
  res.json(await listarContratos(filtros))
})

export const obtener = envolverAsync(async (req, res) => {
  res.json(await obtenerContrato(String(req.params.id)))
})

export const crear = envolverAsync(async (req, res) => {
  if (!req.file) throw new ErrorHttp(415, 'archivo_invalido', 'Debes adjuntar el contrato en PDF (máx. 10 MB)')
  const datos = crearContratoSchema.parse(req.body)
  res.status(201).json(await crearContrato(datos, req.file.buffer, req.usuario!.id))
})

export const terminar = envolverAsync(async (req, res) => {
  res.json(await terminarContrato(String(req.params.id)))
})

export const descargarPdf = envolverAsync(async (req, res) => {
  const ruta = await obtenerRutaPdfContrato(String(req.params.id))
  res.download(ruta)
})

export const alertas = envolverAsync(async (_req, res) => {
  res.json(await listarAlertasContratos())
})
