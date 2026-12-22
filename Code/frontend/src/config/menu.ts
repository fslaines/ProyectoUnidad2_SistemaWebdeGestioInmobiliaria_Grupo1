import type { NombreIcono } from '../components/Icono'
import type { Permisos, Sesion } from '../context/AuthContext'

export interface OpcionMenu {
  etiqueta: string
  // Nombre corto para la barra inferior en móvil.
  corta?: string
  ruta: string
  permiso: keyof Permisos
  icono: NombreIcono
}

export interface GrupoMenu {
  nombre: string
  opciones: OpcionMenu[]
}

export const grupos: GrupoMenu[] = [
  {
    nombre: 'GENERAL',
    opciones: [
      { etiqueta: 'Resumen', ruta: '/resumen', permiso: 'propiedades', icono: 'resumen' },
      { etiqueta: 'Propiedades', ruta: '/propiedades', permiso: 'propiedades', icono: 'casa' },
      { etiqueta: 'Contratos', ruta: '/contratos', permiso: 'contratos', icono: 'contrato' },
      { etiqueta: 'Inventario', ruta: '/inventario', permiso: 'inventario', icono: 'inventario' },
      { etiqueta: 'Estados', ruta: '/estados', permiso: 'catalogos', icono: 'estados' },
    ],
  },
  {
    nombre: 'OPERACIÓN',
    opciones: [
      { etiqueta: 'Ingresos y egresos', corta: 'Ingresos', ruta: '/movimientos', permiso: 'movimientos', icono: 'movimientos' },
      { etiqueta: 'Informes', ruta: '/informes', permiso: 'informes', icono: 'informes' },
    ],
  },
  {
    nombre: 'FINANZAS',
    opciones: [
      { etiqueta: 'Reportes', ruta: '/reportes', permiso: 'reportes', icono: 'reportes' },
      { etiqueta: 'Cierre de mes', corta: 'Cierre', ruta: '/cierre', permiso: 'cierre', icono: 'cierre' },
    ],
  },
  {
    nombre: 'AJUSTES',
    opciones: [{ etiqueta: 'Usuarios y roles', ruta: '/usuarios', permiso: 'usuarios', icono: 'usuarios' }],
  },
]

// Accesos de la barra inferior en móvil, por prioridad: se muestran los primeros permitidos.
const RUTAS_BARRA = ['/resumen', '/propiedades', '/movimientos', '/inventario', '/cierre', '/reportes']

export function opcionesBarra(permisos: Permisos) {
  return RUTAS_BARRA.flatMap((ruta) => opciones.filter((o) => o.ruta === ruta && permisos[o.permiso])).slice(0, 4)
}

const opciones = grupos.flatMap((grupo) => grupo.opciones)

// Pantalla de entrada según el rol: el asistente empieza por su módulo operativo.
export function rutaInicial(sesion: Sesion) {
  if (sesion.rol === 'administrador' && sesion.permisos.usuarios) return '/usuarios'
  if (sesion.rol === 'asistente' && sesion.permisos.movimientos) return '/movimientos'
  return opciones.find((opcion) => sesion.permisos[opcion.permiso])?.ruta ?? null
}

// ¿Puede esta sesión abrir la ruta interna a la que se quería llegar antes del login?
export function destinoPermitido(destino: string, permisos: Permisos) {
  const ruta = destino.split(/[?#]/)[0]
  const opcion = opciones.find((o) => o.ruta === ruta)
  return !!opcion && permisos[opcion.permiso]
}
