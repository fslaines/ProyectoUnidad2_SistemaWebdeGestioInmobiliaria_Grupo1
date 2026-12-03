import { envolverAsync } from '../../utils/envolverAsync.js'
import { accionCierreSchema, filtrosCierreSchema } from './schemas.js'
import { cerrarMes, listarEstadoCierre, pasarARevision } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosCierreSchema.parse(req.query)
  res.json(await listarEstadoCierre(filtros))
})

export const revision = envolverAsync(async (req, res) => {
  const { mes } = accionCierreSchema.parse(req.body)
  res.json(await pasarARevision(String(req.params.propiedadId), mes))
})

export const cerrar = envolverAsync(async (req, res) => {
  const { mes } = accionCierreSchema.parse(req.body)
  res.json(await cerrarMes(String(req.params.propiedadId), mes, req.usuario!.id))
})
