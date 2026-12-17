import { describe, expect, it } from 'vitest'
import { calcularEstado } from './estado.js'

describe('calcularEstado', () => {
  const ahora = new Date('2026-12-16T15:00:00Z')
  const contrato = (fecha_vencimiento: Date | string, estado = 'vigente') => ({ estado, fecha_vencimiento })

  it('marca vencido un contrato pasado, con la fecha como Date (así la entrega pg) o como texto', () => {
    expect(calcularEstado(contrato(new Date(2025, 11, 31)), ahora)).toBe('vencido')
    expect(calcularEstado(contrato('2025-12-31'), ahora)).toBe('vencido')
  })

  it('sigue vigente hasta terminar el día del vencimiento en Ecuador', () => {
    const vence = contrato(new Date(2026, 11, 16))
    expect(calcularEstado(vence, new Date('2026-12-17T04:59:00Z'))).toBe('vigente')
    expect(calcularEstado(vence, new Date('2026-12-17T05:01:00Z'))).toBe('vencido')
  })

  it('terminado prevalece sobre la fecha', () => {
    expect(calcularEstado(contrato(new Date(2025, 11, 31), 'terminado'), ahora)).toBe('terminado')
  })
})
