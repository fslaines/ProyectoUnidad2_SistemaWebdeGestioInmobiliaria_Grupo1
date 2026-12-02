import { envolverAsync } from '../../utils/envolverAsync.js'
import { actualizarPermisosSchema, rolParamSchema } from './schemas.js'
import { actualizarPermisosRol, listarPermisosRol } from './service.js'

export const listar = envolverAsync(async (_req, res) => {
  res.json(await listarPermisosRol())
})

export const actualizar = envolverAsync(async (req, res) => {
  const rol = rolParamSchema.parse(req.params.rol)
  const cambios = actualizarPermisosSchema.parse(req.body)
  res.json(await actualizarPermisosRol(rol, cambios))
})
