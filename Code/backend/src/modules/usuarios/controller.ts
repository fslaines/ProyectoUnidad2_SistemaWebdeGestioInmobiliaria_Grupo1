import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearUsuarioSchema, editarUsuarioSchema } from './schemas.js'
import { crearUsuario, editarUsuario, listarUsuarios } from './service.js'

export const listar = envolverAsync(async (_req, res) => {
  res.json(await listarUsuarios())
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearUsuarioSchema.parse(req.body)
  res.status(201).json(await crearUsuario(datos))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarUsuarioSchema.parse(req.body)
  res.json(await editarUsuario(String(req.params.id), datos))
})
