import type { Permisos } from '../context/AuthContext'

export interface OpcionMenu {
  etiqueta: string
  ruta: string
  permiso: keyof Permisos
}

export interface GrupoMenu {
  nombre: string
  opciones: OpcionMenu[]
}

export const grupos: GrupoMenu[] = [
  {
    nombre: 'GENERAL',
    opciones: [
      { etiqueta: 'Propiedades', ruta: '/propiedades', permiso: 'propiedades' },
      { etiqueta: 'Contratos', ruta: '/contratos', permiso: 'contratos' },
      { etiqueta: 'Inventario', ruta: '/inventario', permiso: 'inventario' },
    ],
  },
  {
    nombre: 'OPERACIÓN',
    opciones: [
      { etiqueta: 'Ingresos y egresos', ruta: '/movimientos', permiso: 'movimientos' },
      { etiqueta: 'Informes', ruta: '/informes', permiso: 'informes' },
    ],
  },
  {
    nombre: 'FINANZAS',
    opciones: [
      { etiqueta: 'Reportes', ruta: '/reportes', permiso: 'reportes' },
      { etiqueta: 'Cierre de mes', ruta: '/cierre', permiso: 'cierre' },
    ],
  },
  {
    nombre: 'AJUSTES',
    opciones: [{ etiqueta: 'Usuarios y roles', ruta: '/usuarios', permiso: 'usuarios' }],
  },
]
