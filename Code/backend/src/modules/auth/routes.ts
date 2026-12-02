import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { login, yo } from './controller.js'

export const rutasAuth = Router()

rutasAuth.post('/login', login)
rutasAuth.get('/yo', requireAuth, yo)
