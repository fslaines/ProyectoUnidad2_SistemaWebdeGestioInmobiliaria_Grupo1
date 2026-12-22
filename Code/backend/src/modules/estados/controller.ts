import { envolverAsync } from '../../utils/envolverAsync.js'
import { ambitoSchema, crearEstadoSchema, editarEstadoSchema } from './schemas.js'
import { crearEstado, editarEstado, listarEstados } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  res.json(await listarEstados(req.usuario!))
})

export const crear = envolverAsync(async (req, res) => {
  const ambito = ambitoSchema.parse(req.params.ambito)
  const datos = crearEstadoSchema.parse(req.body)
  res.status(201).json(await crearEstado(ambito, datos))
})

export const editar = envolverAsync(async (req, res) => {
  const ambito = ambitoSchema.parse(req.params.ambito)
  const datos = editarEstadoSchema.parse(req.body)
  res.json(await editarEstado(ambito, String(req.params.codigo), datos, req.usuario!))
})
