import { useEffect, useState } from 'react'
import { api } from '../api/cliente'

export interface OpcionCatalogo {
  codigo: string
  etiqueta: string
  // Solo en los catálogos de estados: un estado inactivo ya no se ofrece en los formularios.
  activo?: boolean
}

export interface Catalogos {
  clasificacion: OpcionCatalogo[]
  tipoRenta: OpcionCatalogo[]
  tipoContrato: OpcionCatalogo[]
  estadoBien: OpcionCatalogo[]
  categoriaMovimiento: (OpcionCatalogo & { tipo: 'ingreso' | 'egreso'; es_alquiler?: boolean })[]
  tipoNovedad: OpcionCatalogo[]
  estadoPropiedad: OpcionCatalogo[]
}

// Etiqueta legible de un código usando el catálogo (con tildes y mayúsculas correctas).
export function etiquetaCatalogo(lista: OpcionCatalogo[] | undefined, codigo: string | null | undefined) {
  if (!codigo) return '—'
  const etiqueta = lista?.find((opcion) => opcion.codigo === codigo)?.etiqueta
  if (etiqueta) return etiqueta
  const texto = codigo.replace(/_/g, ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function useCatalogos() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null)

  useEffect(() => {
    api.get<Catalogos>('/catalogos').then((respuesta) => setCatalogos(respuesta.data))
  }, [])

  return catalogos
}
