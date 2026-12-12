import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { ErrorHttp } from '../utils/ErrorHttp.js'

export const noEncontrado: RequestHandler = (req, res) => {
  res.status(404).json({ error: 'no_encontrado', mensaje: `Ruta no encontrada: ${req.method} ${req.path}` })
}

export const manejadorErrores: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    // `campos` permite al cliente mostrar cada error junto a su campo (el primero por campo).
    const campos: Record<string, string> = {}
    for (const issue of error.issues) {
      const clave = issue.path.join('.')
      if (clave && !campos[clave]) campos[clave] = issue.message
    }
    res.status(400).json({ error: 'datos_invalidos', mensaje: error.issues.map((i) => i.message).join('; '), campos })
    return
  }

  if (error instanceof ErrorHttp) {
    res.status(error.status).json({ error: error.codigo, mensaje: error.message, ...(error.campos && { campos: error.campos }) })
    return
  }

  const errorPg = error as { code?: string; message?: string }

  // Identificador con formato inválido (p. ej. un número o una fecha mal escritos).
  if (errorPg?.code === '22P02') {
    res.status(400).json({ error: 'datos_invalidos', mensaje: 'Algún identificador enviado no es válido' })
    return
  }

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

  // Errores propios de Express/Node (body-parser, multer, res.download, fs) ya traen
  // su status correcto (status/statusCode); .expose indica si el mensaje es seguro de mostrar.
  const errorHttpImplicito = error as { status?: number; statusCode?: number; expose?: boolean; message?: string }
  const estadoImplicito = errorHttpImplicito?.statusCode ?? errorHttpImplicito?.status

  if (typeof estadoImplicito === 'number' && estadoImplicito >= 400 && estadoImplicito < 500) {
    const mensaje = errorHttpImplicito.expose && errorHttpImplicito.message
      ? errorHttpImplicito.message
      : 'No se pudo procesar la solicitud'
    res.status(estadoImplicito).json({ error: 'solicitud_invalida', mensaje })
    return
  }

  console.error(error)
  res.status(500).json({ error: 'error_interno', mensaje: 'Ocurrió un error inesperado' })
}
