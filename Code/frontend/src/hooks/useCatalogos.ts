import { useEffect, useState } from 'react'
import { api } from '../api/cliente'

export interface OpcionCatalogo {
  codigo: string
  etiqueta: string
}

export interface Catalogos {
  clasificacion: OpcionCatalogo[]
  tipoRenta: OpcionCatalogo[]
  tipoContrato: OpcionCatalogo[]
  estadoBien: OpcionCatalogo[]
  categoriaMovimiento: (OpcionCatalogo & { tipo: 'ingreso' | 'egreso' })[]
  tipoNovedad: OpcionCatalogo[]
}

export function useCatalogos() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null)

  useEffect(() => {
    api.get<Catalogos>('/catalogos').then((respuesta) => setCatalogos(respuesta.data))
  }, [])

  return catalogos
}
