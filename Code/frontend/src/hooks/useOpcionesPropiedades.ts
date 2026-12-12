import { api } from '../api/cliente'
import { useConsulta } from './useConsulta'

export interface OpcionPropiedad {
  id: string
  predio: string
  nombre: string
  // Código del catálogo de estados (editable en «Estados»): libre, rentada, mantenimiento, ...
  estado: string
  tipo_renta: string | null
  propietario_id: string
  // Inactiva: se ve en filtros e historial, pero no admite registros nuevos.
  activa: boolean
}

// Propiedades visibles para la sesión (un propietario solo ve las suyas), para cualquier rol operativo.
export function useOpcionesPropiedades() {
  return useConsulta(() => api.get<OpcionPropiedad[]>('/propiedades/opciones').then((r) => r.data), [])
}
