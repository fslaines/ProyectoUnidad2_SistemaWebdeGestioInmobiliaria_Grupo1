import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { obtener } from './controller.js'

export const rutasCatalogos = Router()

// Todos los roles autenticados leen los catálogos: los usan todos los formularios.
rutasCatalogos.get('/', requireAuth, obtener)
