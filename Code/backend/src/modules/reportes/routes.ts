import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { mensual } from './controller.js'

export const rutasReportes = Router()

rutasReportes.use(requireAuth, requirePermiso('reportes'))
rutasReportes.get('/mensual', mensual)
