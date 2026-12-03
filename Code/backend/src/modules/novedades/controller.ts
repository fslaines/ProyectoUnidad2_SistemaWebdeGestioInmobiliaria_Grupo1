import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearNovedadSchema, filtrosNovedadSchema } from './schemas.js'
import { crearNovedad, listarNovedades } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosNovedadSchema.parse(req.query)
  res.json(await listarNovedades(filtros))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearNovedadSchema.parse(req.body)
  res.status(201).json(await crearNovedad(datos))
})
