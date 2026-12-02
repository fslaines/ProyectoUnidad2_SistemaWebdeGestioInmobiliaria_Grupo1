import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearBienSchema, editarBienSchema } from './schemas.js'
import { crearBien, editarBien, generarActaPdf, listarInventario, obtenerValorTotal } from './service.js'

export const listar = envolverAsync(async (req, res) => {
  res.json(await listarInventario(String(req.params.propiedadId)))
})

export const valorTotal = envolverAsync(async (req, res) => {
  res.json(await obtenerValorTotal(String(req.params.propiedadId)))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearBienSchema.parse(req.body)
  res.status(201).json(await crearBien(String(req.params.propiedadId), datos))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarBienSchema.parse(req.body)
  res.json(await editarBien(String(req.params.id), datos))
})

export const acta = envolverAsync(async (req, res) => {
  const pdf = await generarActaPdf(String(req.params.propiedadId))
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', 'inline; filename="acta-entrega.pdf"')
  res.send(pdf)
})
