import { envolverAsync } from '../../utils/envolverAsync.js'
import { actualizarCuentaSchema, crearCuentaSchema, cuentaIdSchema } from './schemas.js'
import { actualizarEstadoCuenta, crearCuenta, listarCuentas } from './service.js'

export const listar = envolverAsync(async (_req, res) => {
  res.json(await listarCuentas())
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearCuentaSchema.parse(req.body)
  res.status(201).json(await crearCuenta(datos))
})

export const actualizarEstado = envolverAsync(async (req, res) => {
  const id = cuentaIdSchema.parse(String(req.params.id))
  const { activa } = actualizarCuentaSchema.parse(req.body)
  res.json(await actualizarEstadoCuenta(id, activa))
})
