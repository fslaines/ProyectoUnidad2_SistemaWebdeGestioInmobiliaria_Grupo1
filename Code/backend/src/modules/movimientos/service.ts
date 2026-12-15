import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { contratoAdministracionEn } from '../liquidacion/service.js'
import type { CrearMovimientoInput, EditarMovimientoInput, FiltrosMovimientoInput } from './schemas.js'

interface Consultor {
  query: typeof pool.query
}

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
  const { rows } = await pool.query(`SELECT * FROM movimiento ${where} ORDER BY fecha DESC, creado_en DESC`, valores)
  return rows
}

async function esCategoriaAlquiler(categoria: string, db: Consultor = pool) {
  const { rows } = await db.query('SELECT es_alquiler FROM catalogo_categoria_movimiento WHERE codigo = $1', [categoria])
  return !!rows[0]?.es_alquiler
}

/**
 * Contrato de administración al que pertenece un cobro de alquiler (por la fecha del cobro).
 * Con depósito directo es obligatorio: el depósito se liquida dentro de ese contrato, propiedad y mes.
 */
async function resolverContrato(
  propiedadId: string,
  fecha: string,
  tipo: string,
  categoria: string,
  monto: number,
  db: Consultor = pool,
) {
  const alquiler = tipo === 'ingreso' && (await esCategoriaAlquiler(categoria, db))
  if (!alquiler) {
    if (monto > 0) {
      throw new ErrorHttp(422, 'deposito_invalido', 'El depósito directo solo aplica a ingresos por alquiler', {
        deposito_directo: 'El depósito directo solo aplica a ingresos por alquiler (valor bruto de ganancias o reserva).',
      })
    }
    return null
  }
  const contrato = await contratoAdministracionEn(propiedadId, fecha, db)
  if (!contrato && monto > 0) {
    throw new ErrorHttp(422, 'sin_contrato_administracion', 'No hay un contrato de administración que cubra la fecha del cobro', {
      monto_recibido_administrador:
        'Esta propiedad no tiene un contrato de administración que cubra la fecha del cobro; sin administrador no hay depósito directo.',
    })
  }
  return contrato?.id ?? null
}

export async function crearMovimiento(datos: CrearMovimientoInput, usuarioId: string) {
  const monto = datos.deposito_directo ? (datos.monto_recibido_administrador ?? 0) : 0
  const contratoId = await resolverContrato(datos.propiedad_id, datos.fecha, datos.tipo, datos.categoria, monto)

  // Un solo movimiento: el depósito directo no genera otro ingreso ni otro egreso.
  const { rows } = await pool.query(
    `INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por, monto_recibido_administrador, contrato_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [datos.propiedad_id, datos.tipo, datos.categoria, datos.fecha, datos.valor, datos.descripcion ?? null, usuarioId, monto, contratoId],
  )
  return rows[0]
}

export async function editarMovimiento(id: string, datos: EditarMovimientoInput, usuarioId: string) {
  return withTransaction(async (cliente) => {
    const { rows: actuales } = await cliente.query("SELECT *, to_char(fecha, 'YYYY-MM-DD') AS fecha_iso FROM movimiento WHERE id = $1 FOR UPDATE", [id])
    const actual = actuales[0]
    if (!actual) throw new ErrorHttp(404, 'no_encontrado', 'Movimiento no encontrado')

    // Sin deposito_directo en el cuerpo se conserva el monto actual (p. ej. al corregir solo el valor).
    const monto =
      datos.deposito_directo === undefined
        ? Number(actual.monto_recibido_administrador)
        : datos.deposito_directo
          ? (datos.monto_recibido_administrador ?? 0)
          : 0
    if (monto > datos.valor) {
      throw new ErrorHttp(422, 'monto_excede_cobro', 'El monto recibido por el administrador no puede superar el total del cobro', {
        valor: `El cobro no puede ser menor que lo recibido por el administrador (${monto.toFixed(2)} USD). Ajusta primero ese monto.`,
      })
    }

    const contratoId =
      monto > 0 && !actual.contrato_id
        ? await resolverContrato(actual.propiedad_id, actual.fecha_iso, actual.tipo, actual.categoria, monto, cliente)
        : actual.contrato_id

    const { rows } = await cliente.query(
      `UPDATE movimiento SET valor = $1, monto_recibido_administrador = $2, contrato_id = $3 WHERE id = $4 RETURNING *`,
      [datos.valor, monto, contratoId, id],
    )

    // Historial del cambio de valor en la misma transacción (tarea 2.4).
    if (Number(actual.valor) !== datos.valor) {
      await cliente.query(
        `INSERT INTO historial_movimiento (movimiento_id, valor_anterior, valor_nuevo, modificado_por)
         VALUES ($1, $2, $3, $4)`,
        [id, actual.valor, datos.valor, usuarioId],
      )
    }

    return rows[0]
  })
}

export async function obtenerResumenMes(propiedadId: string, mes: string) {
  const { rows } = await pool.query(
    `SELECT
       COALESCE(SUM(valor) FILTER (WHERE tipo = 'ingreso'), 0) AS ingresos,
       COALESCE(SUM(valor) FILTER (WHERE tipo = 'egreso'), 0) AS egresos,
       COALESCE(SUM(monto_recibido_administrador), 0) AS recibido_administrador
     FROM movimiento
     WHERE propiedad_id = $1 AND date_trunc('month', fecha)::date = $2::date`,
    [propiedadId, `${mes}-01`],
  )

  const ingresos = Number(rows[0].ingresos)
  const egresos = Number(rows[0].egresos)
  return { ingresos, egresos, saldo: ingresos - egresos, recibido_administrador: Number(rows[0].recibido_administrador) }
}
