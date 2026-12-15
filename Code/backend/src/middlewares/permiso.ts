import type { RequestHandler } from 'express'
import { obtenerPermisos, type Permisos } from '../modules/auth/permisosCache.js'
import { ErrorHttp } from '../utils/ErrorHttp.js'
import { envolverAsync } from '../utils/envolverAsync.js'

export function requirePermiso(clave: keyof Permisos): RequestHandler {
  return envolverAsync(async (req, _res, next) => {
    if (!req.usuario) throw new ErrorHttp(401, 'no_autenticado', 'Falta autenticación')
    const permisos = await obtenerPermisos(req.usuario.rol)
    if (!permisos[clave]) {
      throw new ErrorHttp(403, 'sin_permiso', `Tu rol no tiene permiso de "${clave}"`)
    }
    next()
  })
}

/** Para acciones reservadas a un rol concreto, sin importar la matriz de permisos. */
export function requireRol(rol: string, mensaje: string): RequestHandler {
  return (req, _res, next) => {
    next(req.usuario?.rol === rol ? undefined : new ErrorHttp(403, 'sin_permiso', mensaje))
  }
}

export function requireAlgunPermiso(claves: (keyof Permisos)[]): RequestHandler {
  return envolverAsync(async (req, _res, next) => {
    if (!req.usuario) throw new ErrorHttp(401, 'no_autenticado', 'Falta autenticación')
    const permisos = await obtenerPermisos(req.usuario.rol)
    if (!claves.some((clave) => permisos[clave])) {
      throw new ErrorHttp(403, 'sin_permiso', 'Tu rol no tiene ninguno de los permisos requeridos')
    }
    next()
  })
}
