import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { actualizar, listar } from './controller.js'

export const rutasRoles = Router()

rutasRoles.use(requireAuth, requirePermiso('usuarios'))
rutasRoles.get('/', listar)
rutasRoles.put('/:rol', actualizar)
