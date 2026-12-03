import { api } from '../api/cliente'
import { useConsulta } from './useConsulta'

export interface OpcionPropiedad {
  id: string
  nombre: string
}

// id y nombre de las propiedades, disponible para cualquier rol operativo (también el asistente).
export function useOpcionesPropiedades() {
  return useConsulta(() => api.get<OpcionPropiedad[]>('/propiedades/opciones').then((r) => r.data), [])
}
