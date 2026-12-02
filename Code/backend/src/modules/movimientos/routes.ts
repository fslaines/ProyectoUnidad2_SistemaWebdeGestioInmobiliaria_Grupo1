import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, listar, resumen } from './controller.js'

export const rutasMovimientos = Router()

rutasMovimientos.use(requireAuth, requirePermiso('movimientos'))
rutasMovimientos.get('/', listar)
rutasMovimientos.get('/resumen', resumen)
rutasMovimientos.post('/', crear)
rutasMovimientos.put('/:id', editar)
