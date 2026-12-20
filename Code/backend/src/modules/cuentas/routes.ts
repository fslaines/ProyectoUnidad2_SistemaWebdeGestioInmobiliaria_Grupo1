import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requireRol } from '../../middlewares/permiso.js'
import { actualizarEstado, crear, listar } from './controller.js'

export const rutasCuentas = Router()

rutasCuentas.use(requireAuth, requireRol('administrador', 'Solo el administrador de plataforma puede gestionar cuentas'))
rutasCuentas.get('/', listar)
rutasCuentas.post('/', crear)
rutasCuentas.patch('/:id', actualizarEstado)
