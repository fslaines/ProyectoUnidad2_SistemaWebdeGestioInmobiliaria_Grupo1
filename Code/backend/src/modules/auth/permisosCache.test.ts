import type { QueryResult } from 'pg'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Permisos } from './permisosCache.js'

vi.mock('../../db.js', () => ({ pool: { query: vi.fn() } }))

import { pool } from '../../db.js'
import { invalidarPermisos, obtenerPermisos, resolverPermisos } from './permisosCache.js'

const permisosRol: Permisos = {
  propiedades: true,
  contratos: true,
  inventario: false,
  movimientos: true,
  informes: false,
  reportes: true,
  cierre: true,
  usuarios: false,
  catalogos: true,
}

function resultado(rows: Record<string, unknown>[]): QueryResult {
  return { command: 'SELECT', rowCount: rows.length, oid: 0, fields: [], rows }
}

describe('permisos efectivos', () => {
  beforeEach(() => {
    vi.mocked(pool.query).mockReset()
    invalidarPermisos('asistente')
  })

  it('conserva los permisos predeterminados del rol y reserva catálogos a plataforma', () => {
    expect(resolverPermisos('asistente', permisosRol, null)).toEqual({
      ...permisosRol,
      catalogos: false,
    })
  })

  it('usa los permisos particulares sin modificar la matriz del rol', () => {
    expect(
      resolverPermisos('asistente', permisosRol, {
        propiedades: false,
        contratos: false,
        inventario: true,
        movimientos: false,
        informes: true,
        reportes: false,
        cierre: false,
        usuarios: true,
      }),
    ).toEqual({
      propiedades: false,
      contratos: false,
      inventario: true,
      movimientos: false,
      informes: true,
      reportes: false,
      cierre: false,
      usuarios: true,
      catalogos: false,
    })
  })

  it('falla de forma cerrada si un usuario interno no tiene su matriz persistida', async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([permisosRol]))
      .mockResolvedValueOnce(resultado([]))

    await expect(obtenerPermisos('asistente', 'USU-0002')).rejects.toMatchObject({
      status: 500,
      codigo: 'permisos_usuario_sin_configuracion',
    })
  })

  it('mantiene la matriz guardada aunque cambien los permisos globales del rol', async () => {
    const snapshot = {
      propiedades: false,
      contratos: false,
      inventario: true,
      movimientos: false,
      informes: true,
      reportes: false,
      cierre: false,
      usuarios: true,
    }
    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([{ ...permisosRol, propiedades: true, contratos: true }]))
      .mockResolvedValueOnce(resultado([snapshot]))

    await expect(obtenerPermisos('asistente', 'USU-0002')).resolves.toEqual({
      ...snapshot,
      catalogos: false,
    })
  })

  it('no permite que un override altere los permisos del administrador de plataforma', () => {
    expect(
      resolverPermisos('administrador', permisosRol, {
        propiedades: true,
        contratos: true,
        inventario: true,
        movimientos: true,
        informes: true,
        reportes: true,
        cierre: true,
        usuarios: false,
      }),
    ).toEqual(permisosRol)
  })
})
