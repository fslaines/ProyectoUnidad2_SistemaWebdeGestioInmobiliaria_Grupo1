import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearMovimientoInput, EditarMovimientoInput, FiltrosMovimientoInput } from './schemas.js'

export async function listarMovimientos(filtros: FiltrosMovimientoInput, usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (filtros.propiedad_id) {
    condiciones.push(`propiedad_id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  if (filtros.mes) {
    condiciones.push(`date_trunc('month', fecha)::date = $${i++}::date`)
    valores.push(`${filtros.mes}-01`)
  }
  filtrarPorPropietario(usuario, 'propiedad_id', condiciones, valores)

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  const { rows } = await pool.query(`SELECT * FROM movimiento ${where} ORDER BY fecha DESC`, valores)
  return rows
}

export async function crearMovimiento(datos: CrearMovimientoInput, usuarioId: string) {
  const { rows } = await pool.query(
    `INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [datos.propiedad_id, datos.tipo, datos.categoria, datos.fecha, datos.valor, datos.descripcion ?? null, usuarioId],
  )
  return rows[0]
}

export async function editarMovimiento(id: string, datos: EditarMovimientoInput, usuarioId: string) {
  return withTransaction(async (cliente) => {
    const { rows: actuales } = await cliente.query('SELECT valor FROM movimiento WHERE id = $1 FOR UPDATE', [id])
    if (!actuales[0]) throw new ErrorHttp(404, 'no_encontrado', 'Movimiento no encontrado')
    const valorAnterior = actuales[0].valor

    const { rows } = await cliente.query('UPDATE movimiento SET valor = $1 WHERE id = $2 RETURNING *', [
      datos.valor,
      id,
    ])

    // Historial del cambio en la misma transacción (tarea 2.4).
    await cliente.query(
      `INSERT INTO historial_movimiento (movimiento_id, valor_anterior, valor_nuevo, modificado_por)
       VALUES ($1, $2, $3, $4)`,
      [id, valorAnterior, datos.valor, usuarioId],
    )

    return rows[0]
  })
}

export async function obtenerResumenMes(propiedadId: string, mes: string) {
  const { rows } = await pool.query(
    `SELECT
       COALESCE(SUM(valor) FILTER (WHERE tipo = 'ingreso'), 0) AS ingresos,
       COALESCE(SUM(valor) FILTER (WHERE tipo = 'egreso'), 0) AS egresos
     FROM movimiento
     WHERE propiedad_id = $1 AND date_trunc('month', fecha)::date = $2::date`,
    [propiedadId, `${mes}-01`],
  )

  const ingresos = Number(rows[0].ingresos)
  const egresos = Number(rows[0].egresos)
  return { ingresos, egresos, saldo: ingresos - egresos }
}
