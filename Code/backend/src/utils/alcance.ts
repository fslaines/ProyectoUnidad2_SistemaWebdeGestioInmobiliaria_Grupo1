import { z } from 'zod'
import { pool } from '../db.js'
import type { UsuarioJwt } from '../middlewares/auth.js'
import { ErrorHttp } from './ErrorHttp.js'

// Cada operación de cartera se limita a la cuenta validada para la sesión.

interface Consultor {
  query: typeof pool.query
}

// Id corto de la base: 3 letras + guion + correlativo de 4 o más dígitos (p. ej. PRO-0012).
export const idSchema = z.string().regex(/^[A-Z]{3}-\d{4,}$/, 'Identificador inválido')

export function asegurarCuenta(usuario: UsuarioJwt) {
  if (!usuario.cuentaId) {
    throw new ErrorHttp(403, 'sin_permiso', 'Esta función requiere pertenecer a una cuenta')
  }
  return usuario.cuentaId
}

export async function obtenerPropietarioDeCuenta(usuario: UsuarioJwt, db: Consultor = pool) {
  const cuentaId = asegurarCuenta(usuario)
  const { rows } = await db.query('SELECT propietario_id FROM cuenta WHERE id = $1 AND activa = TRUE', [cuentaId])
  if (!rows[0]) throw new ErrorHttp(403, 'cuenta_inactiva', 'La cuenta no tiene acceso activo')
  return rows[0].propietario_id as string
}

/**
 * Agrega a `condiciones` el filtro «solo propiedades de la cuenta de la sesión» sobre la columna
 * indicada (p. ej. 'p.id' o 'c.propiedad_id'). Usa valores.length: llamarlo después de los demás filtros.
 */
export function filtrarPorCuenta(usuario: UsuarioJwt, columnaPropiedadId: string, condiciones: string[], valores: unknown[]) {
  const cuentaId = asegurarCuenta(usuario)
  valores.push(cuentaId)
  condiciones.push(`${columnaPropiedadId} IN (SELECT id FROM propiedad WHERE cuenta_id = $${valores.length})`)
}

/** Lanza 404 si la propiedad no existe o pertenece a otra cuenta (no revela cuál de los dos). */
export async function asegurarAccesoPropiedad(usuario: UsuarioJwt, propiedadId: string, db: Consultor = pool) {
  const cuentaId = asegurarCuenta(usuario)
  const { rows } = await db.query(
    'SELECT id, cuenta_id, propietario_id, estado, tipo_renta, activa FROM propiedad WHERE id = $1',
    [propiedadId],
  )
  const propiedad = rows[0] as {
    id: string
    cuenta_id: string
    propietario_id: string
    estado: string
    tipo_renta: string | null
    activa: boolean
  } | undefined
  if (!propiedad || String(propiedad.cuenta_id) !== cuentaId) {
    throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')
  }
  return propiedad
}

/** Como asegurarAccesoPropiedad, y además 409 si la propiedad está inactiva (no admite registros nuevos). */
export async function asegurarPropiedadActiva(usuario: UsuarioJwt, propiedadId: string, db: Consultor = pool) {
  const propiedad = await asegurarAccesoPropiedad(usuario, propiedadId, db)
  if (!propiedad.activa) {
    const mensaje = 'La propiedad está inactiva: actívala en «Propiedades» para registrar algo nuevo en ella'
    throw new ErrorHttp(409, 'propiedad_inactiva', mensaje, { propiedad_id: mensaje })
  }
  return propiedad
}

const TABLAS_CON_PROPIEDAD = {
  contrato: 'Contrato no encontrado',
  bien_inventario: 'Bien no encontrado',
  movimiento: 'Movimiento no encontrado',
  informe_mensual: 'Informe no encontrado',
} as const

/** Para registros que cuelgan de una propiedad: 404 si son de otro propietario. */
export async function asegurarAccesoRegistro(usuario: UsuarioJwt, tabla: keyof typeof TABLAS_CON_PROPIEDAD, id: string) {
  const cuentaId = asegurarCuenta(usuario)
  const { rows } = await pool.query(
    `SELECT p.cuenta_id FROM ${tabla} t JOIN propiedad p ON p.id = t.propiedad_id WHERE t.id = $1`,
    [id],
  )
  if (!rows[0] || String(rows[0].cuenta_id) !== cuentaId) {
    throw new ErrorHttp(404, 'no_encontrado', TABLAS_CON_PROPIEDAD[tabla])
  }
}
