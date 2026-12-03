import { pool, withTransaction } from '../../db.js'
import { guardarPdf, rutaCompleta } from '../../utils/archivosPdf.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { CrearContratoInput, FiltrosContratoInput } from './schemas.js'

// Estado calculado al consultar (plan, Fase 2): terminado si se marcó a mano,
// vencido si hoy > fecha_vencimiento, vigente en otro caso. Nunca se escribe en la BD.
function calcularEstado(fila: { estado: string; fecha_vencimiento: string }) {
  if (fila.estado === 'terminado') return 'terminado' as const
  const hoy = new Date().toISOString().slice(0, 10)
  return fila.fecha_vencimiento < hoy ? ('vencido' as const) : ('vigente' as const)
}

export async function listarContratos(filtros: FiltrosContratoInput) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (filtros.propiedad_id) {
    condiciones.push(`c.propiedad_id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''

  const { rows } = await pool.query(
    `SELECT c.*, i.nombre AS inquilino_nombre, p.nombre AS propiedad_nombre
     FROM contrato c
     JOIN propiedad p ON p.id = c.propiedad_id
     LEFT JOIN inquilino i ON i.id = c.inquilino_id
     ${where}
     ORDER BY c.creado_en DESC`,
    valores,
  )

  return rows.map((fila) => ({ ...fila, estado: calcularEstado(fila) }))
}

export async function obtenerContrato(id: string) {
  const { rows } = await pool.query('SELECT * FROM contrato WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return { ...rows[0], estado: calcularEstado(rows[0]) }
}

export async function crearContrato(datos: CrearContratoInput, archivo: Buffer, usuarioId: string) {
  const rutaPdf = await guardarPdf(archivo)

  return withTransaction(async (cliente) => {
    let inquilinoId: string | null = null

    if (datos.inquilino_nombre) {
      const { rows } = await cliente.query(
        `INSERT INTO inquilino (nombre, cedula, telefono, email) VALUES ($1, $2, $3, $4) RETURNING id`,
        [datos.inquilino_nombre, datos.inquilino_cedula ?? null, datos.inquilino_telefono ?? null, datos.inquilino_email || null],
      )
      inquilinoId = rows[0].id
    }

    const { rows } = await cliente.query(
      `INSERT INTO contrato
         (propiedad_id, inquilino_id, tipo, fecha_firma, fecha_inicio, fecha_vencimiento, garantia, porcentaje_comision, dias_aviso, ruta_pdf, subido_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        datos.propiedad_id,
        inquilinoId,
        datos.tipo,
        datos.fecha_firma,
        datos.fecha_inicio,
        datos.fecha_vencimiento,
        datos.garantia,
        datos.porcentaje_comision ?? null,
        datos.dias_aviso ?? null,
        rutaPdf,
        usuarioId,
      ],
    )

    return { ...rows[0], estado: calcularEstado(rows[0]) }
  })
}

export async function terminarContrato(id: string) {
  const { rows } = await pool.query(`UPDATE contrato SET estado = 'terminado' WHERE id = $1 RETURNING *`, [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return { ...rows[0], estado: 'terminado' as const }
}

export async function obtenerRutaPdfContrato(id: string) {
  const { rows } = await pool.query('SELECT ruta_pdf FROM contrato WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return rutaCompleta(rows[0].ruta_pdf)
}

export async function listarAlertasContratos() {
  const { rows } = await pool.query(
    `SELECT c.*, p.nombre AS propiedad_nombre
     FROM contrato c
     JOIN propiedad p ON p.id = c.propiedad_id
     WHERE c.estado <> 'terminado'
       AND c.dias_aviso IS NOT NULL
       AND (c.fecha_vencimiento - c.dias_aviso) <= CURRENT_DATE
     ORDER BY c.fecha_vencimiento ASC`,
  )
  return rows.map((fila) => ({ ...fila, estado: calcularEstado(fila) }))
}
