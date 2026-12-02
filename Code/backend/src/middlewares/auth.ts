import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { ErrorHttp } from '../utils/ErrorHttp.js'

export interface UsuarioJwt {
  id: string
  rol: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioJwt
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const cabecera = req.headers.authorization

  if (!cabecera?.startsWith('Bearer ')) {
    next(new ErrorHttp(401, 'no_autenticado', 'Falta el token de autenticación'))
    return
  }

  try {
    const payload = jwt.verify(cabecera.slice(7), env.JWT_SECRET) as { sub: string; rol: string }
    req.usuario = { id: payload.sub, rol: payload.rol }
    next()
  } catch {
    next(new ErrorHttp(401, 'token_invalido', 'El token es inválido o venció'))
  }
}
