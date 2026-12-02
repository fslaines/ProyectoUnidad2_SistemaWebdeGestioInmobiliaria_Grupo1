import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { acta, crear, editar, listar, valorTotal } from './controller.js'

export const rutasInventario = Router()

rutasInventario.use(requireAuth, requirePermiso('inventario'))
rutasInventario.get('/propiedad/:propiedadId', listar)
rutasInventario.post('/propiedad/:propiedadId', crear)
rutasInventario.get('/propiedad/:propiedadId/valor', valorTotal)
rutasInventario.get('/propiedad/:propiedadId/acta', acta)
rutasInventario.put('/:id', editar)
