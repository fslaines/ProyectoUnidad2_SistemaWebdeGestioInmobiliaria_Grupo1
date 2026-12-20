import bcrypt from 'bcrypt'
import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { obtenerPermisos, type PermisosAsistente } from '../auth/permisosCache.js'
import { asegurarCuenta } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearUsuarioInput, EditarUsuarioInput, ListarUsuariosQuery, PermisosAsistenteInput } from './schemas.js'

// nunca password_hash
const COLUMNAS_PUBLICAS = `u.id, u.nombre, u.email, u.rol, u.activo, u.creado_en,
  (SELECT r.etiqueta FROM permisos_rol r WHERE r.rol = u.rol) AS rol_nombre`

async function asegurarRol(rol: string) {
  const { rowCount } = await pool.query('SELECT 1 FROM permisos_rol WHERE rol = $1', [rol])
  if (!rowCount) throw new ErrorHttp(400, 'datos_invalidos', 'El rol elegido no existe', { rol: 'Elige un rol de la lista' })
}

function esAdministradorPlataforma(usuario: UsuarioJwt) {
  return usuario.rol === 'administrador'
}

function validarRolDeCuenta(rol: string) {
  if (rol === 'administrador' || rol === 'propietario') {
    throw new ErrorHttp(403, 'rol_reservado', 'Ese rol solo se asigna al crear una cuenta de cliente o un administrador de plataforma')
  }
}

export async function listarUsuariosPaginados(usuario: UsuarioJwt, filtros: ListarUsuariosQuery) {
  const valores: unknown[] = []
  const condiciones: string[] = []
  if (!esAdministradorPlataforma(usuario)) {
    valores.push(asegurarCuenta(usuario))
    condiciones.push(`uc.cuenta_id = $${valores.length}`)
  }

  const busqueda = filtros.q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (busqueda) {
    valores.push(busqueda)
    condiciones.push(
      `strpos(
         translate(lower(concat_ws(' ', u.nombre, u.email, u.rol, pr.etiqueta, c.nombre, propietario.nombre)),
                   'áéíóúüñ', 'aeiouun'),
         $${valores.length}
       ) > 0`,
    )
  }

  const joins = `FROM usuario u
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     LEFT JOIN usuario propietario ON propietario.id = c.propietario_id
     LEFT JOIN permisos_rol pr ON pr.rol = u.rol`
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  const { rows: conteos } = await pool.query(
    `SELECT COUNT(DISTINCT u.id)::int AS total ${joins} ${where}`,
    valores,
  )
  const total = conteos[0].total as number
  const totalPaginas = Math.max(1, Math.ceil(total / filtros.por_pagina))
  const pagina = Math.min(filtros.pagina, totalPaginas)
  const desplazamiento = (pagina - 1) * filtros.por_pagina
  const valoresPaginados = [...valores, filtros.por_pagina, desplazamiento]
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_PUBLICAS}, uc.cuenta_id, c.nombre AS cuenta_nombre, c.activa AS cuenta_activa,
            c.propietario_id AS cuenta_propietario_id, propietario.nombre AS propietario_nombre
     ${joins}
     ${where}
     ORDER BY u.creado_en DESC, u.id DESC
     LIMIT $${valoresPaginados.length - 1} OFFSET $${valoresPaginados.length}`,
    valoresPaginados,
  )
  return {
    usuarios: rows,
    pagina,
    por_pagina: filtros.por_pagina,
    total,
    total_paginas: totalPaginas,
  }
}

export async function crearUsuario(datos: CrearUsuarioInput, actor: UsuarioJwt) {
  await asegurarRol(datos.rol)
  let cuentaId: string | null = null
  if (esAdministradorPlataforma(actor)) {
    if (datos.rol === 'propietario') {
      throw new ErrorHttp(400, 'datos_invalidos', 'Crea la cuenta para registrar a su propietario principal')
    }
    if (datos.rol !== 'administrador') {
      if (!datos.cuenta_id) {
        throw new ErrorHttp(400, 'datos_invalidos', 'Selecciona la cuenta a la que pertenecerá el usuario', {
          cuenta_id: 'Selecciona una cuenta',
        })
      }
      cuentaId = datos.cuenta_id
    } else if (datos.cuenta_id) {
      throw new ErrorHttp(400, 'datos_invalidos', 'Los administradores de plataforma no pertenecen a cuentas de clientes')
    }
  } else {
    cuentaId = asegurarCuenta(actor)
    if (datos.cuenta_id && datos.cuenta_id !== cuentaId) {
      throw new ErrorHttp(403, 'cuenta_ajena', 'No puedes crear usuarios en otra cuenta')
    }
    validarRolDeCuenta(datos.rol)
  }

  const hash = await bcrypt.hash(datos.clave, 10)
  try {
    return await withTransaction(async (cliente) => {
      if (cuentaId) {
        const { rows: cuentas } = await cliente.query('SELECT id FROM cuenta WHERE id = $1 AND activa = TRUE FOR SHARE', [cuentaId])
        if (!cuentas[0]) throw new ErrorHttp(404, 'cuenta_no_encontrada', 'La cuenta no existe o está inactiva')
      }
      const { rows } = await cliente.query(
        `INSERT INTO usuario (nombre, email, password_hash, rol)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [datos.nombre, datos.email, hash, datos.rol],
      )
      const id = rows[0].id as string
      if (datos.rol === 'administrador') {
        const nombreCuenta = `Cartera de plataforma - ${datos.nombre}`.slice(0, 120)
        const { rows: cuentas } = await cliente.query(
          `INSERT INTO cuenta (nombre, propietario_id)
           VALUES ($1, $2)
           RETURNING id`,
          [nombreCuenta, id],
        )
        cuentaId = String(cuentas[0].id)
        await cliente.query('INSERT INTO usuario_cuenta (usuario_id, cuenta_id) VALUES ($1, $2)', [id, cuentaId])
      } else if (cuentaId) {
        await cliente.query('INSERT INTO usuario_cuenta (usuario_id, cuenta_id) VALUES ($1, $2)', [id, cuentaId])
        const { rowCount } = await cliente.query(
          `INSERT INTO permisos_usuario (
             usuario_id, cuenta_id, propiedades, contratos, inventario, movimientos,
             informes, reportes, cierre, usuarios, actualizado_por
           )
           SELECT $1, $2, propiedades, contratos, inventario, movimientos,
                  informes, reportes, cierre, usuarios, NULL
           FROM permisos_rol
           WHERE rol = $3
           RETURNING usuario_id`,
          [id, cuentaId, datos.rol],
        )
        if (!rowCount) {
          throw new ErrorHttp(500, 'rol_sin_permisos', `El rol "${datos.rol}" no tiene permisos configurados`)
        }
      }
      const { rows: usuarios } = await cliente.query(
        `SELECT ${COLUMNAS_PUBLICAS}, uc.cuenta_id, c.nombre AS cuenta_nombre
         FROM usuario u
         LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
         LEFT JOIN cuenta c ON c.id = uc.cuenta_id
         WHERE u.id = $1`,
        [id],
      )
      return usuarios[0]
    })
  } catch (error) {
    const codigo = (error as { code?: string }).code
    const restriccion = (error as { constraint?: string }).constraint
    if (codigo === '23505' && restriccion === 'usuario_email_key') {
      throw new ErrorHttp(409, 'duplicado', 'Ya existe un usuario con ese correo', {
        email: 'Ya existe un usuario con este correo.',
      })
    }
    throw error
  }
}

async function esUltimoAdminActivo(id: string) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM usuario WHERE rol = 'administrador' AND activo = TRUE AND id <> $1`,
    [id],
  )
  return rows[0].total === 0
}

export async function editarUsuario(id: string, datos: EditarUsuarioInput, actor: UsuarioJwt) {
  const valoresActuales: unknown[] = [id]
  const filtroCuenta = esAdministradorPlataforma(actor) ? '' : 'AND uc.cuenta_id = $2'
  if (!esAdministradorPlataforma(actor)) valoresActuales.push(asegurarCuenta(actor))
  const { rows: actuales } = await pool.query(
    `SELECT u.rol, u.activo, uc.cuenta_id, c.propietario_id
     FROM usuario u
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.id = $1 ${filtroCuenta}`,
    valoresActuales,
  )
  const actual = actuales[0]
  if (!actual) throw new ErrorHttp(404, 'no_encontrado', 'Usuario no encontrado')

  if (!esAdministradorPlataforma(actor) && (datos.rol === 'administrador' || datos.rol === 'propietario')) {
    validarRolDeCuenta(datos.rol)
  }
  if (
    datos.rol !== undefined &&
    ((actual.rol === 'administrador') !== (datos.rol === 'administrador') ||
      (actual.rol === 'propietario') !== (datos.rol === 'propietario'))
  ) {
    throw new ErrorHttp(403, 'rol_reservado', 'No se puede cambiar entre un administrador, un propietario principal y un usuario interno')
  }
  if (actual.propietario_id === id && datos.activo === false) {
    throw new ErrorHttp(409, 'propietario_principal', 'Desactiva la cuenta completa para bloquear a su propietario principal')
  }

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
    `UPDATE usuario SET ${sets.join(', ')} WHERE id = $${i} RETURNING id`,
    valores,
  )
  const { rows: usuario } = await pool.query(
    `SELECT ${COLUMNAS_PUBLICAS}, uc.cuenta_id, c.nombre AS cuenta_nombre
     FROM usuario u
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.id = $1`,
    [rows[0].id],
  )
  return usuario[0]
}

async function asegurarAsistenteDelPropietario(id: string, actor: UsuarioJwt) {
  const cuentaId = asegurarCuenta(actor)
  const { rows } = await pool.query(
    `SELECT u.id, u.rol, c.propietario_id
     FROM usuario u
     JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.id = $1 AND uc.cuenta_id = $2`,
    [id, cuentaId],
  )
  const asistente = rows[0]
  if (!asistente) throw new ErrorHttp(404, 'no_encontrado', 'Asistente no encontrado')
  if (asistente.propietario_id !== actor.id || asistente.rol === 'administrador' || asistente.rol === 'propietario') {
    throw new ErrorHttp(403, 'sin_permiso', 'Solo el propietario principal de la cuenta puede administrar permisos de sus asistentes')
  }
  return { cuentaId, asistente }
}

export async function obtenerPermisosAsistente(id: string, actor: UsuarioJwt): Promise<PermisosAsistente> {
  const { asistente } = await asegurarAsistenteDelPropietario(id, actor)
  const permisos = await obtenerPermisos(asistente.rol, id)
  return {
    propiedades: permisos.propiedades,
    contratos: permisos.contratos,
    inventario: permisos.inventario,
    movimientos: permisos.movimientos,
    informes: permisos.informes,
    reportes: permisos.reportes,
    cierre: permisos.cierre,
    usuarios: permisos.usuarios,
  }
}

export async function actualizarPermisosAsistente(
  id: string,
  permisos: PermisosAsistenteInput,
  actor: UsuarioJwt,
): Promise<PermisosAsistente> {
  const { cuentaId } = await asegurarAsistenteDelPropietario(id, actor)
  const { rows } = await pool.query(
    `INSERT INTO permisos_usuario (
       usuario_id, cuenta_id, propiedades, contratos, inventario, movimientos,
       informes, reportes, cierre, usuarios, actualizado_por
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (usuario_id) DO UPDATE SET
       propiedades = EXCLUDED.propiedades,
       contratos = EXCLUDED.contratos,
       inventario = EXCLUDED.inventario,
       movimientos = EXCLUDED.movimientos,
       informes = EXCLUDED.informes,
       reportes = EXCLUDED.reportes,
       cierre = EXCLUDED.cierre,
       usuarios = EXCLUDED.usuarios,
       actualizado_por = EXCLUDED.actualizado_por,
       actualizado_en = now()
     WHERE permisos_usuario.cuenta_id = EXCLUDED.cuenta_id
     RETURNING usuario_id`,
    [
      id,
      cuentaId,
      permisos.propiedades,
      permisos.contratos,
      permisos.inventario,
      permisos.movimientos,
      permisos.informes,
      permisos.reportes,
      permisos.cierre,
      permisos.usuarios,
      actor.id,
    ],
  )
  if (!rows[0]) throw new ErrorHttp(409, 'cuenta_ajena', 'El asistente ya no pertenece a esta cuenta')
  return obtenerPermisosAsistente(id, actor)
}
