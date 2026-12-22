import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueryResult } from 'pg'

vi.mock('../../db.js', () => ({ pool: { query: vi.fn() }, withTransaction: vi.fn() }))

import { pool, withTransaction } from '../../db.js'
import { invalidarPermisos } from '../auth/permisosCache.js'
import { listarUsuariosQuerySchema, permisosAsistenteSchema } from './schemas.js'
import { actualizarPermisosAsistente, crearUsuario, listarUsuariosPaginados, obtenerPermisosAsistente } from './service.js'

function resultado(rows: Record<string, unknown>[]): QueryResult {
  return { command: 'SELECT', rowCount: rows.length, oid: 0, fields: [], rows }
}

const propietario = { id: 'USU-0001', rol: 'propietario', cuentaId: '12' }
const administrador = { id: 'ADM-0001', rol: 'administrador', cuentaId: '12' }
const permisosBase = {
  propiedades: true,
  contratos: false,
  inventario: false,
  movimientos: true,
  informes: false,
  reportes: true,
  cierre: true,
  usuarios: false,
  catalogos: false,
}

describe('permisos por asistente', () => {
  beforeEach(() => {
    vi.mocked(pool.query).mockReset()
    vi.mocked(withTransaction).mockReset()
    invalidarPermisos('asistente')
  })

  it('rechaza explícitamente permisos de catálogos globales', () => {
    expect(permisosAsistenteSchema.safeParse({ ...permisosBase, catalogos: true }).success).toBe(false)
  })

  it('solo permite al propietario consultar asistentes de su propia cuenta', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(resultado([]))

    await expect(obtenerPermisosAsistente('USU-0002', propietario)).rejects.toMatchObject({
      status: 404,
      codigo: 'no_encontrado',
    })
    expect(pool.query).toHaveBeenCalledTimes(1)
  })

  it('limita y busca usuarios del administrador por cuenta sin perder el total de coincidencias', async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([{ total: 21 }]))
      .mockResolvedValueOnce(resultado([{ id: 'USU-0021' }]))
    const filtros = listarUsuariosQuerySchema.parse({ q: 'José', pagina: '99', por_pagina: '10' })

    const respuesta = await listarUsuariosPaginados({ id: 'ADMIN-0001', rol: 'administrador' }, filtros)

    expect(respuesta).toMatchObject({ pagina: 3, por_pagina: 10, total: 21, total_paginas: 3 })
    expect(pool.query.mock.calls[0][0]).toContain('COUNT(DISTINCT u.id)')
    expect(pool.query.mock.calls[0][1]).toEqual(['jose'])
    expect(pool.query.mock.calls[1][1]).toEqual(['jose', 10, 20])
  })

  it('aplica siempre el alcance de cuenta al buscar usuarios como propietario', async () => {
    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([{ total: 1 }]))
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002' }]))
    const filtros = listarUsuariosQuerySchema.parse({ q: 'cuenta', pagina: '1', por_pagina: '25' })

    await listarUsuariosPaginados(propietario, filtros)

    expect(pool.query.mock.calls[0][0]).toContain('uc.cuenta_id = $1')
    expect(pool.query.mock.calls[0][1]).toEqual(['12', 'cuenta'])
    expect(pool.query.mock.calls[1][1]).toEqual(['12', 'cuenta', 25, 0])
  })

  it('no permite solicitar menos de diez resultados por página', () => {
    expect(listarUsuariosQuerySchema.safeParse({ por_pagina: '9' }).success).toBe(false)
  })

  it('usa diez usuarios como tamaño predeterminado de página', () => {
    expect(listarUsuariosQuerySchema.parse({})).toEqual({ q: '', pagina: 1, por_pagina: 10 })
  })

  it('guarda permisos del asistente con el editor y la cuenta de su propietario', async () => {
    const permisoUsuario = {
      propiedades: false,
      contratos: false,
      inventario: true,
      movimientos: true,
      informes: false,
      reportes: false,
      cierre: true,
      usuarios: false,
    }

    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002', rol: 'asistente', propietario_id: propietario.id }]))
      .mockResolvedValueOnce(resultado([{ usuario_id: 'USU-0002' }]))
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002', rol: 'asistente', propietario_id: propietario.id }]))
      .mockResolvedValueOnce(resultado([permisosBase]))
      .mockResolvedValueOnce(resultado([permisoUsuario]))

    await expect(actualizarPermisosAsistente('USU-0002', permisoUsuario, propietario)).resolves.toEqual(permisoUsuario)
    expect(pool.query.mock.calls[1][0]).toContain('ON CONFLICT (usuario_id) DO UPDATE')
    expect(pool.query.mock.calls[1][1]).toEqual(['USU-0002', '12', false, false, true, true, false, false, true, false, propietario.id])
  })

  it('permite al administrador cambiar permisos solo de asistentes de su cartera', async () => {
    const permisosUsuario = {
      propiedades: true,
      contratos: false,
      inventario: false,
      movimientos: true,
      informes: false,
      reportes: true,
      cierre: true,
      usuarios: false,
    }

    vi.mocked(pool.query)
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002', rol: 'asistente', propietario_id: administrador.id }]))
      .mockResolvedValueOnce(resultado([{ usuario_id: 'USU-0002' }]))
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002', rol: 'asistente', propietario_id: administrador.id }]))
      .mockResolvedValueOnce(resultado([permisosBase]))
      .mockResolvedValueOnce(resultado([permisosUsuario]))

    await expect(actualizarPermisosAsistente('USU-0002', permisosUsuario, administrador)).resolves.toEqual(permisosUsuario)
    expect(pool.query.mock.calls[1][1]).toEqual([
      'USU-0002', '12', true, false, false, true, false, true, true, false, administrador.id,
    ])
  })

  it('no permite al administrador cambiar permisos de asistentes de cuentas de clientes', async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      resultado([{ id: 'USU-0002', rol: 'asistente', propietario_id: 'USU-0099' }]),
    )

    await expect(obtenerPermisosAsistente('USU-0002', administrador)).rejects.toMatchObject({
      status: 403,
      codigo: 'sin_permiso',
    })
    expect(pool.query).toHaveBeenCalledTimes(1)
  })

  it('fija los permisos del rol al crear un usuario interno de una cuenta', async () => {
    const cliente = { query: vi.fn() }
    vi.mocked(withTransaction).mockImplementation(async (operacion) => operacion(cliente as never))
    vi.mocked(pool.query).mockResolvedValueOnce(resultado([{ rol: 'asistente' }]))
    cliente.query
      .mockResolvedValueOnce(resultado([{ id: '12' }]))
      .mockResolvedValueOnce(resultado([{ id: 'USU-0002' }]))
      .mockResolvedValueOnce(resultado([]))
      .mockResolvedValueOnce(resultado([{ usuario_id: 'USU-0002' }]))
      .mockResolvedValueOnce(
        resultado([{
          id: 'USU-0002',
          nombre: 'Asistente',
          email: 'asistente@example.test',
          rol: 'asistente',
          activo: true,
          cuenta_id: '12',
        }]),
      )

    await crearUsuario(
      {
        nombre: 'Asistente',
        email: 'asistente@example.test',
        clave: 'clave-segura-123',
        rol: 'asistente',
        cuenta_id: '12',
      },
      { id: 'ADMIN-0001', rol: 'administrador' },
    )

    expect(cliente.query.mock.calls[3][0]).toContain('INSERT INTO permisos_usuario')
    expect(cliente.query.mock.calls[3][1]).toEqual(['USU-0002', '12', 'asistente'])
  })

  it('crea y vincula una cartera privada al registrar otro administrador', async () => {
    const cliente = { query: vi.fn() }
    vi.mocked(withTransaction).mockImplementation(async (operacion) => operacion(cliente as never))
    vi.mocked(pool.query).mockResolvedValueOnce(resultado([{ rol: 'administrador' }]))
    cliente.query
      .mockResolvedValueOnce(resultado([{ id: 'ADM-0002' }]))
      .mockResolvedValueOnce(resultado([{ id: '19' }]))
      .mockResolvedValueOnce(resultado([]))
      .mockResolvedValueOnce(
        resultado([{
          id: 'ADM-0002',
          nombre: 'Administradora',
          email: 'admin@example.test',
          rol: 'administrador',
          cuenta_id: '19',
        }]),
      )

    await crearUsuario(
      {
        nombre: 'Administradora',
        email: 'admin@example.test',
        clave: 'clave-segura-123',
        rol: 'administrador',
      },
      { id: 'ADM-0001', rol: 'administrador' },
    )

    expect(cliente.query.mock.calls[1][0]).toContain('INSERT INTO cuenta')
    expect(cliente.query.mock.calls[1][1]).toEqual(['Cartera de plataforma - Administradora', 'ADM-0002'])
    expect(cliente.query.mock.calls[2][1]).toEqual(['ADM-0002', '19'])
    expect(cliente.query.mock.calls).toHaveLength(4)
  })
})
