import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, historialModalidad, listar, modalidad, obtener } from './controller.js'

export const rutasPropiedades = Router()

rutasPropiedades.use(requireAuth, requirePermiso('propiedades'))
rutasPropiedades.get('/', listar)
rutasPropiedades.post('/', crear)
rutasPropiedades.get('/:id', obtener)
rutasPropiedades.put('/:id', editar)
rutasPropiedades.get('/:id/modalidad', historialModalidad)
rutasPropiedades.patch('/:id/modalidad', modalidad)
