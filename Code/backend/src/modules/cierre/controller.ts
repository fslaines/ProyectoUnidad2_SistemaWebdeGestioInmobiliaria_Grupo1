import { asegurarAccesoPropiedad } from '../../utils/alcance.js'
import { envolverAsync } from '../../utils/envolverAsync.js'
import { accionCierreSchema, filtrosCierreSchema } from './schemas.js'
import { cerrarMes, listarEstadoCierre, pasarARevision, reabrirMes } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosCierreSchema.parse(req.query)
  res.json(await listarEstadoCierre(filtros, req.usuario!))
})

export const revision = envolverAsync(async (req, res) => {
  const { mes } = accionCierreSchema.parse(req.body)
  await asegurarAccesoPropiedad(req.usuario!, String(req.params.propiedadId))
  res.json(await pasarARevision(String(req.params.propiedadId), mes))
})

export const cerrar = envolverAsync(async (req, res) => {
  const { mes } = accionCierreSchema.parse(req.body)
  await asegurarAccesoPropiedad(req.usuario!, String(req.params.propiedadId))
  res.json(await cerrarMes(String(req.params.propiedadId), mes, req.usuario!.id))
})

export const reabrir = envolverAsync(async (req, res) => {
  const { mes } = accionCierreSchema.parse(req.body)
  await asegurarAccesoPropiedad(req.usuario!, String(req.params.propiedadId))
  res.json(await reabrirMes(String(req.params.propiedadId), mes))
})
