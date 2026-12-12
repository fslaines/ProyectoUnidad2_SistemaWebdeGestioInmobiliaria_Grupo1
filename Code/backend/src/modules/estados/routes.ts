import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, listar } from './controller.js'

export const rutasEstados = Router()

// Administrar estados es parte de los catálogos (permiso «catalogos»). Leerlos para los
// formularios no necesita este permiso: llegan con GET /api/catalogos.
// No hay DELETE: un estado se desactiva, nunca se borra.
rutasEstados.use(requireAuth, requirePermiso('catalogos'))
rutasEstados.get('/', listar)
rutasEstados.post('/:ambito', crear)
rutasEstados.put('/:ambito/:codigo', editar)
