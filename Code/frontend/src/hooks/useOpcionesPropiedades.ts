import { api } from '../api/cliente'
import { useConsulta } from './useConsulta'

export interface OpcionPropiedad {
  id: string
  nombre: string
  estado: 'rentada' | 'libre' | 'mantenimiento'
  tipo_renta: string | null
  propietario_id: string
}

// Propiedades visibles para la sesión (un propietario solo ve las suyas), para cualquier rol operativo.
export function useOpcionesPropiedades() {
  return useConsulta(() => api.get<OpcionPropiedad[]>('/propiedades/opciones').then((r) => r.data), [])
}
