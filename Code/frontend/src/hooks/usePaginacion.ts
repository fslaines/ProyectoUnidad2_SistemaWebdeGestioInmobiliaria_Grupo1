import { useMemo, useState } from 'react'

export function usePaginacion<T>(items: T[], porPagina = 10) {
  const [paginaSolicitada, setPaginaSolicitada] = useState(1)
  const totalPaginas = Math.max(1, Math.ceil(items.length / porPagina))
  const pagina = Math.min(paginaSolicitada, totalPaginas)

  const itemsPagina = useMemo(
    () => items.slice((pagina - 1) * porPagina, pagina * porPagina),
    [items, pagina, porPagina],
  )

  return {
    pagina,
    totalPaginas,
    itemsPagina,
    irAPagina: setPaginaSolicitada,
    siguiente: () => setPaginaSolicitada((p) => Math.min(p + 1, totalPaginas)),
    anterior: () => setPaginaSolicitada((p) => Math.max(p - 1, 1)),
  }
}
