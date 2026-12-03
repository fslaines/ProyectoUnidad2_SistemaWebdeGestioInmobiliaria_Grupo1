import { envolverAsync } from '../../utils/envolverAsync.js'
import {
  cambiarModalidadSchema,
  crearPropiedadSchema,
  editarPropiedadSchema,
  filtrosPropiedadSchema,
} from './schemas.js'
import {
  cambiarModalidad,
  crearPropiedad,
  editarPropiedad,
  listarOpcionesPropiedades,
  listarPropiedades,
  obtenerHistorialModalidad,
  obtenerPropiedad,
} from './service.js'

export const opciones = envolverAsync(async (_req, res) => {
  res.json(await listarOpcionesPropiedades())
})

export const listar = envolverAsync(async (req, res) => {
  const filtros = filtrosPropiedadSchema.parse(req.query)
  res.json(await listarPropiedades(filtros))
})

export const obtener = envolverAsync(async (req, res) => {
  res.json(await obtenerPropiedad(String(req.params.id)))
})

export const crear = envolverAsync(async (req, res) => {
  const datos = crearPropiedadSchema.parse(req.body)
  res.status(201).json(await crearPropiedad(datos))
})

export const editar = envolverAsync(async (req, res) => {
  const datos = editarPropiedadSchema.parse(req.body)
  res.json(await editarPropiedad(String(req.params.id), datos))
})

export const historialModalidad = envolverAsync(async (req, res) => {
  res.json(await obtenerHistorialModalidad(String(req.params.id)))
})

export const modalidad = envolverAsync(async (req, res) => {
  const datos = cambiarModalidadSchema.parse(req.body)
  res.json(await cambiarModalidad(String(req.params.id), datos))
})
