import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, listar } from './controller.js'

export const rutasUsuarios = Router()

rutasUsuarios.use(requireAuth, requirePermiso('usuarios'))
rutasUsuarios.get('/', listar)
rutasUsuarios.post('/', crear)
rutasUsuarios.put('/:id', editar)
