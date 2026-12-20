import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { pool } from '../db.js'
import { ErrorHttp } from '../utils/ErrorHttp.js'
import { envolverAsync } from '../utils/envolverAsync.js'

export interface UsuarioJwt {
  id: string
  rol: string
  cuentaId: string | null
}

interface UsuarioConCuenta {
  id: string
  rol: string
  cuenta_id: string | number | null
  cuenta_propietario_id: string | null
  cuenta_activa: boolean | null
}

export function resolverCuentaId(usuario: UsuarioConCuenta): string | null {
  if (usuario.cuenta_id === null || !usuario.cuenta_activa) return null
  if (usuario.rol === 'administrador' && usuario.cuenta_propietario_id !== usuario.id) return null
  return String(usuario.cuenta_id)
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioJwt
    }
  }
}

export const requireAuth: RequestHandler = envolverAsync(async (req, _res, next) => {
  if (req.usuario) {
    next()
    return
  }

  const cabecera = req.headers.authorization

  if (!cabecera?.startsWith('Bearer ')) {
    throw new ErrorHttp(401, 'no_autenticado', 'Falta el token de autenticación')
  }

  let id: string
  try {
    const payload = jwt.verify(cabecera.slice(7), env.JWT_SECRET) as { sub?: unknown }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) throw new Error('subject_missing')
    id = payload.sub
  } catch {
    throw new ErrorHttp(401, 'token_invalido', 'El token es inválido o venció')
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.rol::text AS rol, u.activo, uc.cuenta_id, c.propietario_id AS cuenta_propietario_id,
            c.activa AS cuenta_activa
     FROM usuario u
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.id = $1`,
    [id],
  )
  const usuario = rows[0]
  if (!usuario || !usuario.activo) {
    throw new ErrorHttp(401, 'no_autenticado', 'La sesión ya no es válida')
  }
  if (usuario.rol !== 'administrador' && (!usuario.cuenta_id || !usuario.cuenta_activa)) {
    throw new ErrorHttp(403, 'cuenta_inactiva', 'La cuenta no tiene acceso activo')
  }

  req.usuario = {
    id: usuario.id as string,
    rol: usuario.rol as string,
    cuentaId: resolverCuentaId(usuario as UsuarioConCuenta),
  }
  next()
})
