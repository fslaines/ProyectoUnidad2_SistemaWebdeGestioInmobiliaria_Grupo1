import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { ErrorHttp } from '../utils/ErrorHttp.js'

export const noEncontrado: RequestHandler = (req, res) => {
  res.status(404).json({ error: 'no_encontrado', mensaje: `Ruta no encontrada: ${req.method} ${req.path}` })
}

export const manejadorErrores: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({ error: 'datos_invalidos', mensaje: error.issues.map((i) => i.message).join('; ') })
    return
  }

  if (error instanceof ErrorHttp) {
    res.status(error.status).json({ error: error.codigo, mensaje: error.message })
    return
  }

  const errorPg = error as { code?: string; message?: string }

  if (errorPg?.code === 'P0001' && errorPg.message?.includes('mes está cerrado')) {
    res.status(409).json({ error: 'mes_cerrado', mensaje: errorPg.message })
    return
  }
  if (errorPg?.code === '23505') {
    res.status(409).json({ error: 'duplicado', mensaje: 'El registro ya existe' })
    return
  }
  if (errorPg?.code === '23503') {
    res.status(409).json({ error: 'referencia_invalida', mensaje: 'La operación referencia un registro inexistente o en uso' })
    return
  }

  console.error(error)
  res.status(500).json({ error: 'error_interno', mensaje: 'Ocurrió un error inesperado' })
}
