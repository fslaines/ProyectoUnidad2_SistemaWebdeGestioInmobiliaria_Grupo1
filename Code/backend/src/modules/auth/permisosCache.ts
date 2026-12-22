import { pool } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'

export interface Permisos {
  propiedades: boolean
  contratos: boolean
  inventario: boolean
  movimientos: boolean
  informes: boolean
  reportes: boolean
  cierre: boolean
  usuarios: boolean
  catalogos: boolean
}

export type PermisosAsistente = Omit<Permisos, 'catalogos'>

const TTL_MS = 5 * 60 * 1000
const cache = new Map<string, { permisos: Permisos; expiraEn: number }>()

export function resolverPermisos(
  rol: string,
  permisosRol: Permisos,
  permisosUsuario: PermisosAsistente | null,
): Permisos {
  if (rol === 'administrador') return permisosRol
  return { ...(permisosUsuario ?? permisosRol), catalogos: false }
}

async function obtenerPermisosRol(rol: string): Promise<Permisos> {
  const entrada = cache.get(rol)
  if (entrada && entrada.expiraEn > Date.now()) {
    return entrada.permisos
  }

  const { rows } = await pool.query(
    `SELECT propiedades, contratos, inventario, movimientos, informes, reportes, cierre, usuarios, catalogos
     FROM permisos_rol WHERE rol = $1`,
    [rol],
  )

  if (!rows[0]) {
    throw new ErrorHttp(500, 'rol_sin_permisos', `El rol "${rol}" no tiene permisos configurados`)
  }

  const permisos = rows[0] as Permisos
  cache.set(rol, { permisos, expiraEn: Date.now() + TTL_MS })
  return permisos
}

export async function obtenerPermisos(rol: string, usuarioId: string): Promise<Permisos> {
  const permisosRol = await obtenerPermisosRol(rol)
  if (rol === 'administrador' || rol === 'propietario') {
    return resolverPermisos(rol, permisosRol, null)
  }

  const { rows } = await pool.query(
    `SELECT propiedades, contratos, inventario, movimientos, informes, reportes, cierre, usuarios
     FROM permisos_usuario WHERE usuario_id = $1`,
    [usuarioId],
  )
  if (!rows[0]) {
    throw new ErrorHttp(500, 'permisos_usuario_sin_configuracion', `El usuario "${usuarioId}" no tiene permisos inicializados`)
  }

  return resolverPermisos(rol, permisosRol, rows[0] as PermisosAsistente)
}

export function invalidarPermisos(rol: string) {
  cache.delete(rol)
}
