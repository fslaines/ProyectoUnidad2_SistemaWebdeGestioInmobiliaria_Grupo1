import { invalidarPermisos } from '../auth/permisosCache.js'
import { pool } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { ActualizarPermisosInput, CrearRolInput } from './schemas.js'

const COLUMNAS_PERMISO = [
  'propiedades', 'contratos', 'inventario', 'movimientos',
  'informes', 'reportes', 'cierre', 'usuarios', 'catalogos',
] as const

export async function listarPermisosRol() {
  const { rows } = await pool.query('SELECT * FROM permisos_rol ORDER BY sistema DESC, etiqueta')
  return rows
}

// 'Contador Externo' → 'contador_externo'. El código queda fijo: lo guardan los usuarios y sus tokens.
function codigoRol(nombre: string) {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export async function crearRol({ nombre, permisos }: CrearRolInput) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO permisos_rol (rol, etiqueta, ${COLUMNAS_PERMISO.join(', ')})
       VALUES ($1, $2, ${COLUMNAS_PERMISO.map((_, i) => `$${i + 3}`).join(', ')})
       RETURNING *`,
      [codigoRol(nombre), nombre, ...COLUMNAS_PERMISO.map((columna) => permisos[columna] ?? false)],
    )
    return rows[0]
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      const mensaje = 'Ya existe un rol con ese nombre'
      throw new ErrorHttp(409, 'duplicado', mensaje, { nombre: mensaje })
    }
    throw error
  }
}

export async function actualizarPermisosRol(rol: string, cambios: ActualizarPermisosInput) {
  const sets: string[] = []
  const valores: unknown[] = []
  let i = 1

  for (const columna of COLUMNAS_PERMISO) {
    const valor = cambios[columna]
    if (valor !== undefined) {
      sets.push(`${columna} = $${i++}`)
      valores.push(valor)
    }
  }

  valores.push(rol)
  const { rows } = await pool.query(
    `UPDATE permisos_rol SET ${sets.join(', ')} WHERE rol = $${i} RETURNING *`,
    valores,
  )

  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Rol no encontrado')

  invalidarPermisos(rol)
  return rows[0]
}
