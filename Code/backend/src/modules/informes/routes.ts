import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { requirePermiso } from '../../middlewares/permiso.js'
import { subirPdf } from '../../middlewares/upload.js'
import { crear, descargarPdf, listar } from './controller.js'

export const rutasInformes = Router()

rutasInformes.use(requireAuth, requirePermiso('informes'))
rutasInformes.get('/', listar)
rutasInformes.post('/', subirPdf.single('pdf'), crear)
rutasInformes.get('/:id/pdf', descargarPdf)
