import { asegurarAccesoPropiedad, asegurarAccesoRegistro } from '../../utils/alcance.js'
import { envolverAsync } from '../../utils/envolverAsync.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { crearInformeSchema, filtrosInformeSchema } from './schemas.js'
import { crearInforme, listarInformes, obtenerRutaPdfInforme } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosInformeSchema.parse(req.query)
  res.json(await listarInformes(filtros, req.usuario!))
})

export const crear = envolverAsync(async (req, res) => {
  if (!req.file) throw new ErrorHttp(415, 'archivo_invalido', 'Debes adjuntar el informe en PDF (máx. 10 MB)')
  const datos = crearInformeSchema.parse(req.body)
  await asegurarAccesoPropiedad(req.usuario!, datos.propiedad_id)
  res.status(201).json(await crearInforme(datos, req.file.buffer, req.usuario!.id))
})

export const descargarPdf = envolverAsync(async (req, res) => {
  await asegurarAccesoRegistro(req.usuario!, 'informe_mensual', String(req.params.id))
  const ruta = await obtenerRutaPdfInforme(String(req.params.id))
  res.download(ruta)
})
