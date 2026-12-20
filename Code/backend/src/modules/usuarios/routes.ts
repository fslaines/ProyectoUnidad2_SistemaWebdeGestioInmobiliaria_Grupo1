import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { actualizarPermisosDeAsistente, crear, editar, listar, listarPermisosAsistente } from './controller.js'

export const rutasUsuarios = Router()

rutasUsuarios.use(requireAuth, requirePermiso('usuarios'))
rutasUsuarios.get('/', listar)
rutasUsuarios.post('/', crear)
rutasUsuarios.get('/:id/permisos', listarPermisosAsistente)
rutasUsuarios.put('/:id/permisos', actualizarPermisosDeAsistente)
rutasUsuarios.put('/:id', editar)
