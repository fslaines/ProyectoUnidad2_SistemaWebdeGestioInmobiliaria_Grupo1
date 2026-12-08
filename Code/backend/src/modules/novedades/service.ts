import { pool } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import type { CrearNovedadInput, FiltrosNovedadInput } from './schemas.js'

export async function listarNovedades(filtros: FiltrosNovedadInput, usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (filtros.propiedad_id) {
    condiciones.push(`propiedad_id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  filtrarPorPropietario(usuario, 'propiedad_id', condiciones, valores)
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''

  const { rows } = await pool.query(`SELECT * FROM novedad_mensual ${where} ORDER BY mes DESC`, valores)
  return rows
}

export async function crearNovedad(datos: CrearNovedadInput) {
  const mesFecha = `${datos.mes}-01`
  const { rows } = await pool.query(
    `INSERT INTO novedad_mensual (propiedad_id, bien_id, mes, tipo, descripcion, costo)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [datos.propiedad_id, datos.bien_id ?? null, mesFecha, datos.tipo, datos.descripcion, datos.costo],
  )
  return rows[0]
}
