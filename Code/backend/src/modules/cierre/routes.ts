import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso, requireRol } from '../../middlewares/permiso.js'
import { cerrar, listar, reabrir, revision } from './controller.js'

export const rutasCierre = Router()

rutasCierre.use(requireAuth, requirePermiso('cierre'))
rutasCierre.get('/', listar)
rutasCierre.patch('/:propiedadId/revision', revision)
rutasCierre.patch('/:propiedadId/cerrar', cerrar)
rutasCierre.patch(
  '/:propiedadId/reabrir',
  requireRol('administrador', 'Solo el administrador general puede reabrir un mes cerrado'),
  reabrir,
)
