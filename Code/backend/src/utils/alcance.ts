import { z } from 'zod'
import { pool } from '../db.js'
import type { UsuarioJwt } from '../middlewares/auth.js'
import { ErrorHttp } from './ErrorHttp.js'

// Alcance por propietario: cada propietario consulta y opera solo sobre sus inmuebles.
// El administrador del sistema, el asistente y los roles creados por el administrador ven el portafolio completo,
// siempre sujetos además a la matriz de permisos (requirePermiso).

interface Consultor {
  query: typeof pool.query
}

// Id corto de la base: 3 letras + guion + correlativo de 4 o más dígitos (p. ej. PRO-0012).
export const idSchema = z.string().regex(/^[A-Z]{3}-\d{4,}$/, 'Identificador inválido')

/** Id del propietario al que se limita la sesión, o null si la sesión ve todo el portafolio. */
export function propietarioDeSesion(usuario: UsuarioJwt): string | null {
  return usuario.rol === 'propietario' ? usuario.id : null
}

/**
 * Agrega a `condiciones` el filtro «solo propiedades del propietario de la sesión» sobre la columna
 * indicada (p. ej. 'p.id' o 'c.propiedad_id'). Usa valores.length: llamarlo después de los demás filtros.
 */
export function filtrarPorPropietario(usuario: UsuarioJwt, columnaPropiedadId: string, condiciones: string[], valores: unknown[]) {
  const propietarioId = propietarioDeSesion(usuario)
  if (!propietarioId) return
  valores.push(propietarioId)
  condiciones.push(`${columnaPropiedadId} IN (SELECT id FROM propiedad WHERE propietario_id = $${valores.length})`)
}

/** Lanza 404 si la propiedad no existe o no pertenece al propietario de la sesión (no revela cuál de los dos). */
export async function asegurarAccesoPropiedad(usuario: UsuarioJwt, propiedadId: string, db: Consultor = pool) {
  const { rows } = await db.query('SELECT id, propietario_id, estado, tipo_renta, activa FROM propiedad WHERE id = $1', [propiedadId])
  const propiedad = rows[0] as { id: string; propietario_id: string; estado: string; tipo_renta: string | null; activa: boolean } | undefined
  const propietarioId = propietarioDeSesion(usuario)
  if (!propiedad || (propietarioId && propiedad.propietario_id !== propietarioId)) {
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
  const propietarioId = propietarioDeSesion(usuario)
  if (!propietarioId) return
  const { rows } = await pool.query(
    `SELECT p.propietario_id FROM ${tabla} t JOIN propiedad p ON p.id = t.propiedad_id WHERE t.id = $1`,
    [id],
  )
  if (!rows[0] || rows[0].propietario_id !== propietarioId) {
    throw new ErrorHttp(404, 'no_encontrado', TABLAS_CON_PROPIEDAD[tabla])
  }
}
