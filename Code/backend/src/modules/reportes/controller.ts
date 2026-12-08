import { envolverAsync } from '../../utils/envolverAsync.js'
import { filtrosReporteSchema } from './schemas.js'
import { generarReporteCsv, generarReportePdf, obtenerReporteMensual } from './service.js'

export const mensual = envolverAsync(async (req, res) => {
  const filtros = filtrosReporteSchema.parse(req.query)
  const { propiedades, consolidado } = await obtenerReporteMensual(filtros, req.usuario!)

  if (filtros.formato === 'pdf') {
    const pdf = await generarReportePdf(filtros.mes, propiedades, consolidado)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="reporte-${filtros.mes}.pdf"`)
    res.send(pdf)
    return
  }

  if (filtros.formato === 'csv') {
    const csv = generarReporteCsv(propiedades, consolidado)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="reporte-${filtros.mes}.csv"`)
    res.send(csv)
    return
  }

  res.json({ propiedades, consolidado })
})
