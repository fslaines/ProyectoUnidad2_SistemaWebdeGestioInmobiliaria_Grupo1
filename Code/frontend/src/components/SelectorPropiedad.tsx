import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { OpcionPropiedad } from '../hooks/useOpcionesPropiedades'

interface SelectorPropiedadProps {
  id: string
  etiqueta: string
  propiedades: OpcionPropiedad[]
  valor: string
  onCambio: (id: string) => void
  error?: string
  /** Las inactivas se muestran marcadas y no se pueden elegir (p. ej. al registrar algo nuevo). */
  bloquearInactivas?: boolean
  className?: string
}

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/**
 * Selector de propiedad con búsqueda: se escribe parte del nombre, del predio o del id y la lista
 * se filtra al instante (combobox, patrón ARIA 1.2). Mismas clases que el selector de administrador.
 */
export function SelectorPropiedad({
  id,
  etiqueta,
  propiedades,
  valor,
  onCambio,
  error,
  bloquearInactivas = false,
  className = 'campo',
}: SelectorPropiedadProps) {
  const idLista = useId()
  const contenedorRef = useRef<HTMLDivElement>(null)
  const [consulta, setConsulta] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)

  const seleccionada = propiedades.find((p) => p.id === valor) ?? null

  const filtradas = useMemo(() => {
    const termino = normalizar(consulta.trim())
    if (!termino) return propiedades
    return propiedades.filter((p) => normalizar(`${p.nombre} ${p.predio ?? ''} ${p.id}`).includes(termino))
  }, [propiedades, consulta])

  const elegible = (p: OpcionPropiedad) => !bloquearInactivas || p.activa

  // Escape cierra la lista sin cerrar el diálogo que la contiene.
  useEffect(() => {
    if (!abierto) return
    function alTeclado(evento: globalThis.KeyboardEvent) {
      if (evento.key !== 'Escape') return
      evento.stopPropagation()
      evento.preventDefault()
      setAbierto(false)
      setConsulta('')
    }
    function alClicFuera(evento: MouseEvent) {
      if (!contenedorRef.current?.contains(evento.target as Node)) {
        setAbierto(false)
        setConsulta('')
      }
    }
    window.addEventListener('keydown', alTeclado, true)
    document.addEventListener('mousedown', alClicFuera)
    return () => {
      window.removeEventListener('keydown', alTeclado, true)
      document.removeEventListener('mousedown', alClicFuera)
    }
  }, [abierto])

  function elegir(propiedad: OpcionPropiedad) {
    if (!elegible(propiedad)) return
    onCambio(propiedad.id)
    setConsulta('')
    setAbierto(false)
  }

  function alTecladoEntrada(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault()
      if (!abierto) {
        setAbierto(true)
        setActivo(0)
        return
      }
      const total = filtradas.length
      if (total === 0) return
      setActivo((actual) => (evento.key === 'ArrowDown' ? (actual + 1) % total : (actual - 1 + total) % total))
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      if (abierto && filtradas[activo]) elegir(filtradas[activo])
    }
  }

  const texto = (p: OpcionPropiedad) => (p.predio ? `${p.nombre} · Predio ${p.predio}` : p.nombre)
  const idActiva = abierto && filtradas[activo] ? `${id}-opcion-${filtradas[activo].id}` : undefined

  return (
    <div className={className} ref={contenedorRef}>
      <label htmlFor={id}>{etiqueta}</label>
      <div className="combobox">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={abierto}
          aria-controls={idLista}
          aria-activedescendant={idActiva}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder="Escribe el nombre o el predio…"
          value={abierto ? consulta : seleccionada ? texto(seleccionada) : consulta}
          onChange={(evento) => {
            setConsulta(evento.target.value)
            setAbierto(true)
            setActivo(0)
          }}
          onFocus={(evento) => evento.target.select()}
          onClick={() => setAbierto(true)}
          onBlur={() => {
            setAbierto(false)
            setConsulta('')
          }}
          onKeyDown={alTecladoEntrada}
        />
        {abierto && (
          <ul className="combobox__lista" role="listbox" id={idLista} aria-label="Propiedades">
            {filtradas.length === 0 ? (
              <li className="combobox__vacio" role="presentation">
                Ninguna propiedad coincide con «{consulta}».
              </li>
            ) : (
              filtradas.map((propiedad, indice) => (
                <li
                  key={propiedad.id}
                  id={`${id}-opcion-${propiedad.id}`}
                  role="option"
                  aria-selected={propiedad.id === valor}
                  aria-disabled={!elegible(propiedad) || undefined}
                  className={`combobox__opcion${indice === activo ? ' combobox__opcion--activa' : ''}${elegible(propiedad) ? '' : ' combobox__opcion--inactiva'}`}
                  onMouseDown={(evento) => {
                    evento.preventDefault()
                    elegir(propiedad)
                  }}
                  onMouseEnter={() => setActivo(indice)}
                >
                  <span>{propiedad.nombre}</span>
                  <span className="combobox__detalle">
                    {propiedad.predio ? `Predio ${propiedad.predio}` : propiedad.id}
                    {propiedad.activa ? '' : ' · Inactiva'}
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {error && (
        <p className="campo-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
