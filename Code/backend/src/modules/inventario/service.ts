import PDFDocument from 'pdfkit'
import { pool } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { validarEstadoActivo } from '../estados/service.js'
import type { CrearBienInput, EditarBienInput } from './schemas.js'

export async function listarInventario(propiedadId: string) {
  const { rows } = await pool.query('SELECT * FROM bien_inventario WHERE propiedad_id = $1 ORDER BY fecha DESC, codigo', [
    propiedadId,
  ])
  return rows
}

export async function obtenerValorTotal(propiedadId: string) {
  const { rows } = await pool.query(
    'SELECT COALESCE(valor_total, 0) AS valor_total FROM vw_valor_inventario WHERE propiedad_id = $1',
    [propiedadId],
  )
  return { valor_total: Number(rows[0]?.valor_total ?? 0) }
}

export async function crearBien(propiedadId: string, datos: CrearBienInput) {
  await validarEstadoActivo('bien', datos.estado)
  const { rows } = await pool.query(
    `INSERT INTO bien_inventario (propiedad_id, descripcion, categoria, cantidad, precio_unitario, estado, fecha, observaciones)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, CURRENT_DATE), $8)
     RETURNING *`,
    [
      propiedadId,
      datos.descripcion,
      datos.categoria,
      datos.cantidad,
      datos.precio_unitario,
      datos.estado,
      datos.fecha ?? null,
      datos.observaciones ?? null,
    ],
  )
  return rows[0]
}

export async function editarBien(id: string, datos: EditarBienInput) {
  // Un bien puede conservar un estado ya desactivado, pero no pasar a uno.
  if (datos.estado) {
    const { rows: actual } = await pool.query('SELECT estado FROM bien_inventario WHERE id = $1', [id])
    if (actual[0] && actual[0].estado !== datos.estado) await validarEstadoActivo('bien', datos.estado)
  }
  const sets: string[] = []
  const valores: unknown[] = []
  let i = 1

  for (const [campo, valor] of Object.entries(datos)) {
    sets.push(`${campo} = $${i++}`)
    valores.push(valor)
  }

  valores.push(id)
  const { rows } = await pool.query(
    `UPDATE bien_inventario SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
    valores,
  )
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Bien no encontrado')
  return rows[0]
}

export async function generarActaPdf(propiedadId: string): Promise<Buffer> {
  const { rows: propiedadRows } = await pool.query('SELECT nombre, ubicacion FROM propiedad WHERE id = $1', [
    propiedadId,
  ])
  const propiedad = propiedadRows[0]
  if (!propiedad) throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')

  const { rows: bienes } = await pool.query(
    `SELECT codigo, descripcion, categoria, cantidad, precio_unitario FROM bien_inventario
     WHERE propiedad_id = $1 AND estado <> 'dado_de_baja'
     ORDER BY categoria, codigo`,
    [propiedadId],
  )

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 })
    const bloques: Buffer[] = []
    doc.on('data', (bloque) => bloques.push(bloque))
    doc.on('end', () => resolve(Buffer.concat(bloques)))
    doc.on('error', reject)

    doc.fontSize(18).text('Acta de entrega de inventario', { align: 'center' })
    doc.moveDown()
    doc.fontSize(12).text(`Propiedad: ${propiedad.nombre}`)
    doc.text(`Ubicación: ${propiedad.ubicacion}`)
    doc.text(`Fecha: ${new Date().toLocaleDateString('es-EC')}`)
    doc.moveDown()

    let total = 0
    doc.fontSize(11)
    for (const bien of bienes) {
      const subtotal = Number(bien.cantidad) * Number(bien.precio_unitario)
      total += subtotal
      doc.text(`${bien.codigo} · ${bien.cantidad} x ${bien.descripcion} (${bien.categoria}) — $${subtotal.toFixed(2)}`)
    }

    doc.moveDown()
    doc.fontSize(13).text(`Valor total: $${total.toFixed(2)}`, { align: 'right' })

    doc.end()
  })
}
