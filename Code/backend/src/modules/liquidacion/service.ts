import { pool } from '../../db.js'

// Liquidación con el administrador (vista vw_liquidacion_administracion, migración 002):
//   comisión del mes  = la del informe mensual (cálculo actual) o, si no hay informe,
//                       calcular_comision(cobros de alquiler del contrato en el mes);
//   total recibido    = suma de lo que los clientes depositaron directamente al administrador;
//   saldo             = comisión − total recibido.
// Informes y Cierre leen de aquí, así que muestran el mismo saldo.

interface Consultor {
  query: typeof pool.query
}

export type EstadoSaldo = 'pendiente_administrador' | 'liquidado' | 'a_entregar_propietario'

export function estadoSaldo(saldo: number): EstadoSaldo {
  if (saldo > 0) return 'pendiente_administrador'
  if (saldo < 0) return 'a_entregar_propietario'
  return 'liquidado'
}

export interface FilaLiquidacion {
  propiedad_id: string
  mes: string
  contrato_id: string | null
  informe_id: string | null
  origen_comision: 'informe' | 'cobros'
  porcentaje: string
  base_comision: string
  comision: string
  ingresos_alquiler: string
  recibido_administrador: string
  depositos: number
  saldo: string
  administrador_nombre: string | null
  contrato_inicio: string | null
  contrato_vencimiento: string | null
  estado_saldo: EstadoSaldo
}

export async function obtenerLiquidacion(propiedadId: string, mes: string, db: Consultor = pool) {
  const { rows } = await db.query(
    `SELECT l.propiedad_id, to_char(l.mes, 'YYYY-MM') AS mes, l.contrato_id, l.informe_id, l.origen_comision,
            l.porcentaje, l.base_comision, l.comision, l.ingresos_alquiler, l.recibido_administrador,
            l.depositos::int AS depositos, l.saldo,
            COALESCE(ua.nombre, a.nombre) AS administrador_nombre,
            c.fecha_inicio AS contrato_inicio, c.fecha_vencimiento AS contrato_vencimiento
     FROM vw_liquidacion_administracion l
     LEFT JOIN contrato c ON c.id = l.contrato_id
     LEFT JOIN administrador_propiedad a ON a.id = c.administrador_propiedad_id
     LEFT JOIN usuario ua ON ua.id = a.usuario_id
     WHERE l.propiedad_id = $1 AND l.mes = $2::date
     ORDER BY c.fecha_inicio NULLS LAST`,
    [propiedadId, `${mes}-01`],
  )
  return rows.map((fila) => ({ ...fila, estado_saldo: estadoSaldo(Number(fila.saldo)) })) as FilaLiquidacion[]
}

/** Movimientos que componen el total recibido por el administrador (propiedad y mes; opcionalmente un contrato). */
export async function obtenerDepositosDirectos(propiedadId: string, mes: string, contratoId?: string | null) {
  const valores: unknown[] = [propiedadId, `${mes}-01`]
  let filtroContrato = ''
  if (contratoId) {
    valores.push(contratoId)
    filtroContrato = 'AND m.contrato_id = $3'
  }
  const { rows } = await pool.query(
    `SELECT m.id, m.fecha, m.categoria, m.valor, m.monto_recibido_administrador, m.descripcion, m.contrato_id
     FROM movimiento m
     WHERE m.propiedad_id = $1
       AND date_trunc('month', m.fecha)::date = $2::date
       AND m.monto_recibido_administrador > 0
       ${filtroContrato}
     ORDER BY m.fecha, m.creado_en`,
    valores,
  )
  return rows
}

/** Totales por propiedad para un mes (todas sus liquidaciones), para el listado de Cierre. */
export async function totalesLiquidacionPorPropiedad(mes: string, propiedadIds: string[]) {
  if (!propiedadIds.length) return new Map<string, { comision: number; recibido: number; saldo: number }>()
  const { rows } = await pool.query(
    `SELECT propiedad_id, SUM(comision) AS comision, SUM(recibido_administrador) AS recibido, SUM(saldo) AS saldo
     FROM vw_liquidacion_administracion
     WHERE mes = $1::date AND propiedad_id = ANY($2::text[])
     GROUP BY propiedad_id`,
    [`${mes}-01`, propiedadIds],
  )
  return new Map(
    rows.map((fila) => [
      fila.propiedad_id as string,
      { comision: Number(fila.comision), recibido: Number(fila.recibido), saldo: Number(fila.saldo) },
    ]),
  )
}

/** Contrato de administración que cubre una fecha (el más reciente si hubiera varios). */
export async function contratoAdministracionEn(propiedadId: string, fecha: string, db: Consultor = pool) {
  const { rows } = await db.query(
    `SELECT id, porcentaje_comision FROM contrato
     WHERE propiedad_id = $1 AND tipo = 'administracion'
       AND fecha_inicio <= $2::date AND fecha_vencimiento >= $2::date
     ORDER BY (estado <> 'terminado') DESC, fecha_inicio DESC
     LIMIT 1`,
    [propiedadId, fecha],
  )
  return (rows[0] as { id: string; porcentaje_comision: string } | undefined) ?? null
}
