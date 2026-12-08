import { pool } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { propietarioDeSesion } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearAdministradorInput } from './schemas.js'

// Administrador de la propiedad: la persona a cargo bajo un contrato de administración.
// Se registra en el directorio de un propietario y NO se crea como usuario del sistema
// (no recibe permisos). El propio dueño aparece siempre como opción para administrarla él mismo.

interface Consultor {
  query: typeof pool.query
}

const COLUMNAS = `a.id, COALESCE(u.nombre, a.nombre) AS nombre, a.cedula, a.telefono, a.email,
                  (a.usuario_id IS NOT NULL) AS es_propietario`

// El propietario de la sesión solo opera sobre su directorio; el resto de roles indica de qué dueño.
async function resolverPropietario(usuario: UsuarioJwt, solicitado: string | undefined) {
  const propio = propietarioDeSesion(usuario)
  if (propio) {
    if (solicitado && solicitado !== propio) {
      throw new ErrorHttp(403, 'propietario_ajeno', 'Solo puedes consultar los administradores de tus propiedades')
    }
    return propio
  }
  if (!solicitado) {
    throw new ErrorHttp(400, 'datos_invalidos', 'Primero elige el propietario del inmueble', {
      propietario_id: 'Primero elige el propietario del inmueble',
    })
  }
  const { rows } = await pool.query(`SELECT id FROM usuario WHERE id = $1 AND rol = 'propietario'`, [solicitado])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Propietario no encontrado')
  return solicitado
}

// Entrada del propio dueño en su directorio (idempotente).
async function asegurarEntradaPropietario(propietarioId: string, db: Consultor = pool) {
  await db.query(
    `INSERT INTO administrador_propiedad (propietario_id, usuario_id, nombre, email, registrado_por)
     SELECT id, id, nombre, email, id FROM usuario WHERE id = $1
     ON CONFLICT (propietario_id, usuario_id) DO NOTHING`,
    [propietarioId],
  )
}

export async function listarAdministradores(usuario: UsuarioJwt, propietarioSolicitado?: string) {
  const propietarioId = await resolverPropietario(usuario, propietarioSolicitado)
  await asegurarEntradaPropietario(propietarioId)
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS}
     FROM administrador_propiedad a
     LEFT JOIN usuario u ON u.id = a.usuario_id
     WHERE a.propietario_id = $1
     ORDER BY (a.usuario_id IS NOT NULL) DESC, nombre ASC`,
    [propietarioId],
  )
  return rows
}

export async function crearAdministrador(datos: CrearAdministradorInput, usuario: UsuarioJwt) {
  const propietarioId = await resolverPropietario(usuario, datos.propietario_id)
  try {
    const { rows } = await pool.query(
      `INSERT INTO administrador_propiedad (propietario_id, nombre, cedula, telefono, email, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, nombre, cedula, telefono, email, FALSE AS es_propietario`,
      [propietarioId, datos.nombre, datos.cedula ?? null, datos.telefono ?? null, datos.email ?? null, usuario.id],
    )
    return rows[0]
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new ErrorHttp(409, 'duplicado', 'Ya existe un administrador con esa cédula', {
        cedula: 'Ya registraste a alguien con esta cédula: búscalo en «Administrador a cargo».',
      })
    }
    throw error
  }
}

/** Valida que el administrador elegido pertenezca al directorio del dueño de la propiedad. */
export async function asegurarAdministradorDePropietario(administradorId: string, propietarioId: string, db: Consultor = pool) {
  const { rows } = await db.query('SELECT propietario_id FROM administrador_propiedad WHERE id = $1', [administradorId])
  if (!rows[0] || rows[0].propietario_id !== propietarioId) {
    throw new ErrorHttp(422, 'administrador_invalido', 'El administrador elegido no corresponde al propietario de esta propiedad', {
      administrador_propiedad_id: 'Elige un administrador de la lista o registra uno nuevo.',
    })
  }
}
