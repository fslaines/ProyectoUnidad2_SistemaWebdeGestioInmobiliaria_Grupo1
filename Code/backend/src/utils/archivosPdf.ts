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

export async function guardarPdf(buffer: Buffer): Promise<string> {
  if (!esPdfValido(buffer)) {
    throw new ErrorHttp(415, 'archivo_invalido', 'El archivo debe ser un PDF válido')
  }

  await asegurarCarpetaPdfs()
  const nombre = `${randomUUID()}.pdf`
  const rutaDisco = path.join(env.PDFS_DIR, nombre)
  await writeFile(rutaDisco, buffer)

  return rutaDisco
}

export function rutaAbsoluta(rutaGuardada: string) {
  return path.resolve(rutaGuardada)
}
