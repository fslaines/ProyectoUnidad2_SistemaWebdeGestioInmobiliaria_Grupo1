import PDFDocument from 'pdfkit'
import { pool } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { filtrarPorPropietario } from '../../utils/alcance.js'
import type { FiltrosReporteInput } from './schemas.js'

export interface FilaReporte {
  propiedad_id: string
  propiedad_nombre: string
  tipo_renta: string | null
  mes: string
  ingresos: string
  egresos: string
  comision: string
  utilidad_neta: string
}

export interface Consolidado {
  ingresos: number
  egresos: number
  comision: number
  utilidad_neta: number
}

export async function obtenerReporteMensual(filtros: FiltrosReporteInput, usuario: UsuarioJwt) {
  const condiciones = ['v.mes = $1']
  const valores: unknown[] = [`${filtros.mes}-01`]
  let i = 2

  if (filtros.propiedad_id) {
    condiciones.push(`v.propiedad_id = $${i++}`)
    valores.push(filtros.propiedad_id)
  }
  if (filtros.tipo_renta) {
    condiciones.push(`p.tipo_renta = $${i++}`)
    valores.push(filtros.tipo_renta)
  }
  filtrarPorPropietario(usuario, 'v.propiedad_id', condiciones, valores)

  const { rows } = await pool.query<FilaReporte>(
    `SELECT v.propiedad_id, p.nombre AS propiedad_nombre, p.tipo_renta,
            v.mes, v.ingresos, v.egresos, v.comision, v.utilidad_neta
     FROM vw_resumen_mensual v
     JOIN propiedad p ON p.id = v.propiedad_id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY p.nombre`,
    valores,
  )

  const consolidado: Consolidado = rows.reduce(
    (acc, fila) => ({
      ingresos: acc.ingresos + Number(fila.ingresos),
      egresos: acc.egresos + Number(fila.egresos),
      comision: acc.comision + Number(fila.comision),
      utilidad_neta: acc.utilidad_neta + Number(fila.utilidad_neta),
    }),
    { ingresos: 0, egresos: 0, comision: 0, utilidad_neta: 0 },
  )

  return { propiedades: rows, consolidado }
}

export function generarReportePdf(mes: string, propiedades: FilaReporte[], consolidado: Consolidado): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 })
    const bloques: Buffer[] = []
    doc.on('data', (bloque) => bloques.push(bloque))
    doc.on('end', () => resolve(Buffer.concat(bloques)))
    doc.on('error', reject)

    doc.fontSize(18).text('Reporte mensual del portafolio', { align: 'center' })
    doc.fontSize(12).text(`Mes: ${mes}`, { align: 'center' })
    doc.moveDown()

    doc.fontSize(11)
    for (const fila of propiedades) {
      doc.text(
        `${fila.propiedad_nombre} — Ingresos: $${Number(fila.ingresos).toFixed(2)}  ` +
          `Egresos: $${Number(fila.egresos).toFixed(2)}  Comisión: $${Number(fila.comision).toFixed(2)}  ` +
          `Utilidad neta: $${Number(fila.utilidad_neta).toFixed(2)}`,
      )
    }

    doc.moveDown()
    doc.fontSize(13).text('Consolidado del portafolio', { underline: true })
    doc.fontSize(12)
    doc.text(`Ingresos: $${consolidado.ingresos.toFixed(2)}`)
    doc.text(`Egresos: $${consolidado.egresos.toFixed(2)}`)
    doc.text(`Comisión: $${consolidado.comision.toFixed(2)}`)
    doc.text(`Utilidad neta: $${consolidado.utilidad_neta.toFixed(2)}`)

    doc.end()
  })
}

function campoCsv(valor: string) {
  return /[",\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor
}

export function generarReporteCsv(propiedades: FilaReporte[], consolidado: Consolidado) {
  const encabezado = ['propiedad', 'tipo_renta', 'ingresos', 'egresos', 'comision', 'utilidad_neta']
  const filas = propiedades.map((fila) =>
    [
      fila.propiedad_nombre,
      fila.tipo_renta ?? '',
      fila.ingresos,
      fila.egresos,
      fila.comision,
      fila.utilidad_neta,
    ]
      .map((valor) => campoCsv(String(valor)))
      .join(','),
  )
  const totales = [
    'TOTAL',
    '',
    consolidado.ingresos.toFixed(2),
    consolidado.egresos.toFixed(2),
    consolidado.comision.toFixed(2),
    consolidado.utilidad_neta.toFixed(2),
  ].join(',')

  return [encabezado.join(','), ...filas, totales].join('\n')
}
