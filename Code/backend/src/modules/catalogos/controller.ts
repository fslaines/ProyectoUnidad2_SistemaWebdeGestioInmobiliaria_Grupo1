import { envolverAsync } from '../../utils/envolverAsync.js'
import { obtenerCatalogos } from './service.js'

export const obtener = envolverAsync(async (_req, res) => {
  res.json(await obtenerCatalogos())
})
