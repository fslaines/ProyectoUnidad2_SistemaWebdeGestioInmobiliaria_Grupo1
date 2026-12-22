import { describe, expect, it, vi } from 'vitest'

vi.mock('../config/env.js', () => ({
  env: { JWT_SECRET: 'test-secret', JWT_EXPIRA_EN: '15m' },
}))
vi.mock('../db.js', () => ({ pool: { query: vi.fn() } }))

import { resolverCuentaId } from './auth.js'

describe('alcance de cuenta de sesión', () => {
  it('asigna al administrador solo su cuenta propia', () => {
    expect(
      resolverCuentaId({
        id: 'ADM-0001',
        rol: 'administrador',
        cuenta_id: '12',
        cuenta_propietario_id: 'ADM-0001',
        cuenta_activa: true,
      }),
    ).toBe('12')
  })

  it('no asigna a un administrador la cuenta de un propietario cliente', () => {
    expect(
      resolverCuentaId({
        id: 'ADM-0001',
        rol: 'administrador',
        cuenta_id: '12',
        cuenta_propietario_id: 'USU-0001',
        cuenta_activa: true,
      }),
    ).toBeNull()
  })

  it('no asigna cuentas inactivas', () => {
    expect(
      resolverCuentaId({
        id: 'ADM-0001',
        rol: 'administrador',
        cuenta_id: '12',
        cuenta_propietario_id: 'ADM-0001',
        cuenta_activa: false,
      }),
    ).toBeNull()
  })
})
