import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requireAlgunPermiso, requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, historialModalidad, listar, modalidad, obtener, opciones } from './controller.js'

export const rutasPropiedades = Router()

// Se registra antes del permiso "propiedades": los módulos operativos solo necesitan id y nombre.
rutasPropiedades.get(
  '/opciones',
  requireAuth,
  requireAlgunPermiso(['propiedades', 'contratos', 'inventario', 'movimientos', 'informes', 'reportes', 'cierre']),
  opciones,
)

rutasPropiedades.use(requireAuth, requirePermiso('propiedades'))
rutasPropiedades.get('/', listar)
rutasPropiedades.post('/', crear)
rutasPropiedades.get('/:id', obtener)
rutasPropiedades.put('/:id', editar)
rutasPropiedades.get('/:id/modalidad', historialModalidad)
rutasPropiedades.patch('/:id/modalidad', modalidad)
