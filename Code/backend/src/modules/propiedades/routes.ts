import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requireAlgunPermiso, requirePermiso } from '../../middlewares/permiso.js'
import { crear, editar, historialModalidad, listar, modalidad, obtener, opciones, propietarios } from './controller.js'

export const rutasPropiedades = Router()

// Se registra antes del permiso "propiedades": los módulos operativos solo necesitan id y nombre.
rutasPropiedades.get(
  '/opciones',
  requireAuth,
  requireAlgunPermiso(['propiedades', 'contratos', 'inventario', 'movimientos', 'informes', 'reportes', 'cierre']),
  opciones,
)

rutasPropiedades.use(requireAuth, requirePermiso('propiedades'))
// Propietarios activos para el selector «Propietario» (un propietario solo se ve a sí mismo).
rutasPropiedades.get('/propietarios', propietarios)
rutasPropiedades.get('/', listar)
rutasPropiedades.post('/', crear)
rutasPropiedades.get('/:id', obtener)
rutasPropiedades.put('/:id', editar)
rutasPropiedades.get('/:id/modalidad', historialModalidad)
rutasPropiedades.patch('/:id/modalidad', modalidad)
