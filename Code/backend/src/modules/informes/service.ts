import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import { guardarPdf, rutaCompleta } from '../../utils/archivosPdf.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { obtenerDepositosDirectos, obtenerLiquidacion } from '../liquidacion/service.js'
import type { CrearInformeInput, FiltrosInformeInput, ReservaInput } from './schemas.js'

export async function listarInformes(filtros: FiltrosInformeInput, usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (filtros.propiedad_id) {
    condiciones.push(`i.propiedad_id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  filtrarPorPropietario(usuario, 'i.propiedad_id', condiciones, valores)
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''

  const { rows } = await pool.query(
    `SELECT i.*, p.nombre AS propiedad_nombre,
            (SELECT COUNT(*)::int FROM reserva_informe r WHERE r.informe_id = i.id) AS reservas,
            l.recibido_administrador, l.saldo
     FROM informe_mensual i
     JOIN propiedad p ON p.id = i.propiedad_id
     LEFT JOIN vw_liquidacion_administracion l ON l.informe_id = i.id
     ${where}
     ORDER BY i.mes DESC`,
    valores,
  )
  return rows
}

// Contrato de administración del mes del informe (vigente en algún día del mes, no terminado).
async function obtenerContratoAdministracionDelMes(propiedadId: string, mes: string) {
  const { rows } = await pool.query(
    `SELECT * FROM contrato
     WHERE propiedad_id = $1 AND tipo = 'administracion' AND estado <> 'terminado'
       AND fecha_inicio < ($2::date + INTERVAL '1 month') AND fecha_vencimiento >= $2::date
     ORDER BY fecha_inicio DESC LIMIT 1`,
    [propiedadId, `${mes}-01`],
  )
  if (!rows[0]) {
    throw new ErrorHttp(
      422,
      'sin_contrato_administracion',
      'No existe un contrato de administración vigente para esta propiedad en ese mes',
    )
  }
  return rows[0]
}

// Reserva neto en centavos (entero): bruto + ajustes − tarifa por servicio − retención − limpieza.
function netoEnCentavos(r: ReservaInput) {
  const c = (v: number) => Math.round(v * 100)
  return c(r.ingreso_bruto) + c(r.ajustes) - c(r.tarifa_servicio) - c(r.retencion_impuestos) - c(r.tarifa_limpieza)
}

export async function crearInforme(datos: CrearInformeInput, archivo: Buffer, usuarioId: string) {
  const contrato = await obtenerContratoAdministracionDelMes(datos.propiedad_id, datos.mes)
  const reservas = datos.reservas ?? []

  // Con detalle por reserva la base de la comisión es la suma de «Reserva neto» (como en el informe detallado);
  // la comisión se sigue calculando igual: calcular_comision(base, porcentaje del contrato).
  let base = datos.ingreso_bruto ?? 0
  if (reservas.length) {
    const centavos = reservas.reduce((suma, r) => suma + netoEnCentavos(r), 0)
    if (centavos <= 0) {
      throw new ErrorHttp(422, 'base_invalida', 'La suma de «Reserva neto» debe ser mayor a 0', {
        reservas: 'La suma de «Reserva neto» debe ser mayor a 0: revisa ingresos, tarifas y limpieza.',
      })
    }
    base = centavos / 100
  }

  const rutaPdf = await guardarPdf(archivo)
  const mesFecha = `${datos.mes}-01`

  return withTransaction(async (cliente) => {
    const { rows } = await cliente.query(
      `INSERT INTO informe_mensual
         (propiedad_id, mes, ingreso_bruto, porcentaje_aplicado, origen, ruta_pdf, subido_por, contrato_id, dias_disponibles)
       VALUES ($1, $2, $3, $4, 'pdf', $5, $6, $7, $8)
       RETURNING *`,
      [datos.propiedad_id, mesFecha, base, contrato.porcentaje_comision, rutaPdf, usuarioId, contrato.id, datos.dias_disponibles ?? null],
    )
    const informe = rows[0]

    for (const r of reservas) {
      await cliente.query(
        `INSERT INTO reserva_informe
           (informe_id, codigo, fecha_inicio, fecha_fin, noches, ingreso_bruto, ajustes, tarifa_servicio, retencion_impuestos, tarifa_limpieza)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [informe.id, r.codigo, r.fecha_inicio, r.fecha_fin, r.noches, r.ingreso_bruto, r.ajustes, r.tarifa_servicio, r.retencion_impuestos, r.tarifa_limpieza],
      )
    }

    // El ingreso del informe entra como movimiento «reserva» (plan, tarea 4.1), pero solo por lo que aún no esté
    // registrado como cobro de alquiler de ese contrato y mes: así el ingreso se contabiliza una sola vez.
    const { rows: registrados } = await cliente.query(
      `SELECT COALESCE(SUM(m.valor), 0) AS total
       FROM movimiento m
       JOIN catalogo_categoria_movimiento cat ON cat.codigo = m.categoria AND cat.es_alquiler
       WHERE m.contrato_id = $1 AND m.tipo = 'ingreso' AND date_trunc('month', m.fecha)::date = $2::date`,
      [contrato.id, mesFecha],
    )
    const yaRegistrado = Math.round(Number(registrados[0].total) * 100)
    const diferencia = Math.round(base * 100) - yaRegistrado
    if (diferencia > 0) {
      await cliente.query(
        `INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por, contrato_id)
         VALUES ($1, 'ingreso', 'reserva', $2, $3, $4, $5, $6)`,
        [
          datos.propiedad_id,
          mesFecha,
          diferencia / 100,
          yaRegistrado > 0 ? `Informe mensual ${datos.mes} (diferencia con cobros ya registrados)` : `Informe mensual ${datos.mes}`,
          usuarioId,
          contrato.id,
        ],
      )
    }

    return informe
  })
}

/** Informe con su detalle por reserva, resumen de ganancias, estadísticas y liquidación con el administrador. */
export async function obtenerDetalleInforme(id: string) {
  const { rows: informes } = await pool.query(
    `SELECT i.*, to_char(i.mes, 'YYYY-MM') AS periodo, p.nombre AS propiedad_nombre,
            EXTRACT(DAY FROM (i.mes + INTERVAL '1 month - 1 day'))::int AS dias_mes
     FROM informe_mensual i JOIN propiedad p ON p.id = i.propiedad_id
     WHERE i.id = $1`,
    [id],
  )
  const informe = informes[0]
  if (!informe) throw new ErrorHttp(404, 'no_encontrado', 'Informe no encontrado')

  // Comisión por reserva con la misma función; los totales usan la comisión del informe (sobre el total).
  const { rows: reservas } = await pool.query(
    `SELECT r.*, to_char(r.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio, to_char(r.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
            calcular_comision(r.reserva_neto, $2) AS comision_administracion,
            r.reserva_neto - calcular_comision(r.reserva_neto, $2) AS comision_propietario
     FROM reserva_informe r WHERE r.informe_id = $1
     ORDER BY r.fecha_inicio, r.codigo`,
    [id, informe.porcentaje_aplicado],
  )

  const { rows: totalesRows } = await pool.query(
    `SELECT COUNT(*)::int AS reservas,
            COALESCE(SUM(noches), 0)::int AS noches,
            COUNT(*) FILTER (WHERE noches > 0)::int AS estadias,
            COALESCE(SUM(ingreso_bruto), 0) AS ingreso_bruto,
            COALESCE(SUM(ingreso_bruto) FILTER (WHERE noches > 0), 0) AS ingreso_bruto_con_noches,
            COALESCE(SUM(ajustes), 0) AS ajustes,
            COALESCE(SUM(tarifa_servicio), 0) AS tarifa_servicio,
            COALESCE(SUM(retencion_impuestos), 0) AS retencion_impuestos,
            COALESCE(SUM(cobro_recibido), 0) AS cobro_recibido,
            COALESCE(SUM(tarifa_limpieza), 0) AS tarifa_limpieza,
            COALESCE(SUM(reserva_neto), 0) AS reserva_neto
     FROM reserva_informe WHERE informe_id = $1`,
    [id],
  )
  const t = totalesRows[0]
  const diasDisponibles = Number(informe.dias_disponibles ?? informe.dias_mes)
  const noches = Number(t.noches)

  const liquidacion = await obtenerLiquidacion(informe.propiedad_id, informe.periodo)
  const depositos = await obtenerDepositosDirectos(informe.propiedad_id, informe.periodo)

  return {
    informe,
    reservas,
    // Formato «Informe de ganancias» de la plataforma.
    resumen_ganancias: reservas.length
      ? {
          ingresos_brutos: t.ingreso_bruto,
          ajustes: t.ajustes,
          tarifas_servicio: t.tarifa_servicio,
          retencion_impuestos: t.retencion_impuestos,
          total: t.cobro_recibido,
        }
      : null,
    totales: reservas.length
      ? {
          noches,
          ingreso_bruto: t.ingreso_bruto,
          tarifa_servicio: t.tarifa_servicio,
          cobro_recibido: t.cobro_recibido,
          tarifa_limpieza: t.tarifa_limpieza,
          reserva_neto: t.reserva_neto,
          comision_administracion: informe.comision,
          comision_propietario: (Math.round(Number(informe.ingreso_bruto) * 100) - Math.round(Number(informe.comision) * 100)) / 100,
        }
      : null,
    estadisticas: reservas.length
      ? {
          reservas: Number(t.reservas),
          dias_disponibles: diasDisponibles,
          noches_vendidas: noches,
          ocupacion: diasDisponibles ? noches / diasDisponibles : 0,
          tarifa_promedio_noche: noches ? Number(t.ingreso_bruto_con_noches) / noches : 0,
          promedio_noches_estadia: Number(t.estadias) ? noches / Number(t.estadias) : 0,
        }
      : null,
    liquidacion,
    depositos,
  }
}

export async function obtenerRutaPdfInforme(id: string) {
  const { rows } = await pool.query('SELECT ruta_pdf FROM informe_mensual WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Informe no encontrado')
  return rutaCompleta(rows[0].ruta_pdf)
}
