import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearUsuarioSchema, editarUsuarioSchema, listarUsuariosQuerySchema, permisosAsistenteSchema } from './schemas.js'
import {
  actualizarPermisosAsistente,
  crearUsuario,
  editarUsuario,
  listarUsuariosPaginados,
  obtenerPermisosAsistente,
} from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = listarUsuariosQuerySchema.parse(req.query)
  res.json(await listarUsuariosPaginados(req.usuario!, filtros))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearUsuarioSchema.parse(req.body)
  res.status(201).json(await crearUsuario(datos, req.usuario!))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarUsuarioSchema.parse(req.body)
  res.json(await editarUsuario(String(req.params.id), datos, req.usuario!))
})

export const listarPermisosAsistente = envolverAsync(async (req, res) => {
  res.json(await obtenerPermisosAsistente(String(req.params.id), req.usuario!))
})

export const actualizarPermisosDeAsistente = envolverAsync(async (req, res) => {
  const permisos = permisosAsistenteSchema.parse(req.body)
  res.json(await actualizarPermisosAsistente(String(req.params.id), permisos, req.usuario!))
})
