import { asegurarAccesoPropiedad, asegurarAccesoRegistro, asegurarPropiedadActiva } from '../../utils/alcance.js'
import { envolverAsync } from '../../utils/envolverAsync.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { obtenerDepositosDirectos, obtenerLiquidacion } from '../liquidacion/service.js'
import { crearInformeSchema, filtrosInformeSchema, filtrosLiquidacionSchema } from './schemas.js'
import { crearInforme, listarInformes, obtenerDetalleInforme, obtenerRutaPdfInforme } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosInformeSchema.parse(req.query)
  res.json(await listarInformes(filtros, req.usuario!))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearInformeSchema.parse(req.body)
  if (!req.file) {
    throw new ErrorHttp(415, 'archivo_invalido', 'Debes adjuntar el informe en PDF (máx. 10 MB)', { pdf: 'Adjunta el informe en PDF (máx. 10 MB).' })
  }
  await asegurarPropiedadActiva(req.usuario!, datos.propiedad_id)
  res.status(201).json(await crearInforme(datos, req.file.buffer, req.usuario!.id))
})

export const detalle = envolverAsync(async (req, res) => {
  await asegurarAccesoRegistro(req.usuario!, 'informe_mensual', String(req.params.id))
  res.json(await obtenerDetalleInforme(String(req.params.id)))
})

// Liquidación con el administrador de una propiedad y mes, con los movimientos que componen lo recibido.
export const liquidacion = envolverAsync(async (req, res) => {
  const { propiedad_id, mes } = filtrosLiquidacionSchema.parse(req.query)
  await asegurarAccesoPropiedad(req.usuario!, propiedad_id)
  const [filas, depositos] = await Promise.all([obtenerLiquidacion(propiedad_id, mes), obtenerDepositosDirectos(propiedad_id, mes)])
  res.json({ liquidacion: filas, depositos })
})

export const descargarPdf = envolverAsync(async (req, res) => {
  await asegurarAccesoRegistro(req.usuario!, 'informe_mensual', String(req.params.id))
  const ruta = await obtenerRutaPdfInforme(String(req.params.id))
  res.download(ruta)
})
