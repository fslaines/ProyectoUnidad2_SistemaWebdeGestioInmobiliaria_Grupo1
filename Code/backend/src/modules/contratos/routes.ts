import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { subirPdf } from '../../middlewares/upload.js'
import { alertas, crear, descargarPdf, listar, obtener, terminar } from './controller.js'

export const rutasContratos = Router()

rutasContratos.use(requireAuth, requirePermiso('contratos'))
rutasContratos.get('/', listar)
rutasContratos.post('/', subirPdf.single('pdf'), crear)
rutasContratos.get('/:id', obtener)
rutasContratos.get('/:id/pdf', descargarPdf)
rutasContratos.patch('/:id/terminar', terminar)

export const rutasAlertas = Router()
rutasAlertas.get('/contratos', requireAuth, requirePermiso('contratos'), alertas)
