import { asegurarAccesoPropiedad, asegurarAccesoRegistro, asegurarPropiedadActiva } from '../../utils/alcance.js'
import { envolverAsync } from '../../utils/envolverAsync.js'
import { crearBienSchema, editarBienSchema } from './schemas.js'
import { crearBien, editarBien, generarActaPdf, listarInventario, obtenerValorTotal } from './service.js'

// Cada propietario solo opera sobre el inventario de sus propiedades.

export const listar = envolverAsync(async (req, res) => {
  const propiedadId = String(req.params.propiedadId)
  await asegurarAccesoPropiedad(req.usuario!, propiedadId)
  res.json(await listarInventario(propiedadId))
})

export const valorTotal = envolverAsync(async (req, res) => {
  const propiedadId = String(req.params.propiedadId)
  await asegurarAccesoPropiedad(req.usuario!, propiedadId)
  res.json(await obtenerValorTotal(propiedadId))
})

export const crear = envolverAsync(async (req, res) => {
  const propiedadId = String(req.params.propiedadId)
  const datos = crearBienSchema.parse(req.body)
  await asegurarPropiedadActiva(req.usuario!, propiedadId)
  res.status(201).json(await crearBien(propiedadId, datos))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarBienSchema.parse(req.body)
  await asegurarAccesoRegistro(req.usuario!, 'bien_inventario', String(req.params.id))
  res.json(await editarBien(String(req.params.id), datos))
})

export const acta = envolverAsync(async (req, res) => {
  const propiedadId = String(req.params.propiedadId)
  await asegurarAccesoPropiedad(req.usuario!, propiedadId)
  const pdf = await generarActaPdf(propiedadId)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', 'inline; filename="acta-entrega.pdf"')
  res.send(pdf)
})
