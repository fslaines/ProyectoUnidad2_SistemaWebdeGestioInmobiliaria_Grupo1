import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueryResult } from 'pg'

vi.mock('../../db.js', () => ({ pool: { query: vi.fn() }, withTransaction: vi.fn() }))

import { pool } from '../../db.js'
import { listarPropietarios } from './service.js'

function resultado(rows: Record<string, unknown>[]): QueryResult {
  return { command: 'SELECT', rowCount: rows.length, oid: 0, fields: [], rows }
}

describe('propietario de la cartera', () => {
  beforeEach(() => {
    vi.mocked(pool.query).mockReset()
  })

  it('devuelve al administrador como propietario de su propia cuenta', async () => {
    const propietario = { id: 'ADM-0001', nombre: 'Administrador' }
    vi.mocked(pool.query).mockResolvedValueOnce(resultado([propietario]))

    await expect(
      listarPropietarios({ id: propietario.id, rol: 'administrador', cuentaId: '12' }),
    ).resolves.toEqual([propietario])

    expect(pool.query.mock.calls[0][0]).toContain('JOIN usuario_cuenta')
    expect(pool.query.mock.calls[0][0]).toContain('WHERE c.id = $1')
    expect(pool.query.mock.calls[0][0]).not.toContain("rol = 'propietario'")
    expect(pool.query.mock.calls[0][1]).toEqual(['12'])
  })
})
