import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearAdministradorSchema, filtrosAdministradorSchema } from './schemas.js'
import { crearAdministrador, listarAdministradores } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const { propietario_id } = filtrosAdministradorSchema.parse(req.query)
  res.json(await listarAdministradores(req.usuario!, propietario_id))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearAdministradorSchema.parse(req.body)
  res.status(201).json(await crearAdministrador(datos, req.usuario!))
})
