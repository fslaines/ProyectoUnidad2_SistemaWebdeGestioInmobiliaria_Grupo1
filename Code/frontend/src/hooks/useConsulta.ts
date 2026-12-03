import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import { mensajeError } from '../lib/formato'

interface EstadoConsulta<T> {
  datos: T | undefined
  // Carga inicial: aún no hay datos que mostrar.
  cargandoInicial: boolean
  // Actualización: hay datos previos visibles mientras llega la nueva respuesta.
  actualizando: boolean
  error: string | null
  recargar: () => Promise<void>
}

/**
 * Consulta con estados de carga inicial, actualización y error. Cierra siempre el estado
 * de carga (también si la petición falla) e ignora respuestas que llegan tarde.
 */
export function useConsulta<T>(consultar: () => Promise<T>, deps: DependencyList, opciones?: { activa?: boolean }): EstadoConsulta<T> {
  const activa = opciones?.activa ?? true
  const [datos, setDatos] = useState<T | undefined>(undefined)
  const [cargando, setCargando] = useState(activa)
  const [error, setError] = useState<string | null>(null)
  const turnoRef = useRef(0)
  const consultarRef = useRef(consultar)
  consultarRef.current = consultar

  const recargar = useCallback(async () => {
    const turno = ++turnoRef.current
    setCargando(true)
    setError(null)
    try {
      const resultado = await consultarRef.current()
      if (turno === turnoRef.current) setDatos(resultado)
    } catch (fallo) {
      if (turno === turnoRef.current) setError(mensajeError(fallo, 'Ocurrió un error al consultar los datos.'))
    } finally {
      if (turno === turnoRef.current) setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (!activa) return
    void recargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activa, ...deps])

  return {
    datos,
    // También cubre el render previo al primer efecto, para no mostrar un "vacío" que aún no es real.
    cargandoInicial: activa && datos === undefined && (cargando || error === null),
    actualizando: cargando && datos !== undefined,
    error,
    recargar,
  }
}
