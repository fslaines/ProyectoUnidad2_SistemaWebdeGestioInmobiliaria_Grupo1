import { envolverAsync } from '../../utils/envolverAsync.js'
import { actualizarPermisosSchema, crearRolSchema, rolSchema } from './schemas.js'
import { actualizarPermisosRol, crearRol, listarPermisosRol } from './service.js'

export const listar = envolverAsync(async (_req, res) => {
  res.json(await listarPermisosRol())
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearRolSchema.parse(req.body)
  res.status(201).json(await crearRol(datos))
})

export const actualizar = envolverAsync(async (req, res) => {
  const rol = rolSchema.parse(req.params.rol)
  const cambios = actualizarPermisosSchema.parse(req.body)
  res.json(await actualizarPermisosRol(rol, cambios))
})
