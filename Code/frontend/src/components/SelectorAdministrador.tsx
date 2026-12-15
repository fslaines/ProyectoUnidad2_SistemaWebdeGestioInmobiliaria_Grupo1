import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { api } from '../api/cliente'
import { errorDocumento, limpiarDocumento } from '../lib/documento'
import { camposError, mensajeError } from '../lib/formato'

export interface AdministradorPropiedad {
  id: string
  nombre: string
  cedula: string | null
  telefono: string | null
  email: string | null
  es_propietario: boolean
}

interface SelectorAdministradorProps {
  id: string
  /** Dueño del inmueble. Para una sesión de propietario puede ir null: el servidor usa la sesión. */
  propietarioId: string | null
  /** true cuando la sesión es de un propietario (no necesita elegir dueño antes). */
  sesionEsPropietario: boolean
  valor: string
  onCambio: (id: string) => void
  onBlur?: () => void
  error?: string
  deshabilitado?: boolean
  inputRef?: (elemento: HTMLInputElement | null) => void
  /** Qué falta elegir antes de poder consultar administradores. */
  avisoSinPropietario?: string
}

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

type CamposNuevo = { nombre: string; cedula: string; telefono: string; email: string }
const NUEVO_VACIO: CamposNuevo = { nombre: '', cedula: '', telefono: '', email: '' }

/**
 * «Administrador a cargo»: combobox con búsqueda (patrón ARIA 1.2) y registro en línea de un
 * administrador nuevo, que queda seleccionado sin perder lo escrito en el resto del formulario.
 */
export function SelectorAdministrador({
  id,
  propietarioId,
  sesionEsPropietario,
  valor,
  onCambio,
  onBlur,
  error,
  deshabilitado,
  inputRef,
  avisoSinPropietario = 'Elige primero a qué propietario pertenece el inmueble.',
}: SelectorAdministradorProps) {
  const idLista = useId()
  const idAyuda = useId()
  const idEstado = useId()
  const contenedorRef = useRef<HTMLDivElement>(null)
  const entradaRef = useRef<HTMLInputElement | null>(null)

  const puedeConsultar = sesionEsPropietario || !!propietarioId
  const [opciones, setOpciones] = useState<AdministradorPropiedad[] | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [consulta, setConsulta] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)
  const [anuncio, setAnuncio] = useState('')

  // Registro en línea
  const [registrando, setRegistrando] = useState(false)
  const [nuevo, setNuevo] = useState<CamposNuevo>(NUEVO_VACIO)
  const [erroresNuevo, setErroresNuevo] = useState<Partial<Record<keyof CamposNuevo, string>>>({})
  const [errorNuevo, setErrorNuevo] = useState<string | null>(null)
  const [guardandoNuevo, setGuardandoNuevo] = useState(false)
  const nombreNuevoRef = useRef<HTMLInputElement>(null)

  const valorRef = useRef(valor)
  valorRef.current = valor
  const onCambioRef = useRef(onCambio)
  onCambioRef.current = onCambio

  async function cargar() {
    setErrorCarga(null)
    try {
      const { data } = await api.get<AdministradorPropiedad[]>('/administradores', {
        params: propietarioId ? { propietario_id: propietarioId } : {},
      })
      setOpciones(data)
      // Si cambió el dueño, una selección de otro directorio deja de valer.
      if (valorRef.current && !data.some((a) => a.id === valorRef.current)) {
        onCambioRef.current('')
        setAnuncio('El administrador elegido no corresponde a este propietario. Elige otro.')
      }
    } catch (e) {
      setOpciones([])
      setErrorCarga(mensajeError(e, 'No se pudo cargar la lista de administradores.'))
    }
  }

  useEffect(() => {
    if (!puedeConsultar) {
      setOpciones(null)
      return
    }
    void cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propietarioId, puedeConsultar])

  const seleccionado = opciones?.find((a) => a.id === valor) ?? null

  const filtradas = useMemo(() => {
    const termino = normalizar(consulta.trim())
    const lista = opciones ?? []
    if (!termino) return lista
    return lista.filter((a) => normalizar(`${a.nombre} ${a.cedula ?? ''} ${a.email ?? ''}`).includes(termino))
  }, [opciones, consulta])

  // Escape cierra la lista sin cerrar el diálogo (que escucha Escape en document, fase de captura).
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

  function elegir(administrador: AdministradorPropiedad) {
    onCambio(administrador.id)
    setConsulta('')
    setAbierto(false)
    setAnuncio(`${administrador.nombre} seleccionado.`)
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
      // Enter elige la opción activa y nunca envía el formulario desde este campo.
      evento.preventDefault()
      if (abierto && filtradas[activo]) elegir(filtradas[activo])
    }
  }

  function textoOpcion(a: AdministradorPropiedad) {
    return a.es_propietario ? `${a.nombre} (propietario: la administra él mismo)` : a.nombre
  }

  // ---------- Registro en línea ----------
  function abrirRegistro() {
    setRegistrando(true)
    setNuevo({ ...NUEVO_VACIO, nombre: consulta.trim() })
    setErroresNuevo({})
    setErrorNuevo(null)
    setAbierto(false)
    requestAnimationFrame(() => nombreNuevoRef.current?.focus())
  }

  function cerrarRegistro() {
    setRegistrando(false)
    requestAnimationFrame(() => entradaRef.current?.focus())
  }

  function validarNuevo(campos: CamposNuevo) {
    const errores: Partial<Record<keyof CamposNuevo, string>> = {}
    if (!campos.nombre.trim()) errores.nombre = 'Escribe el nombre de quien administrará la propiedad.'
    const errorCedula = errorDocumento(campos.cedula)
    if (errorCedula) errores.cedula = errorCedula
    if (campos.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(campos.email.trim())) {
      errores.email = 'Escribe un correo válido, por ejemplo nombre@dominio.com.'
    }
    return errores
  }

  async function guardarNuevo() {
    const errores = validarNuevo(nuevo)
    setErroresNuevo(errores)
    setErrorNuevo(null)
    if (Object.keys(errores).length) {
      const primero = Object.keys(errores)[0]
      document.getElementById(`${id}-nuevo-${primero}`)?.focus()
      return
    }
    setGuardandoNuevo(true)
    try {
      const { data } = await api.post<AdministradorPropiedad>('/administradores', {
        ...(propietarioId && { propietario_id: propietarioId }),
        nombre: nuevo.nombre,
        cedula: nuevo.cedula,
        telefono: nuevo.telefono,
        email: nuevo.email,
      })
      setOpciones((actuales) => [...(actuales ?? []), data])
      onCambio(data.id)
      setRegistrando(false)
      setNuevo(NUEVO_VACIO)
      setAnuncio(`${data.nombre} quedó registrado y seleccionado como administrador a cargo.`)
      requestAnimationFrame(() => entradaRef.current?.focus())
    } catch (e) {
      const porCampo = camposError(e) as Partial<Record<keyof CamposNuevo, string>>
      setErroresNuevo(porCampo)
      setErrorNuevo(mensajeError(e, 'No se pudo registrar al administrador.'))
    } finally {
      setGuardandoNuevo(false)
    }
  }

  // Enter dentro del registro guarda al administrador, no el formulario principal.
  function alTecladoNuevo(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'Enter') {
      evento.preventDefault()
      void guardarNuevo()
    }
  }

  const bloqueado = deshabilitado || !puedeConsultar
  const describedBy = [idAyuda, error ? `${id}-error` : null].filter(Boolean).join(' ')
  const idActiva = abierto && filtradas[activo] ? `${id}-opcion-${filtradas[activo].id}` : undefined

  return (
    <div className="campo selector-admin" ref={contenedorRef}>
      <label htmlFor={id}>Administrador a cargo *</label>
      <div className="combobox">
        <input
          id={id}
          ref={(el) => {
            entradaRef.current = el
            inputRef?.(el)
          }}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={abierto}
          aria-controls={idLista}
          aria-activedescendant={idActiva}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          disabled={bloqueado}
          placeholder={!puedeConsultar ? avisoSinPropietario : opciones === null ? 'Cargando…' : 'Busca por nombre o cédula'}
          value={abierto ? consulta : seleccionado ? textoOpcion(seleccionado) : consulta}
          onChange={(evento) => {
            setConsulta(evento.target.value)
            setAbierto(true)
            setActivo(0)
            if (valor) onCambio('')
          }}
          onClick={() => setAbierto(true)}
          onBlur={() => {
            setAbierto(false)
            onBlur?.()
          }}
          onKeyDown={alTecladoEntrada}
        />
        {abierto && !bloqueado && (
          <ul className="combobox__lista" role="listbox" id={idLista} aria-label="Administradores disponibles">
            {filtradas.length === 0 ? (
              <li className="combobox__vacio" role="presentation">
                {opciones === null ? 'Cargando…' : 'Nadie coincide. Usa «Registrar administrador de la propiedad».'}
              </li>
            ) : (
              filtradas.map((administrador, indice) => (
                <li
                  key={administrador.id}
                  id={`${id}-opcion-${administrador.id}`}
                  role="option"
                  aria-selected={administrador.id === valor}
                  className={`combobox__opcion${indice === activo ? ' combobox__opcion--activa' : ''}`}
                  // mousedown evita que el campo pierda el foco antes de elegir.
                  onMouseDown={(evento) => {
                    evento.preventDefault()
                    elegir(administrador)
                  }}
                  onMouseEnter={() => setActivo(indice)}
                >
                  <span>{administrador.nombre}</span>
                  <span className="combobox__detalle">
                    {administrador.es_propietario ? 'Propietario: la administra él mismo' : administrador.cedula ? `${administrador.cedula.length === 13 ? 'RUC' : 'Cédula'} ${administrador.cedula}` : 'Administrador registrado'}
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <p className="campo-ayuda" id={idAyuda}>
        {!puedeConsultar
          ? avisoSinPropietario
          : 'Puede ser el propio propietario o una persona registrada. No recibe acceso de administrador del sistema.'}
      </p>
      {error && (
        <p className="campo-error" id={`${id}-error`}>
          {error}
        </p>
      )}
      {errorCarga && (
        <p className="campo-error">
          {errorCarga}{' '}
          <button type="button" className="boton-enlace" onClick={() => void cargar()}>
            Reintentar
          </button>
        </p>
      )}
      <p className="sr-only" role="status" id={idEstado}>
        {anuncio}
      </p>

      {!registrando ? (
        <button type="button" className="boton-enlace selector-admin__registrar" onClick={abrirRegistro} disabled={bloqueado}>
          + Registrar administrador de la propiedad
        </button>
      ) : (
        <div className="registro-admin" role="group" aria-labelledby={`${id}-registro-titulo`}>
          <p className="registro-admin__titulo" id={`${id}-registro-titulo`}>
            Registrar administrador de la propiedad
          </p>
          <div className="rejilla-formulario">
            {(
              [
                ['nombre', 'Nombre completo *', 'text', 'name'],
                ['cedula', 'Cédula o RUC', 'text', 'off'],
                ['telefono', 'Teléfono', 'tel', 'tel'],
                ['email', 'Correo electrónico', 'email', 'email'],
              ] as const
            ).map(([campo, etiqueta, tipo, autocompletar]) => {
              const idCampo = `${id}-nuevo-${campo}`
              const errorCampo = erroresNuevo[campo]
              return (
                <div className="campo" key={campo}>
                  <label htmlFor={idCampo}>{etiqueta}</label>
                  <input
                    id={idCampo}
                    ref={campo === 'nombre' ? nombreNuevoRef : undefined}
                    type={tipo}
                    autoComplete={autocompletar}
                    inputMode={campo === 'cedula' ? 'numeric' : undefined}
                    placeholder={campo === 'cedula' ? '10 dígitos, o 13 si es RUC' : undefined}
                    value={nuevo[campo]}
                    aria-invalid={errorCampo ? true : undefined}
                    aria-describedby={errorCampo ? `${idCampo}-error` : undefined}
                    onChange={(evento) => {
                      const texto = campo === 'cedula' ? limpiarDocumento(evento.target.value) : evento.target.value
                      const siguiente = { ...nuevo, [campo]: texto }
                      setNuevo(siguiente)
                      if (errorCampo) setErroresNuevo((actual) => ({ ...actual, [campo]: validarNuevo(siguiente)[campo] }))
                    }}
                    onBlur={() => setErroresNuevo((actual) => ({ ...actual, [campo]: validarNuevo(nuevo)[campo] }))}
                    onKeyDown={alTecladoNuevo}
                  />
                  {errorCampo && (
                    <p className="campo-error" id={`${idCampo}-error`}>
                      {errorCampo}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          {errorNuevo && (
            <p className="alerta alerta--error" role="alert">
              {errorNuevo}
            </p>
          )}
          <div className="registro-admin__acciones">
            <button type="button" className="boton-secundario boton-pequeno" onClick={cerrarRegistro} disabled={guardandoNuevo}>
              Cancelar
            </button>
            <button type="button" className="boton-pequeno" onClick={() => void guardarNuevo()} disabled={guardandoNuevo} aria-busy={guardandoNuevo}>
              {guardandoNuevo ? 'Guardando…' : 'Guardar y seleccionar'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
