import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { crear, listar } from './controller.js'

// Directorio de administradores de propiedades: se usa al registrar contratos de administración.
export const rutasAdministradores = Router()

rutasAdministradores.use(requireAuth, requirePermiso('contratos'))
rutasAdministradores.get('/', listar)
rutasAdministradores.post('/', crear)
