import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { cerrar, listar, reabrir, revision } from './controller.js'

export const rutasCierre = Router()

rutasCierre.use(requireAuth, requirePermiso('cierre'))
rutasCierre.get('/', listar)
rutasCierre.patch('/:propiedadId/revision', revision)
rutasCierre.patch('/:propiedadId/cerrar', cerrar)
rutasCierre.patch('/:propiedadId/reabrir', reabrir)
