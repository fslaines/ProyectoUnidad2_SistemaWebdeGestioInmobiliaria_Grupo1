import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, listar } from './controller.js'

export const rutasNovedades = Router()

rutasNovedades.use(requireAuth, requirePermiso('informes'))
rutasNovedades.get('/', listar)
rutasNovedades.post('/', crear)
