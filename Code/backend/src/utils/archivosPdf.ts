import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { env } from '../config/env.js'
import { ErrorHttp } from './ErrorHttp.js'

const FIRMA_PDF = '%PDF'

export async function asegurarCarpetaPdfs() {
  await mkdir(env.PDFS_DIR, { recursive: true })
}

export function esPdfValido(buffer: Buffer) {
  return buffer.subarray(0, 4).toString('latin1') === FIRMA_PDF
}

export function asegurarPdfValido(buffer: Buffer) {
  if (!esPdfValido(buffer)) {
    throw new ErrorHttp(415, 'archivo_invalido', 'El archivo debe ser un PDF válido')
  }
}

export async function guardarPdf(buffer: Buffer): Promise<string> {
  asegurarPdfValido(buffer)

  await asegurarCarpetaPdfs()
  const nombre = `${randomUUID()}.pdf`
  await writeFile(path.join(env.PDFS_DIR, nombre), buffer)

  return nombre
}

// Solo se guarda el nombre del archivo en la BD (ver guardarPdf); la ruta real se arma
// con el PDFS_DIR del entorno que esté corriendo, para no fijar rutas de un SO u otro.
export function rutaCompleta(nombreArchivo: string) {
  return path.join(env.PDFS_DIR, nombreArchivo)
}
