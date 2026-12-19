import bcrypt from 'bcrypt'
import { pool } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearUsuarioInput, EditarUsuarioInput } from './schemas.js'

// nunca password_hash
const COLUMNAS_PUBLICAS = `id, nombre, email, rol, activo, creado_en,
  (SELECT r.etiqueta FROM permisos_rol r WHERE r.rol = usuario.rol) AS rol_nombre`

async function asegurarRol(rol: string) {
  const { rowCount } = await pool.query('SELECT 1 FROM permisos_rol WHERE rol = $1', [rol])
  if (!rowCount) throw new ErrorHttp(400, 'datos_invalidos', 'El rol elegido no existe', { rol: 'Elige un rol de la lista' })
}

export async function listarUsuarios() {
  const { rows } = await pool.query(`SELECT ${COLUMNAS_PUBLICAS} FROM usuario ORDER BY creado_en DESC`)
  return rows
}

export async function crearUsuario(datos: CrearUsuarioInput) {
  await asegurarRol(datos.rol)
  const hash = await bcrypt.hash(datos.clave, 10)
  const { rows } = await pool.query(
    `INSERT INTO usuario (nombre, email, password_hash, rol)
     VALUES ($1, $2, $3, $4)
     RETURNING ${COLUMNAS_PUBLICAS}`,
    [datos.nombre, datos.email, hash, datos.rol],
  )
  return rows[0]
}

async function esUltimoAdminActivo(id: string) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM usuario WHERE rol = 'administrador' AND activo = TRUE AND id <> $1`,
    [id],
  )
  return rows[0].total === 0
}

export async function editarUsuario(id: string, datos: EditarUsuarioInput) {
  const { rows: actuales } = await pool.query('SELECT rol, activo FROM usuario WHERE id = $1', [id])
  const actual = actuales[0]
  if (!actual) throw new ErrorHttp(404, 'no_encontrado', 'Usuario no encontrado')

  const vaADesactivar = datos.activo === false && actual.activo === true
  if (actual.rol === 'administrador' && vaADesactivar && (await esUltimoAdminActivo(id))) {
    throw new ErrorHttp(409, 'ultimo_admin', 'No se puede desactivar al último administrador activo')
  }

  if (datos.rol !== undefined) await asegurarRol(datos.rol)

  const sets: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (datos.nombre !== undefined) { sets.push(`nombre = $${i++}`); valores.push(datos.nombre) }
  if (datos.rol !== undefined) { sets.push(`rol = $${i++}`); valores.push(datos.rol) }
  if (datos.activo !== undefined) { sets.push(`activo = $${i++}`); valores.push(datos.activo) }
  if (datos.clave) { sets.push(`password_hash = $${i++}`); valores.push(await bcrypt.hash(datos.clave, 10)) }

  valores.push(id)
  const { rows } = await pool.query(
    `UPDATE usuario SET ${sets.join(', ')} WHERE id = $${i} RETURNING ${COLUMNAS_PUBLICAS}`,
    valores,
  )
  return rows[0]
}
