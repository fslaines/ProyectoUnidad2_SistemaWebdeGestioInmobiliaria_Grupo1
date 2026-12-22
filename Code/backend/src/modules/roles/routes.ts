import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso, requireRol } from '../../middlewares/permiso.js'
import { actualizar, crear, listar } from './controller.js'

export const rutasRoles = Router()

rutasRoles.use(requireAuth, requirePermiso('usuarios'))
rutasRoles.get('/', listar)
rutasRoles.post('/', requireRol('administrador', 'Solo el administrador puede crear roles'), crear)
rutasRoles.put('/:rol', requireRol('administrador', 'Solo el administrador de plataforma puede cambiar permisos'), actualizar)
