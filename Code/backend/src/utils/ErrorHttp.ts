export class ErrorHttp extends Error {
  status: number
  codigo: string
  // Mensaje por campo (nombre del campo del formulario → cómo corregirlo), para mostrarlo junto al campo.
  campos?: Record<string, string>

  constructor(status: number, codigo: string, mensaje: string, campos?: Record<string, string>) {
    super(mensaje)
    this.status = status
    this.codigo = codigo
    this.campos = campos
  }
}
