import type { ClipboardEvent, KeyboardEvent } from 'react'

/**
 * Atributos para un <input type="number"> que no admite negativos. `min` solo limita las flechas
 * (los formularios usan noValidate), así que además se bloquean el signo y el exponente al
 * escribir o pegar. La validación definitiva sigue en el esquema del formulario y en la API.
 */
export const sinNegativos = {
  min: 0,
  onKeyDown(evento: KeyboardEvent<HTMLInputElement>) {
    if (['-', '+', 'e', 'E'].includes(evento.key)) evento.preventDefault()
  },
  onPaste(evento: ClipboardEvent<HTMLInputElement>) {
    if (/[-+e]/i.test(evento.clipboardData.getData('text'))) evento.preventDefault()
  },
}
