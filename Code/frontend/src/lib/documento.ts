// Documento de identidad: cédula (10 dígitos) o RUC (13 dígitos). Misma regla que el backend (utils/documento.ts).

const LARGO_RUC = 13

/** Deja solo dígitos y corta en 13: se aplica al escribir o pegar, así el campo no admite nada más. */
export function limpiarDocumento(valor: string) {
  return valor.replace(/\D/g, '').slice(0, LARGO_RUC)
}

/** Qué corregir, o undefined si es válido o está vacío (el dato es opcional). */
export function errorDocumento(valor: string | undefined) {
  if (!valor || /^(\d{10}|\d{13})$/.test(valor)) return undefined
  return `Debe tener 10 dígitos si es cédula o 13 si es RUC; escribiste ${valor.length}.`
}
