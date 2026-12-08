import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import { guardarPdf, rutaCompleta } from '../../utils/archivosPdf.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearInformeInput, FiltrosInformeInput } from './schemas.js'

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
    `SELECT i.*, p.nombre AS propiedad_nombre
     FROM informe_mensual i
     JOIN propiedad p ON p.id = i.propiedad_id
     ${where}
     ORDER BY i.mes DESC`,
    valores,
  )
  return rows
}

async function obtenerContratoAdministracionVigente(propiedadId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM contrato
     WHERE propiedad_id = $1 AND tipo = 'administracion' AND estado <> 'terminado'
     ORDER BY fecha_inicio DESC LIMIT 1`,
    [propiedadId],
  )
  if (!rows[0]) {
    throw new ErrorHttp(
      422,
      'sin_contrato_administracion',
      'No existe un contrato de administración vigente para esta propiedad',
    )
  }
  return rows[0]
}

export async function crearInforme(datos: CrearInformeInput, archivo: Buffer, usuarioId: string) {
  const contrato = await obtenerContratoAdministracionVigente(datos.propiedad_id)
  const rutaPdf = await guardarPdf(archivo)
  const mesFecha = `${datos.mes}-01`

  return withTransaction(async (cliente) => {
    const { rows } = await cliente.query(
      `INSERT INTO informe_mensual (propiedad_id, mes, ingreso_bruto, porcentaje_aplicado, origen, ruta_pdf, subido_por)
       VALUES ($1, $2, $3, $4, 'pdf', $5, $6)
       RETURNING *`,
      [datos.propiedad_id, mesFecha, datos.ingreso_bruto, contrato.porcentaje_comision, rutaPdf, usuarioId],
    )
    const informe = rows[0]

    // El ingreso bruto entra como movimiento de ingreso "reserva"; la comisión NO se guarda como egreso (plan, tarea 4.1).
    await cliente.query(
      `INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por)
       VALUES ($1, 'ingreso', 'reserva', $2, $3, $4, $5)`,
      [datos.propiedad_id, mesFecha, datos.ingreso_bruto, `Informe mensual ${datos.mes}`, usuarioId],
    )

    return informe
  })
}

export async function obtenerRutaPdfInforme(id: string) {
  const { rows } = await pool.query('SELECT ruta_pdf FROM informe_mensual WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Informe no encontrado')
  return rutaCompleta(rows[0].ruta_pdf)
}
