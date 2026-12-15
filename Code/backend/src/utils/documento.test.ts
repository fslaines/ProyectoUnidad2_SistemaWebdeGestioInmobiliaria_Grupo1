import { describe, expect, it } from 'vitest'
import { documentoOpcional } from './documento.js'

const valido = (valor: unknown) => documentoOpcional.safeParse(valor).success

describe('documentoOpcional', () => {
  it('acepta cédula (10), RUC (13) o vacío', () => {
    for (const valor of ['0102030405', '0102030405001', '', undefined]) expect(valido(valor)).toBe(true)
  })

  it('rechaza cualquier otra longitud o carácter', () => {
    for (const valor of ['010203040', '01020304050', '010203040500', '01020304050011', '010203040-5', 'abcdefghij']) {
      expect(valido(valor)).toBe(false)
    }
  })
})
