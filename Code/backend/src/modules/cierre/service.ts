import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { FiltrosCierreInput } from './schemas.js'

export async function listarEstadoCierre(filtros: FiltrosCierreInput, usuario: UsuarioJwt) {
  const mesFecha = `${filtros.mes}-01`
  const condiciones = ['1=1']
  const valores: unknown[] = [mesFecha]
  let i = 2

  if (filtros.propiedad_id) {
    condiciones.push(`p.id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  filtrarPorPropietario(usuario, 'p.id', condiciones, valores)

  const { rows } = await pool.query(
    `SELECT p.id AS propiedad_id, p.nombre AS propiedad_nombre,
            COALESCE(c.estado, 'abierto') AS estado, c.cerrado_en, c.resumen,
            EXISTS (SELECT 1 FROM movimiento m
                    WHERE m.propiedad_id = p.id AND m.tipo = 'ingreso'
                      AND m.fecha >= $1::date AND m.fecha < $1::date + INTERVAL '1 month') AS tiene_ingresos,
            l.comision AS liquidacion_comision, l.recibido AS liquidacion_recibido, l.saldo AS liquidacion_saldo
     FROM propiedad p
     LEFT JOIN cierre_mes c ON c.propiedad_id = p.id AND c.mes = $1::date
     -- Liquidación con el administrador: misma vista que usa Informes (mismo saldo en ambas pantallas)
     LEFT JOIN LATERAL (
       SELECT SUM(comision) AS comision, SUM(recibido_administrador) AS recibido, SUM(saldo) AS saldo
       FROM vw_liquidacion_administracion v WHERE v.propiedad_id = p.id AND v.mes = $1::date
       HAVING COUNT(*) > 0
     ) l ON TRUE
     WHERE ${condiciones.join(' AND ')}
     ORDER BY p.nombre`,
    valores,
  )
  return rows
}

async function obtenerCierre(propiedadId: string, mesFecha: string, cliente: { query: typeof pool.query }) {
  const { rows } = await cliente.query('SELECT * FROM cierre_mes WHERE propiedad_id = $1 AND mes = $2', [
    propiedadId,
    mesFecha,
  ])
  return rows[0] as { id: string; estado: string } | undefined
}

export async function pasarARevision(propiedadId: string, mes: string) {
  const mesFecha = `${mes}-01`
  const existente = await obtenerCierre(propiedadId, mesFecha, pool)

  if (existente?.estado === 'cerrado') {
    throw new ErrorHttp(409, 'mes_cerrado', 'Este mes ya está cerrado')
  }
  if (existente) {
    const { rows } = await pool.query(`UPDATE cierre_mes SET estado = 'en_revision' WHERE id = $1 RETURNING *`, [
      existente.id,
    ])
    return rows[0]
  }
  const { rows } = await pool.query(
    `INSERT INTO cierre_mes (propiedad_id, mes, estado) VALUES ($1, $2, 'en_revision') RETURNING *`,
    [propiedadId, mesFecha],
  )
  return rows[0]
}

/**
 * Devuelve un mes cerrado a «en revisión» para corregirlo (la ruta lo reserva al administrador general).
 * Se conservan cerrado_en, ejecutado_por y resumen del último cierre hasta que se vuelva a cerrar.
 */
export async function reabrirMes(propiedadId: string, mes: string) {
  const { rows } = await pool.query(
    `UPDATE cierre_mes SET estado = 'en_revision' WHERE propiedad_id = $1 AND mes = $2 AND estado = 'cerrado' RETURNING *`,
    [propiedadId, `${mes}-01`],
  )
  if (!rows[0]) throw new ErrorHttp(409, 'mes_no_cerrado', 'Este mes no está cerrado')
  return rows[0]
}

export async function cerrarMes(propiedadId: string, mes: string, usuarioId: string) {
  const mesFecha = `${mes}-01`

  return withTransaction(async (cliente) => {
    const { rows: existentes } = await cliente.query(
      'SELECT * FROM cierre_mes WHERE propiedad_id = $1 AND mes = $2 FOR UPDATE',
      [propiedadId, mesFecha],
    )
    const existente = existentes[0]
    if (existente?.estado === 'cerrado') {
      throw new ErrorHttp(409, 'mes_cerrado', 'Este mes ya está cerrado')
    }

    const { rows: ingresos } = await cliente.query(
      `SELECT 1 FROM movimiento
       WHERE propiedad_id = $1 AND tipo = 'ingreso' AND fecha >= $2::date AND fecha < $2::date + INTERVAL '1 month'
       LIMIT 1`,
      [propiedadId, mesFecha],
    )
    if (!ingresos.length) {
      throw new ErrorHttp(422, 'mes_sin_ingresos', 'No se puede cerrar el mes sin ingresos: registra al menos uno y vuelve a intentarlo')
    }

    const { rows: resumenRows } = await cliente.query(
      `SELECT COALESCE(ingresos, 0) AS ingresos, COALESCE(egresos, 0) AS egresos,
              COALESCE(comision, 0) AS comision, COALESCE(utilidad_neta, 0) AS utilidad_neta
       FROM vw_resumen_mensual WHERE propiedad_id = $1 AND mes = $2`,
      [propiedadId, mesFecha],
    )
    const { rows: liq } = await cliente.query(
      `SELECT COALESCE(SUM(recibido_administrador), 0) AS recibido_administrador, COALESCE(SUM(saldo), 0) AS saldo_liquidacion
       FROM vw_liquidacion_administracion WHERE propiedad_id = $1 AND mes = $2`,
      [propiedadId, mesFecha],
    )
    const resumen = { ...(resumenRows[0] ?? { ingresos: 0, egresos: 0, comision: 0, utilidad_neta: 0 }), ...liq[0] }

    if (existente) {
      const { rows } = await cliente.query(
        `UPDATE cierre_mes SET estado = 'cerrado', cerrado_en = now(), ejecutado_por = $1, resumen = $2
         WHERE id = $3 RETURNING *`,
        [usuarioId, resumen, existente.id],
      )
      return rows[0]
    }

    const { rows } = await cliente.query(
      `INSERT INTO cierre_mes (propiedad_id, mes, estado, ejecutado_por, cerrado_en, resumen)
       VALUES ($1, $2, 'cerrado', $3, now(), $4)
       RETURNING *`,
      [propiedadId, mesFecha, usuarioId, resumen],
    )
    return rows[0]
  })
}
