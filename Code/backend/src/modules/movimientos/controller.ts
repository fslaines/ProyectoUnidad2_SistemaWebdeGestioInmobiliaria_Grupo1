import { envolverAsync } from '../../utils/envolverAsync.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { crearMovimientoSchema, editarMovimientoSchema, filtrosMovimientoSchema } from './schemas.js'
import { crearMovimiento, editarMovimiento, listarMovimientos, obtenerResumenMes } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosMovimientoSchema.parse(req.query)
  res.json(await listarMovimientos(filtros))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearMovimientoSchema.parse(req.body)
  res.status(201).json(await crearMovimiento(datos, req.usuario!.id))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarMovimientoSchema.parse(req.body)
  res.json(await editarMovimiento(String(req.params.id), datos, req.usuario!.id))
})

export const resumen = envolverAsync(async (req, res) => {
  const { propiedad_id, mes } = req.query
  if (typeof propiedad_id !== 'string' || typeof mes !== 'string') {
    throw new ErrorHttp(400, 'datos_invalidos', 'propiedad_id y mes son obligatorios')
  }
  res.json(await obtenerResumenMes(propiedad_id, mes))
})
