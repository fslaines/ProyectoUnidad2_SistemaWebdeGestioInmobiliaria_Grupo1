import bcrypt from 'bcrypt'
import { pool, withTransaction } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearCuentaInput } from './schemas.js'

export async function listarCuentas() {
  const { rows } = await pool.query(
    `SELECT c.id, c.nombre, c.activa, c.creado_en,
            u.id AS propietario_id, u.nombre AS propietario_nombre, u.email AS propietario_email,
            u.rol::text AS propietario_rol,
            COUNT(uc.usuario_id)::int AS usuarios
     FROM cuenta c
     JOIN usuario u ON u.id = c.propietario_id
     LEFT JOIN usuario_cuenta uc ON uc.cuenta_id = c.id
     GROUP BY c.id, u.id
     ORDER BY c.creado_en DESC`,
  )
  return rows
}

export async function crearCuenta(datos: CrearCuentaInput) {
  const passwordHash = await bcrypt.hash(datos.propietario_clave, 10)
  const nombreCuenta = datos.nombre ?? `Cuenta de ${datos.propietario_nombre}`.slice(0, 120)

  try {
    return await withTransaction(async (cliente) => {
      const { rows: usuarios } = await cliente.query(
        `INSERT INTO usuario (nombre, email, password_hash, rol)
         VALUES ($1, $2, $3, 'propietario')
         RETURNING id, nombre, email`,
        [datos.propietario_nombre, datos.propietario_email, passwordHash],
      )
      const propietario = usuarios[0]
      const { rows: cuentas } = await cliente.query(
        `INSERT INTO cuenta (nombre, propietario_id)
         VALUES ($1, $2)
         RETURNING id, nombre, activa, creado_en`,
        [nombreCuenta, propietario.id],
      )
      const cuenta = cuentas[0]
      await cliente.query(
        'INSERT INTO usuario_cuenta (usuario_id, cuenta_id) VALUES ($1, $2)',
        [propietario.id, cuenta.id],
      )
      return { ...cuenta, propietario_id: propietario.id, propietario_nombre: propietario.nombre, propietario_email: propietario.email, usuarios: 1 }
    })
  } catch (error) {
    const codigo = (error as { code?: string }).code
    const restriccion = (error as { constraint?: string }).constraint
    if (codigo === '23505' && restriccion === 'usuario_email_key') {
      throw new ErrorHttp(409, 'duplicado', 'Ya existe un usuario con ese correo', {
        propietario_email: 'Ya existe una cuenta de usuario con este correo.',
      })
    }
    throw error
  }
}

export async function actualizarEstadoCuenta(id: string, activa: boolean) {
  const { rows } = await pool.query(
    'UPDATE cuenta SET activa = $1 WHERE id = $2 RETURNING id, nombre, activa, creado_en',
    [activa, id],
  )
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Cuenta no encontrada')
  return rows[0]
}
