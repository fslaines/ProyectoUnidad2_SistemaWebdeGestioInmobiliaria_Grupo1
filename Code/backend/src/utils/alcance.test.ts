import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueryResult } from 'pg'

vi.mock('../db.js', () => ({ pool: { query: vi.fn() } }))

import { pool } from '../db.js'
import { asegurarAccesoPropiedad, filtrarPorCuenta } from './alcance.js'
import { ErrorHttp } from './ErrorHttp.js'

describe('alcance por cuenta', () => {
  beforeEach(() => {
    vi.mocked(pool.query).mockReset()
  })

  it('añade el filtro de cuenta después de los filtros existentes', () => {
    const condiciones = ['p.activa = $1']
    const valores: unknown[] = [true]

    filtrarPorCuenta({ id: 'USU-0002', rol: 'asistente', cuentaId: '12' }, 'p.id', condiciones, valores)

    expect(valores).toEqual([true, '12'])
    expect(condiciones).toEqual(['p.activa = $1', 'p.id IN (SELECT id FROM propiedad WHERE cuenta_id = $2)'])
  })

  it('permite al administrador operar dentro de su cartera interna', () => {
    const condiciones: string[] = []
    const valores: unknown[] = []

    filtrarPorCuenta({ id: 'USU-0001', rol: 'administrador', cuentaId: '12' }, 'p.id', condiciones, valores)

    expect(valores).toEqual(['12'])
    expect(condiciones).toEqual(['p.id IN (SELECT id FROM propiedad WHERE cuenta_id = $1)'])
  })

  it('rechaza el acceso a carteras cuando la sesión de administrador no tiene una cuenta propia', () => {
    expect(() => filtrarPorCuenta({ id: 'USU-0001', rol: 'administrador', cuentaId: null }, 'p.id', [], [])).toThrow(
      expect.objectContaining({ status: 403, codigo: 'sin_permiso' }),
    )
  })

  it('no permite acceder a una propiedad perteneciente a otra cuenta', async () => {
    const resultado: QueryResult = {
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
      rows: [{ id: 'PRO-0001', cuenta_id: '13', propietario_id: 'USU-0003', estado: 'libre', tipo_renta: null, activa: true }],
    }
    vi.mocked(pool.query).mockResolvedValueOnce(resultado)

    await expect(
      asegurarAccesoPropiedad({ id: 'USU-0002', rol: 'propietario', cuentaId: '12' }, 'PRO-0001'),
    ).rejects.toMatchObject({ status: 404, codigo: 'no_encontrado' })
  })

  it('permite una propiedad de la cuenta activa', async () => {
    const resultado: QueryResult = {
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
      rows: [{ id: 'PRO-0001', cuenta_id: '12', propietario_id: 'USU-0002', estado: 'libre', tipo_renta: null, activa: true }],
    }
    vi.mocked(pool.query).mockResolvedValueOnce(resultado)

    await expect(
      asegurarAccesoPropiedad({ id: 'USU-0002', rol: 'propietario', cuentaId: '12' }, 'PRO-0001'),
    ).resolves.toMatchObject({ id: 'PRO-0001', cuenta_id: '12' })
  })

  it('falla cerrada si el usuario no tiene cuenta', () => {
    expect(() => filtrarPorCuenta({ id: 'USU-0002', rol: 'asistente', cuentaId: null }, 'p.id', [], [])).toThrow(ErrorHttp)
  })
})
