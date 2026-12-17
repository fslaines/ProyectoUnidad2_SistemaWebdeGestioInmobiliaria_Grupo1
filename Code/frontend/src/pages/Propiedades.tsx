import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { api } from '../api/cliente'
import { CamposContrato } from '../components/CamposContrato'
import { AvisoConfirmacion } from '../components/Confirmacion'
import { Confirmacion, Dialogo } from '../components/Dialogo'
import { ErrorCampo, propsCampo } from '../components/ErrorCampo'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { Icono } from '../components/Icono'
import type { AlertaContrato } from '../components/AvisosVencimiento'
import { MenuAcciones } from '../components/MenuAcciones'
import { SeccionContratoPropiedad } from '../components/SeccionContratoPropiedad'
import { TarjetaPropiedad } from '../components/TarjetaPropiedad'
import { useAuth } from '../context/AuthContext'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConfirmacion } from '../hooks/useConfirmacion'
import { faltaVerificarPdf, useConfirmacionPdf } from '../hooks/useConfirmacionPdf'
import { useConsulta } from '../hooks/useConsulta'
import { useContratoDePropiedad } from '../hooks/useContratoDePropiedad'
import type { CambioPdf, InmuebleLeido } from '../hooks/useDatosPdf'
import { esquemaDatosContrato, formDataContrato, VALORES_INICIALES_CONTRATO, type DatosContrato, type DatosContratoEntrada } from '../lib/contrato'
import { camposError, conMayuscula, fecha, hoyIso, mensajeError } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'

interface Propiedad {
  id: string
  predio: string
  nombre: string
  ubicacion: string
  clasificacion: string
  metros_cuadrados: string
  infraestructura: string | null
  tipo_renta: string | null
  // Código del catálogo de estados (editable en «Estados»)
  estado: string
  activa: boolean
  propietario_id: string
  propietario_nombre: string
  // Persona a cargo según el contrato de administración vigente (null si no hay).
  administrador_nombre: string | null
  administrador_es_propietario: boolean | null
}

interface OpcionPropietario {
  id: string
  nombre: string
}

interface PeriodoModalidad {
  id: string
  tipo_renta: string
  desde: string
  hasta: string | null
}

// Número de predio (clave catastral): distingue a cada inmueble y no puede repetirse.
const esquemaPredio = z
  .string()
  .trim()
  .min(1, 'Escribe el número de predio (clave catastral), por ejemplo 0101-001-001')
  .max(30, 'El número de predio admite hasta 30 caracteres')
  .regex(/^[A-Za-z0-9][A-Za-z0-9.\-/ ]*$/, 'Usa solo letras, números, guiones, puntos o barras')

// El administrador del sistema elige el dueño; para un propietario el servidor usa su sesión.
function crearEsquemaPropiedad(elegirPropietario: boolean) {
  return z
    .object({
      propietario_id: z.string().optional(),
      predio: esquemaPredio,
      nombre: z.string().trim().min(1, 'Escribe un nombre que identifique el inmueble, por ejemplo «Depto. Centro 101»'),
      ubicacion: z.string().trim().min(1, 'Escribe la dirección o el sector del inmueble'),
      clasificacion: z.string().min(1, 'Elige la clasificación del inmueble'),
      metros_cuadrados: z.coerce
        .number({ message: 'Escribe la superficie en números, por ejemplo 72.5' })
        .positive('La superficie debe ser mayor a 0 m²'),
      infraestructura: z.string().optional(),
      estado: z.string().min(1, 'Elige el estado de la propiedad'),
      tipo_renta: z.string().optional(),
    })
    .superRefine((datos, ctx) => {
      if (datos.estado === 'rentada' && !datos.tipo_renta) {
        ctx.addIssue({ code: 'custom', path: ['tipo_renta'], message: 'Una propiedad rentada necesita tipo de renta: elige uno de la lista' })
      }
      if (elegirPropietario && !datos.propietario_id) {
        ctx.addIssue({ code: 'custom', path: ['propietario_id'], message: 'Elige a qué propietario pertenece el inmueble' })
      }
    })
}

type FormularioPropiedad = z.output<ReturnType<typeof crearEsquemaPropiedad>>
type FormularioPropiedadEntrada = z.input<ReturnType<typeof crearEsquemaPropiedad>>
const CAMPOS_PROPIEDAD = ['propietario_id', 'predio', 'nombre', 'ubicacion', 'clasificacion', 'metros_cuadrados', 'infraestructura', 'estado', 'tipo_renta'] as const

type CampoFicha = 'predio' | 'nombre' | 'ubicacion' | 'clasificacion' | 'metros_cuadrados' | 'infraestructura'

const esquemaEditarPropiedad = z.object({
  propietario_id: z.string().optional(),
  predio: esquemaPredio,
  nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
  ubicacion: z.string().trim().min(1, 'La ubicación es obligatoria'),
  clasificacion: z.string().min(1, 'Selecciona una clasificación'),
  metros_cuadrados: z.coerce.number({ message: 'Ingresa un número' }).positive('Debe ser mayor a 0'),
  infraestructura: z.string().optional(),
  estado: z.string().min(1, 'Elige el estado de la propiedad'),
})

type FormularioEditarPropiedad = z.output<typeof esquemaEditarPropiedad>
type FormularioEditarPropiedadEntrada = z.input<typeof esquemaEditarPropiedad>

const esquemaModalidad = z.object({
  tipo_renta: z.string().min(1, 'Selecciona un tipo de renta'),
  desde: z.string().min(1, 'La fecha es obligatoria'),
})

type FormularioModalidad = z.infer<typeof esquemaModalidad>

// Color de los estados conocidos; los creados en «Estados» se muestran en gris.
const CLASE_ESTADO: Record<string, string> = {
  rentada: 'etiqueta--activo',
  libre: 'etiqueta--info',
  mantenimiento: 'etiqueta--advertencia',
}
const claseEstado = (estado: string) => CLASE_ESTADO[estado] ?? 'etiqueta--neutral'

const POR_PAGINA = 8

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function Propiedades() {
  const catalogos = useCatalogos()
  // Los filtros viven en la URL: se conservan al editar, paginar, recargar o volver desde otra pantalla.
  const [params, setParams] = useSearchParams()
  const busqueda = params.get('q') ?? ''
  const filtroTipoRenta = params.get('tipo_renta') ?? ''
  const filtroEstado = params.get('estado') ?? ''
  // Activas / inactivas (baja lógica). Vacío = todas.
  const filtroActiva = params.get('activa') ?? ''
  const paginaSolicitada = Math.max(1, Number(params.get('pagina')) || 1)

  function actualizarParam(clave: string, valor: string) {
    setParams(
      (actual) => {
        const siguiente = new URLSearchParams(actual)
        if (valor) siguiente.set(clave, valor)
        else siguiente.delete(clave)
        if (clave !== 'pagina') siguiente.delete('pagina')
        return siguiente
      },
      { replace: true },
    )
  }

  function limpiarFiltros() {
    setParams(new URLSearchParams(), { replace: true })
  }

  const consulta = useConsulta(
    () =>
      api
        .get<Propiedad[]>('/propiedades', {
          params: {
            ...(filtroTipoRenta && { tipo_renta: filtroTipoRenta }),
            ...(filtroEstado && { estado: filtroEstado }),
            ...(filtroActiva && { activa: filtroActiva }),
          },
        })
        .then((r) => r.data),
    [filtroTipoRenta, filtroEstado, filtroActiva],
  )
  const propiedades = useMemo(() => consulta.datos ?? [], [consulta.datos])

  // Tarjetas (por defecto) o tabla: se recuerda la última elección.
  const [vista, setVista] = useState<'tarjetas' | 'tabla'>(() => (localStorage.getItem('vista-propiedades') === 'tabla' ? 'tabla' : 'tarjetas'))
  function cambiarVista(nueva: 'tarjetas' | 'tabla') {
    localStorage.setItem('vista-propiedades', nueva)
    setVista(nueva)
  }

  const filtradas = useMemo(() => {
    const termino = normalizar(busqueda.trim())
    if (!termino) return propiedades
    return propiedades.filter((p) => normalizar(`${p.nombre} ${p.predio} ${p.ubicacion}`).includes(termino))
  }, [propiedades, busqueda])

  const hayFiltros = !!(busqueda || filtroTipoRenta || filtroEstado || filtroActiva)
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const pagina = Math.min(paginaSolicitada, totalPaginas)
  const itemsPagina = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  const kpis = useMemo(
    () => ({
      total: propiedades.length,
      rentadas: propiedades.filter((p) => p.estado === 'rentada').length,
      libres: propiedades.filter((p) => p.estado === 'libre').length,
      mantenimiento: propiedades.filter((p) => p.estado === 'mantenimiento').length,
      inactivas: propiedades.filter((p) => !p.activa).length,
    }),
    [propiedades],
  )

  const { mensaje: confirmacion, confirmar } = useConfirmacion()

  // ---------- Alta: la propiedad y, si se marca, su contrato ----------
  const { sesion } = useAuth()
  const puedeRegistrarContratos = !!sesion?.permisos.contratos
  // Vencimientos para las tarjetas. Si la consulta falla, el listado sigue funcionando sin ese dato.
  const alertas = useConsulta(() => api.get<AlertaContrato[]>('/alertas/contratos').then((r) => r.data), [], {
    activa: puedeRegistrarContratos,
  })
  // Un propietario registra a su nombre; el administrador del sistema (u otro rol autorizado) elige el dueño.
  const sesionEsPropietario = sesion?.rol === 'propietario'
  const [modalAltaAbierto, setModalAltaAbierto] = useState(false)
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const [agregarContrato, setAgregarContrato] = useState(false)
  const [archivoContrato, setArchivoContrato] = useState<File | null>(null)
  const [errorArchivoContrato, setErrorArchivoContrato] = useState<string | null>(null)
  const [guardandoAlta, setGuardandoAlta] = useState(false)
  // Si la propiedad se guardó pero el contrato no, el reintento solo envía el contrato (sin duplicar la propiedad).
  const [propiedadCreada, setPropiedadCreada] = useState<{ id: string; nombre: string } | null>(null)
  const seccionContratoRef = useRef<HTMLFieldSetElement>(null)
  const formularioAltaRef = useRef<HTMLFormElement>(null)

  // Se cargan al entrar: sin un propietario activo no se puede empezar a registrar propiedades.
  const consultaPropietarios = useConsulta(
    () => api.get<OpcionPropietario[]>('/propiedades/propietarios').then((r) => r.data),
    [],
    { activa: !sesionEsPropietario },
  )
  const propietarios = consultaPropietarios.datos
  const errorPropietarios = consultaPropietarios.error
  const sinPropietarios = !sesionEsPropietario && propietarios?.length === 0
  // Mientras no se sepa si hay propietarios tampoco se abre el formulario (salvo error, para poder reintentar).
  const altaBloqueada = !sesionEsPropietario && !errorPropietarios && !propietarios?.length

  const esquemaPropiedad = useMemo(() => crearEsquemaPropiedad(!sesionEsPropietario), [sesionEsPropietario])
  const formPropiedad = useForm<FormularioPropiedadEntrada, unknown, FormularioPropiedad>({
    resolver: zodResolver(esquemaPropiedad),
    defaultValues: { estado: 'libre' },
    // Cada campo se valida al salir de él y, desde entonces, a cada cambio.
    mode: 'onTouched',
    // El foco al primer error se maneja a mano: hay dos formularios y el PDF en el mismo diálogo.
    shouldFocusError: false,
  })
  const {
    register,
    reset,
    watch,
    formState: { errors },
  } = formPropiedad
  const estadoSeleccionado = watch('estado')
  const tipoRentaSeleccionado = watch('tipo_renta')
  const propietarioSeleccionado = watch('propietario_id')

  const formContrato = useForm<DatosContratoEntrada, unknown, DatosContrato>({
    resolver: zodResolver(esquemaDatosContrato),
    defaultValues: VALORES_INICIALES_CONTRATO,
    mode: 'onTouched',
    shouldFocusError: false,
  })

  const confirmacionPdf = useConfirmacionPdf(formContrato.control, archivoContrato)

  // Libre: no admite contrato. Lo ya escrito en el contrato se conserva por si vuelve a un estado compatible.
  const contratoAplicable = puedeRegistrarContratos && estadoSeleccionado !== 'libre'
  const conContrato = agregarContrato && contratoAplicable
  // La renta solo cuenta si la propiedad está rentada (el campo se oculta en los demás estados).
  const rentaEfectiva = estadoSeleccionado === 'rentada' ? tipoRentaSeleccionado || null : null

  function abrirAlta() {
    setErrorFormulario(null)
    reset({
      propietario_id: '',
      predio: '',
      nombre: '',
      ubicacion: '',
      clasificacion: '',
      metros_cuadrados: undefined,
      infraestructura: '',
      estado: 'libre',
      tipo_renta: '',
    })
    formContrato.reset(VALORES_INICIALES_CONTRATO)
    confirmacionPdf.reiniciar()
    setAgregarContrato(false)
    setArchivoContrato(null)
    setErrorArchivoContrato(null)
    setPropiedadCreada(null)
    setGuardandoAlta(false)
    if (!sesionEsPropietario) void consultaPropietarios.recargar()
    setModalAltaAbierto(true)
  }

  function cerrarAlta() {
    setModalAltaAbierto(false)
    // La propiedad ya existe aunque el contrato haya quedado pendiente: se refleja en el listado.
    if (propiedadCreada) void consulta.recargar()
  }

  function alternarContrato(marcado: boolean) {
    setAgregarContrato(marcado)
    if (!marcado) return
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => seccionContratoRef.current?.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' }))
  }

  // Lleva el foco al primer campo con error, en el orden en que aparece en el diálogo.
  function enfocarPrimerError() {
    requestAnimationFrame(() => {
      formularioAltaRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    })
  }

  // Coloca junto a cada campo los errores que devolvió el servidor. Devuelve si alguno se ubicó.
  function aplicarErroresServidor(error: unknown, destino: 'propiedad' | 'contrato') {
    let ubicados = 0
    for (const [campo, mensaje] of Object.entries(camposError(error))) {
      if (campo === 'pdf') {
        setErrorArchivoContrato(mensaje)
        ubicados++
      } else if (destino === 'propiedad' && (CAMPOS_PROPIEDAD as readonly string[]).includes(campo)) {
        formPropiedad.setError(campo as (typeof CAMPOS_PROPIEDAD)[number], { type: 'server', message: mensaje })
        ubicados++
      } else if (destino === 'contrato' && campo === 'propiedad_id') {
        formPropiedad.setError('predio', { type: 'server', message: mensaje })
        ubicados++
      } else if (destino === 'contrato' && campo in VALORES_INICIALES_CONTRATO) {
        formContrato.setError(campo as keyof DatosContratoEntrada, { type: 'server', message: mensaje })
        ubicados++
      }
    }
    return ubicados > 0
  }

  // Envía el contrato de una propiedad ya registrada. Devuelve el mensaje de error o null.
  async function enviarContrato(propiedadId: string, datos: DatosContrato) {
    try {
      await api.post('/contratos', formDataContrato(datos, propiedadId, archivoContrato!, confirmacionPdf.marcada), {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return null
    } catch (error) {
      if (faltaVerificarPdf(error)) confirmacionPdf.pedir()
      const mensaje = mensajeError(error, 'No se pudo guardar el contrato.')
      if (!aplicarErroresServidor(error, 'contrato') && /pdf/i.test(mensaje)) setErrorArchivoContrato(mensaje)
      return mensaje
    }
  }

  // Completa la ficha del inmueble con lo leído del contrato y devuelve qué cambió, para mostrarlo.
  function completarInmueble(
    inmueble: InmuebleLeido,
    leer: (campo: CampoFicha) => unknown,
    escribir: (campo: CampoFicha, valor: string | number) => void,
    reiniciarConfirmacion: () => void,
  ): CambioPdf[] {
    const clasificacion = catalogos?.clasificacion.find((c) => normalizar(c.etiqueta) === normalizar(inmueble.clasificacion ?? ''))
    const leidos = [
      ['predio', 'Número de predio', inmueble.predio],
      ['nombre', 'Nombre de la propiedad', inmueble.nombre],
      ['ubicacion', 'Ubicación', inmueble.ubicacion],
      ['clasificacion', 'Clasificación', clasificacion?.codigo],
      ['metros_cuadrados', 'Metros cuadrados', inmueble.metros_cuadrados],
      ['infraestructura', 'Infraestructura', inmueble.infraestructura],
    ] as const
    const mostrar = (campo: string, valor: string) => (campo === 'clasificacion' ? etiquetaCatalogo(catalogos?.clasificacion, valor) : valor)

    const cambios: CambioPdf[] = []
    for (const [campo, etiqueta, nuevo] of leidos) {
      if (nuevo === undefined) continue
      const actual = String(leer(campo) ?? '').trim()
      const igual = campo === 'metros_cuadrados' ? Number(actual) === nuevo : normalizar(actual) === normalizar(String(nuevo))
      if (igual) continue
      escribir(campo, nuevo)
      cambios.push({ etiqueta, antes: actual ? mostrar(campo, actual) : null, ahora: mostrar(campo, String(nuevo)) })
    }
    // Lo confirmado antes era sobre otros datos: el servidor vuelve a comparar.
    if (cambios.length) reiniciarConfirmacion()
    return cambios
  }

  async function terminarAlta(texto: string) {
    setModalAltaAbierto(false)
    confirmar(texto)
    await consulta.recargar()
  }

  async function enviarAlta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardandoAlta) return
    setErrorFormulario(null)

    // 1. Se validan los dos bloques (y el PDF) a la vez para mostrar todos los errores juntos.
    //    handleSubmit marca cada formulario como enviado: desde ahí cada corrección se revalida al escribir.
    const datos: { propiedad?: FormularioPropiedad; contrato?: DatosContrato } = {}
    await formPropiedad.handleSubmit((valores) => {
      datos.propiedad = valores
    })()
    if (conContrato) {
      await formContrato.handleSubmit((valores) => {
        datos.contrato = valores
      })()
    }
    const faltaPdf = conContrato && !archivoContrato
    if (faltaPdf) setErrorArchivoContrato('Adjunta el contrato firmado: pulsa «Elegir PDF» y selecciona el archivo.')

    if (!datos.propiedad || (conContrato && !datos.contrato) || faltaPdf) {
      enfocarPrimerError()
      return
    }

    setGuardandoAlta(true)
    try {
      // 2. Propiedad. En el reintento ya existe: solo se guardan las correcciones de su ficha.
      let creada = propiedadCreada
      const propiedad = datos.propiedad
      if (creada) {
        const { predio, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura } = propiedad
        try {
          await api.put(`/propiedades/${creada.id}`, { predio, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura })
          creada = { id: creada.id, nombre }
        } catch (error) {
          aplicarErroresServidor(error, 'propiedad')
          setErrorFormulario(mensajeError(error, 'No se pudieron guardar los cambios de la propiedad.'))
          enfocarPrimerError()
          return
        }
      } else {
        try {
          const { data } = await api.post<{ id: string }>('/propiedades', {
            ...propiedad,
            propietario_id: sesionEsPropietario ? undefined : propiedad.propietario_id,
            tipo_renta: propiedad.estado === 'rentada' ? propiedad.tipo_renta || undefined : undefined,
          })
          creada = { id: data.id, nombre: propiedad.nombre }
        } catch (error) {
          // El formulario conserva todo lo escrito (también el contrato y su PDF) para corregir y reintentar.
          aplicarErroresServidor(error, 'propiedad')
          setErrorFormulario(mensajeError(error, 'No se pudo guardar la propiedad.'))
          enfocarPrimerError()
          return
        }
      }

      if (!conContrato) {
        await terminarAlta(`Propiedad «${creada.nombre}» registrada.`)
        return
      }

      // 3. Contrato vinculado a la propiedad recién creada.
      const fallo = await enviarContrato(creada.id, datos.contrato!)
      if (!fallo) {
        await terminarAlta(propiedadCreada ? `Contrato de «${creada.nombre}» registrado.` : `Propiedad «${creada.nombre}» y su contrato registrados.`)
        return
      }
      setPropiedadCreada(creada)
      setErrorFormulario(
        propiedadCreada
          ? `El contrato no se pudo guardar: ${fallo}`
          : `La propiedad «${creada.nombre}» quedó registrada, pero el contrato no: ${fallo} Corrige los datos y pulsa «Guardar contrato»; no se creará otra propiedad.`,
      )
      enfocarPrimerError()
    } finally {
      setGuardandoAlta(false)
    }
  }

  // ---------- Edición ----------
  const [propiedadEditar, setPropiedadEditar] = useState<Propiedad | null>(null)
  const [errorEditar, setErrorEditar] = useState<string | null>(null)
  const {
    register: registrarEditar,
    handleSubmit: handleSubmitEditar,
    reset: resetEditar,
    setError: setErrorCampoEditar,
    getValues: valoresEditar,
    setValue: ponerEditar,
    watch: observarEditar,
    formState: { errors: errorsEditar, isSubmitting: guardandoEdicion },
  } = useForm<FormularioEditarPropiedadEntrada, unknown, FormularioEditarPropiedad>({
    resolver: zodResolver(esquemaEditarPropiedad),
  })
  const contratoEditar = useContratoDePropiedad()
  // La propiedad se guardó pero el contrato no: al cerrar hay que refrescar el listado.
  const [edicionParcial, setEdicionParcial] = useState(false)

  function abrirEditar(propiedad: Propiedad) {
    setErrorEditar(null)
    resetEditar({
      propietario_id: propiedad.propietario_id,
      predio: propiedad.predio,
      nombre: propiedad.nombre,
      ubicacion: propiedad.ubicacion,
      clasificacion: propiedad.clasificacion,
      metros_cuadrados: propiedad.metros_cuadrados,
      infraestructura: propiedad.infraestructura ?? '',
      estado: propiedad.estado,
    })
    setPropiedadEditar(propiedad)
    setEdicionParcial(false)
    if (puedeRegistrarContratos) void contratoEditar.cargar(propiedad.id)
  }

  function cerrarEditar() {
    setPropiedadEditar(null)
    if (edicionParcial) void consulta.recargar()
  }

  async function guardarEdicion(datos: FormularioEditarPropiedad) {
    if (!propiedadEditar) return
    setErrorEditar(null)
    // Todo se valida antes de guardar; la propiedad va primero porque el contrato se compara con sus datos.
    const conSuContrato = contratoEditar.activo && (!!contratoEditar.elegido || (propiedadEditar.activa && datos.estado !== 'libre'))
    const datosContrato = conSuContrato ? await contratoEditar.validar() : null
    if (conSuContrato && !datosContrato) return
    try {
      await api.put(`/propiedades/${propiedadEditar.id}`, datos)
      if (datosContrato) {
        const fallo = await contratoEditar.guardar(propiedadEditar.id, datosContrato)
        if (fallo) {
          setEdicionParcial(true)
          if (fallo.campos.propiedad_id) setErrorCampoEditar('predio', { type: 'server', message: fallo.campos.propiedad_id })
          setErrorEditar(`Los cambios de la propiedad se guardaron, pero el contrato no: ${fallo.mensaje}`)
          return
        }
        void alertas.recargar()
      }
      setPropiedadEditar(null)
      confirmar(datosContrato ? `Cambios de «${datos.nombre}» y su contrato guardados.` : `Cambios de «${datos.nombre}» guardados.`)
      await consulta.recargar()
    } catch (error) {
      for (const [campo, mensaje] of Object.entries(camposError(error))) {
        if (campo === 'nombre' || campo === 'predio' || campo === 'propietario_id' || campo === 'estado') {
          setErrorCampoEditar(campo, { type: 'server', message: mensaje })
        }
      }
      setErrorEditar(mensajeError(error, 'No se pudieron guardar los cambios.'))
    }
  }

  // ---------- Modalidad ----------
  const [propiedadModalidad, setPropiedadModalidad] = useState<Propiedad | null>(null)
  const [historial, setHistorial] = useState<PeriodoModalidad[] | null>(null)
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null)
  const [errorModalidad, setErrorModalidad] = useState<string | null>(null)
  const {
    register: registrarModalidad,
    handleSubmit: handleSubmitModalidad,
    reset: resetModalidad,
    formState: { errors: errorsModalidad, isSubmitting: guardandoModalidad },
  } = useForm<FormularioModalidad>({ resolver: zodResolver(esquemaModalidad) })

  async function cargarHistorial(propiedad: Propiedad) {
    setHistorial(null)
    setErrorHistorial(null)
    try {
      const { data } = await api.get<PeriodoModalidad[]>(`/propiedades/${propiedad.id}/modalidad`)
      setHistorial(data)
    } catch (error) {
      setErrorHistorial(mensajeError(error, 'No se pudo cargar el historial.'))
    }
  }

  function abrirModalidad(propiedad: Propiedad) {
    setPropiedadModalidad(propiedad)
    setErrorModalidad(null)
    resetModalidad({ tipo_renta: propiedad.tipo_renta ?? '', desde: hoyIso() })
    void cargarHistorial(propiedad)
  }

  async function guardarModalidad(datos: FormularioModalidad) {
    if (!propiedadModalidad) return
    setErrorModalidad(null)
    try {
      await api.patch(`/propiedades/${propiedadModalidad.id}/modalidad`, datos)
      confirmar(`Modalidad de «${propiedadModalidad.nombre}» actualizada a ${etiquetaCatalogo(catalogos?.tipoRenta, datos.tipo_renta).toLowerCase()}.`)
      // Si se abrió desde «Editar propiedad», esa ventana vuelve con la modalidad nueva.
      setPropiedadEditar((actual) => (actual?.id === propiedadModalidad.id ? { ...actual, tipo_renta: datos.tipo_renta } : actual))
      setPropiedadModalidad(null)
      await consulta.recargar()
    } catch (error) {
      setErrorModalidad(mensajeError(error, 'No se pudo cambiar la modalidad.'))
    }
  }

  // ---------- Activar / desactivar (baja lógica) ----------
  const [propiedadSituacion, setPropiedadSituacion] = useState<Propiedad | null>(null)
  const [cambiandoSituacion, setCambiandoSituacion] = useState(false)
  const [errorSituacion, setErrorSituacion] = useState<string | null>(null)

  function pedirCambioSituacion(propiedad: Propiedad) {
    setErrorSituacion(null)
    setPropiedadSituacion(propiedad)
  }

  async function cambiarSituacion() {
    if (!propiedadSituacion) return
    const activa = !propiedadSituacion.activa
    setCambiandoSituacion(true)
    setErrorSituacion(null)
    try {
      await api.put(`/propiedades/${propiedadSituacion.id}`, { activa })
      confirmar(`«${propiedadSituacion.nombre}» ahora está ${activa ? 'activa' : 'inactiva'}.`)
      setPropiedadSituacion(null)
      await consulta.recargar()
    } catch (error) {
      setErrorSituacion(mensajeError(error, 'No se pudo cambiar la situación de la propiedad.'))
    } finally {
      setCambiandoSituacion(false)
    }
  }

  // Estados del catálogo que se pueden elegir: los activos y, al editar, el que ya tiene la propiedad.
  const opcionesEstado = (actual?: string) =>
    (catalogos?.estadoPropiedad ?? []).filter((opcion) => opcion.activo !== false || opcion.codigo === actual)

  const quienAdministra = (propiedad: Propiedad) =>
    propiedad.administrador_es_propietario
      ? sesionEsPropietario
        ? 'tú (propietario)'
        : `${propiedad.administrador_nombre} (propietario)`
      : (propiedad.administrador_nombre ?? undefined)

  const paginador = totalPaginas > 1 && (
    <nav className="paginador" aria-label="Paginación">
      <button
        type="button"
        className="boton-secundario boton-pequeno"
        onClick={() => actualizarParam('pagina', String(pagina - 1))}
        disabled={pagina === 1}
      >
        Anterior
      </button>
      <span aria-current="page">
        Página {pagina} de {totalPaginas}
      </span>
      <button
        type="button"
        className="boton-secundario boton-pequeno"
        onClick={() => actualizarParam('pagina', String(pagina + 1))}
        disabled={pagina === totalPaginas}
      >
        Siguiente
      </button>
    </nav>
  )

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Propiedades</h1>
        <button type="button" onClick={abrirAlta} disabled={altaBloqueada}>
          <Icono nombre="mas" /> Nueva propiedad
        </button>
      </div>

      <AvisoConfirmacion mensaje={confirmacion} />

      {sinPropietarios && (
        <p className="alerta alerta--error" role="alert">
          Primero registra al menos un propietario activo para poder crear propiedades.{' '}
          {sesion?.permisos.usuarios ? <Link to="/usuarios">Ir a «Usuarios y roles»</Link> : 'Pídeselo a un administrador.'}
        </p>
      )}

      {!hayFiltros && consulta.datos && (
        <div className="kpis">
          <div className="kpi">
            <span className="kpi__valor">{kpis.total}</span>
            <span className="kpi__etiqueta">Total</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.rentadas}</span>
            <span className="kpi__etiqueta">Rentadas</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.libres}</span>
            <span className="kpi__etiqueta">Libres</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.mantenimiento}</span>
            <span className="kpi__etiqueta">Mantenimiento</span>
          </div>
          <div className="kpi">
            <span className="kpi__valor">{kpis.inactivas}</span>
            <span className="kpi__etiqueta">Inactivas</span>
          </div>
        </div>
      )}

      <form className="filtros" role="search" aria-label="Filtrar propiedades" onSubmit={(e) => e.preventDefault()}>
        <div className="filtro filtro--busqueda">
          <label htmlFor="buscar-propiedad">Buscar</label>
          <div className="campo-busqueda">
            <Icono nombre="buscar" />
            <input
              id="buscar-propiedad"
              type="search"
              placeholder="Nombre, predio o ubicación"
              value={busqueda}
              onChange={(e) => actualizarParam('q', e.target.value)}
              autoComplete="off"
            />
          </div>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-tipo-renta">Tipo de renta</label>
          <select id="filtro-tipo-renta" value={filtroTipoRenta} onChange={(e) => actualizarParam('tipo_renta', e.target.value)}>
            <option value="">Todos</option>
            {catalogos?.tipoRenta.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-activa">Situación</label>
          <select id="filtro-activa" value={filtroActiva} onChange={(e) => actualizarParam('activa', e.target.value)}>
            <option value="">Todas</option>
            <option value="true">Activas</option>
            <option value="false">Inactivas</option>
          </select>
        </div>
        {hayFiltros && (
          <button type="button" className="boton-secundario filtros__limpiar" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        )}
      </form>

      <div className="filtros-rapidos">
        <div className="segmentado" role="group" aria-label="Filtrar por estado">
          {[{ codigo: '', etiqueta: 'Todas' }, ...(catalogos?.estadoPropiedad ?? [])].map((opcion) => (
            <button
              key={opcion.codigo}
              type="button"
              className={filtroEstado === opcion.codigo ? 'segmentado__activo' : ''}
              aria-pressed={filtroEstado === opcion.codigo}
              onClick={() => actualizarParam('estado', opcion.codigo)}
            >
              {opcion.etiqueta}
              {'activo' in opcion && opcion.activo === false ? ' (inactivo)' : ''}
            </button>
          ))}
        </div>
        <div className="segmentado" role="group" aria-label="Forma de ver el listado">
          {(['tarjetas', 'tabla'] as const).map((opcion) => (
            <button
              key={opcion}
              type="button"
              className={vista === opcion ? 'segmentado__activo' : ''}
              aria-pressed={vista === opcion}
              onClick={() => cambiarVista(opcion)}
            >
              {conMayuscula(opcion)}
            </button>
          ))}
        </div>
      </div>

      <div className="barra-resultados">
        <p className="barra-resultados__conteo" aria-live="polite">
          {consulta.datos &&
            (hayFiltros
              ? `${filtradas.length} de ${propiedades.length} propiedades coinciden`
              : `${propiedades.length} ${propiedades.length === 1 ? 'propiedad' : 'propiedades'}`)}
        </p>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={sesionEsPropietario ? 6 : 7} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          {propiedades.length === 0 && !hayFiltros ? (
            <EstadoVacio
              titulo="Todavía no hay propiedades"
              accion={
                <button type="button" onClick={abrirAlta} disabled={altaBloqueada}>
                  Registrar la primera propiedad
                </button>
              }
            >
              Registra un inmueble para empezar a controlar contratos, inventario y movimientos.
            </EstadoVacio>
          ) : filtradas.length === 0 ? (
            <EstadoVacio
              titulo="Ninguna propiedad coincide con los filtros"
              accion={
                <button type="button" className="boton-secundario" onClick={limpiarFiltros}>
                  Limpiar filtros y ver todas
                </button>
              }
            >
              {busqueda ? `No encontramos «${busqueda}»` : 'No hay resultados'}
              {filtroEstado ? ` con estado ${etiquetaCatalogo(catalogos?.estadoPropiedad, filtroEstado).toLowerCase()}` : ''}
              {filtroActiva ? ` entre las ${filtroActiva === 'true' ? 'activas' : 'inactivas'}` : ''}
              {filtroTipoRenta ? ` y renta ${etiquetaCatalogo(catalogos?.tipoRenta, filtroTipoRenta).toLowerCase()}` : ''}.
            </EstadoVacio>
          ) : vista === 'tarjetas' ? (
            <>
              <ul className={`rejilla-propiedades${consulta.actualizando ? ' tabla-contenedor--actualizando' : ''}`} aria-label="Listado de propiedades">
                {itemsPagina.map((propiedad) => (
                    <TarjetaPropiedad
                      key={propiedad.id}
                      propiedad={propiedad}
                      etiquetaEstado={etiquetaCatalogo(catalogos?.estadoPropiedad, propiedad.estado)}
                      claseEstado={claseEstado(propiedad.estado)}
                      modalidad={etiquetaCatalogo(catalogos?.tipoRenta, propiedad.tipo_renta)}
                      detalle={`${etiquetaCatalogo(catalogos?.clasificacion, propiedad.clasificacion)} · ${Number(propiedad.metros_cuadrados).toLocaleString('es-EC')} m²`}
                      propietario={sesionEsPropietario ? undefined : propiedad.propietario_nombre}
                      administra={quienAdministra(propiedad)}
                      alerta={alertas.datos?.find((a) => a.propiedad_id === propiedad.id)}
                      acciones={
                        <>
                          {sesion?.permisos.inventario && (
                            <Link to={`/inventario?propiedad=${propiedad.id}`} className="boton-enlace-secundario">
                              Inventario<span className="sr-only"> de {propiedad.nombre}</span>
                            </Link>
                          )}
                          <button type="button" className="boton-secundario" onClick={() => abrirEditar(propiedad)}>
                            Editar<span className="sr-only"> {propiedad.nombre}</span>
                          </button>
                          <MenuAcciones
                            etiqueta={`Más acciones de ${propiedad.nombre}`}
                            acciones={[
                              { etiqueta: 'Cambiar modalidad', onClick: () => abrirModalidad(propiedad) },
                              { etiqueta: propiedad.activa ? 'Desactivar' : 'Activar', onClick: () => pedirCambioSituacion(propiedad) },
                            ]}
                          />
                        </>
                      }
                    />
                ))}
                {pagina === totalPaginas && !hayFiltros && (
                  <li className="tarjeta-agregar">
                    <button type="button" onClick={abrirAlta} disabled={altaBloqueada}>
                      <span className="tarjeta-agregar__mas" aria-hidden="true">
                        <Icono nombre="mas" tamano={24} />
                      </span>
                      Agregar propiedad
                      <small>Departamento, casa o local, en renta tradicional, temporal o anticresis.</small>
                    </button>
                  </li>
                )}
              </ul>
              {paginador}
            </>
          ) : (
            <AreaTabla etiqueta="Listado de propiedades" actualizando={consulta.actualizando}>
              <table className="tabla tabla--responsiva tabla--propiedades">
                <caption className="sr-only">Listado de propiedades</caption>
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col" className="col-secundaria">
                      Predio
                    </th>
                    {!sesionEsPropietario && (
                      <th scope="col" className="col-secundaria">
                        Propietario
                      </th>
                    )}
                    <th scope="col" className="col-secundaria">
                      Ubicación
                    </th>
                    <th scope="col" className="col-secundaria">
                      Clasificación
                    </th>
                    <th scope="col" className="col-secundaria cifra">
                      m²
                    </th>
                    <th scope="col">Modalidad</th>
                    <th scope="col">Estado</th>
                    <th scope="col">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {itemsPagina.map((propiedad) => (
                    <tr key={propiedad.id}>
                      <td>
                        <strong className="celda-principal">{propiedad.nombre}</strong>
                        <span className="celda-detalle-movil">
                          Predio {propiedad.predio} · {propiedad.ubicacion}
                        </span>
                        {/* Quién administra cada inmueble (contrato de administración vigente). */}
                        {propiedad.administrador_nombre && (
                          <span className="celda-detalle">
                            Administra: {quienAdministra(propiedad)}
                          </span>
                        )}
                      </td>
                      <td className="col-secundaria">{propiedad.predio}</td>
                      {!sesionEsPropietario && <td className="col-secundaria">{propiedad.propietario_nombre}</td>}
                      <td className="col-secundaria">{propiedad.ubicacion}</td>
                      <td className="col-secundaria">{etiquetaCatalogo(catalogos?.clasificacion, propiedad.clasificacion)}</td>
                      <td className="col-secundaria cifra">{Number(propiedad.metros_cuadrados).toLocaleString('es-EC')}</td>
                      <td>{etiquetaCatalogo(catalogos?.tipoRenta, propiedad.tipo_renta)}</td>
                      <td>
                        <span className={`etiqueta ${claseEstado(propiedad.estado)}`}>
                          {etiquetaCatalogo(catalogos?.estadoPropiedad, propiedad.estado)}
                        </span>
                        {!propiedad.activa && <span className="etiqueta etiqueta--inactivo">Inactiva</span>}
                      </td>
                      <td className="celda-acciones">
                        <div className="acciones-en-linea">
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirEditar(propiedad)}>
                            Editar<span className="sr-only"> {propiedad.nombre}</span>
                          </button>
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => abrirModalidad(propiedad)}>
                            Cambiar modalidad<span className="sr-only"> de {propiedad.nombre}</span>
                          </button>
                          <button type="button" className="boton-secundario boton-pequeno" onClick={() => pedirCambioSituacion(propiedad)}>
                            {propiedad.activa ? 'Desactivar' : 'Activar'}
                            <span className="sr-only"> {propiedad.nombre}</span>
                          </button>
                        </div>
                        <div className="acciones-en-menu">
                          <MenuAcciones
                            etiqueta={`Acciones de ${propiedad.nombre}`}
                            acciones={[
                              { etiqueta: 'Editar', onClick: () => abrirEditar(propiedad) },
                              { etiqueta: 'Cambiar modalidad', onClick: () => abrirModalidad(propiedad) },
                              { etiqueta: propiedad.activa ? 'Desactivar' : 'Activar', onClick: () => pedirCambioSituacion(propiedad) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {paginador}
            </AreaTabla>
          )}
        </>
      )}

      {modalAltaAbierto && (
        <Dialogo
          titulo="Nueva propiedad"
          onCerrar={cerrarAlta}
          bloqueado={guardandoAlta}
          ancho={conContrato ? 'amplio' : 'normal'}
        >
          <form onSubmit={enviarAlta} noValidate ref={formularioAltaRef}>
            {/* Tras guardar la propiedad (y fallar el contrato) aún se puede corregir su ficha; dueño, estado y renta quedan fijos. */}
            <div>
              {propiedadCreada && (
                <p className="alerta alerta--exito" role="status">
                  Propiedad «{propiedadCreada.nombre}» registrada. Falta guardar su contrato.
                </p>
              )}
              {sesionEsPropietario ? (
                <div className="campo">
                  <label htmlFor="propietario">Propietario</label>
                  <input id="propietario" className="campo-solo-lectura" readOnly value={sesion?.nombre ?? ''} aria-describedby="propietario-ayuda" />
                  <p className="campo-ayuda" id="propietario-ayuda">
                    Las propiedades que registras quedan a tu nombre.
                  </p>
                </div>
              ) : (
                <fieldset className="fieldset-plano" disabled={!!propiedadCreada}>
                  <div className="campo">
                    <label htmlFor="propietario_id">Propietario *</label>
                    <select {...propsCampo('propietario_id', errors.propietario_id)} {...register('propietario_id')}>
                      <option value="">{!propietarios && !errorPropietarios ? 'Cargando…' : 'Selecciona a quién pertenece…'}</option>
                      {propietarios?.map((propietario) => (
                        <option key={propietario.id} value={propietario.id}>
                          {propietario.nombre}
                        </option>
                      ))}
                    </select>
                    {propietarios?.length === 0 && (
                      <p className="campo-ayuda">No hay propietarios activos. Créalo primero en «Usuarios y roles».</p>
                    )}
                    <ErrorCampo id="propietario_id" error={errors.propietario_id} />
                    {errorPropietarios && (
                      <p className="campo-error">
                        {errorPropietarios}{' '}
                        <button type="button" className="boton-enlace" onClick={() => void consultaPropietarios.recargar()}>
                          Reintentar
                        </button>
                      </p>
                    )}
                  </div>
                </fieldset>
              )}
              <div className="rejilla-formulario">
                <div className="campo">
                  <label htmlFor="predio">Número de predio *</label>
                  <input
                    {...propsCampo('predio', errors.predio)}
                    aria-describedby={errors.predio ? 'predio-error' : 'predio-ayuda'}
                    autoComplete="off"
                    placeholder="0101-001-001"
                    {...register('predio')}
                  />
                  <p className="campo-ayuda" id="predio-ayuda">
                    Clave catastral: identifica al inmueble y no se puede repetir.
                  </p>
                  <ErrorCampo id="predio" error={errors.predio} />
                </div>
                <div className="campo">
                  <label htmlFor="nombre">Nombre *</label>
                  <input {...propsCampo('nombre', errors.nombre)} {...register('nombre')} />
                  <ErrorCampo id="nombre" error={errors.nombre} />
                </div>
              </div>
              <div className="campo">
                <label htmlFor="ubicacion">Ubicación *</label>
                <input {...propsCampo('ubicacion', errors.ubicacion)} {...register('ubicacion')} />
                <ErrorCampo id="ubicacion" error={errors.ubicacion} />
              </div>
              <div className="rejilla-formulario">
                <div className="campo">
                  <label htmlFor="clasificacion">Clasificación *</label>
                  <select {...propsCampo('clasificacion', errors.clasificacion)} {...register('clasificacion')}>
                    <option value="">Selecciona…</option>
                    {catalogos?.clasificacion.map((opcion) => (
                      <option key={opcion.codigo} value={opcion.codigo}>
                        {opcion.etiqueta}
                      </option>
                    ))}
                  </select>
                  <ErrorCampo id="clasificacion" error={errors.clasificacion} />
                </div>
                <div className="campo">
                  <label htmlFor="metros_cuadrados">Metros cuadrados *</label>
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    {...sinNegativos}
                    {...propsCampo('metros_cuadrados', errors.metros_cuadrados)}
                    {...register('metros_cuadrados')}
                  />
                  <ErrorCampo id="metros_cuadrados" error={errors.metros_cuadrados} />
                </div>
              </div>
              <div className="campo">
                <label htmlFor="infraestructura">Infraestructura</label>
                <input id="infraestructura" {...register('infraestructura')} />
              </div>
              <fieldset className="fieldset-plano rejilla-formulario" disabled={!!propiedadCreada}>
                <div className="campo">
                  <label htmlFor="estado">Estado *</label>
                  <select
                    {...propsCampo('estado', errors.estado)}
                    aria-describedby={errors.estado ? 'estado-error' : estadoSeleccionado === 'libre' && puedeRegistrarContratos ? 'estado-ayuda' : undefined}
                    {...register('estado')}
                  >
                    {opcionesEstado().map((opcion) => (
                      <option key={opcion.codigo} value={opcion.codigo}>
                        {opcion.etiqueta}
                      </option>
                    ))}
                  </select>
                  <ErrorCampo id="estado" error={errors.estado} />
                  {estadoSeleccionado === 'libre' && puedeRegistrarContratos && (
                    <p className="campo-ayuda" id="estado-ayuda">
                      Una propiedad libre se guarda sin contrato.
                      {agregarContrato ? ' Lo que escribiste del contrato se conserva si cambias a otro estado.' : ''}
                    </p>
                  )}
                </div>
                {estadoSeleccionado === 'rentada' && (
                  <div className="campo">
                    <label htmlFor="tipo_renta">Tipo de renta *</label>
                    {/* Incluye Anticresis: la anticresis se registra aquí, no como tipo de contrato. */}
                    <select {...propsCampo('tipo_renta', errors.tipo_renta)} {...register('tipo_renta')}>
                      <option value="">Selecciona…</option>
                      {catalogos?.tipoRenta.map((opcion) => (
                        <option key={opcion.codigo} value={opcion.codigo}>
                          {opcion.etiqueta}
                        </option>
                      ))}
                    </select>
                    <ErrorCampo id="tipo_renta" error={errors.tipo_renta} />
                  </div>
                )}
              </fieldset>
            </div>

            {/* Opción al final del formulario: despliega debajo los campos del contrato (no aplica a «Libre»). */}
            {contratoAplicable && (
              <label className={`opcion-contrato${agregarContrato ? ' opcion-contrato--activa' : ''}`} htmlFor="agregar-contrato">
                <input
                  id="agregar-contrato"
                  type="checkbox"
                  className="casilla"
                  checked={agregarContrato}
                  disabled={!!propiedadCreada || guardandoAlta}
                  aria-controls="seccion-contrato"
                  onChange={(e) => alternarContrato(e.target.checked)}
                />
                <span className="opcion-contrato__texto">
                  <strong>Agregar nuevo contrato</strong>
                  <span>Registra ahora el contrato de esta propiedad, sin pasar luego por Contratos.</span>
                </span>
              </label>
            )}

            {conContrato && (
              <fieldset className="seccion-contrato" id="seccion-contrato" ref={seccionContratoRef}>
                <legend>Nuevo contrato</legend>
                {estadoSeleccionado !== 'rentada' && !propiedadCreada && (
                  <p className="campo-ayuda seccion-contrato__nota">
                    Si la propiedad ya está arrendada, cambia su estado a «Rentada» arriba y elige el tipo de renta.
                  </p>
                )}
                <CamposContrato
                  form={formContrato}
                  catalogos={catalogos}
                  tipoRenta={rentaEfectiva}
                  propietarioId={sesionEsPropietario ? null : propietarioSeleccionado || null}
                  sesionEsPropietario={sesionEsPropietario}
                  prefijo="ctr-"
                  archivo={archivoContrato}
                  errorArchivo={errorArchivoContrato}
                  onArchivo={(nuevo, problema) => {
                    setArchivoContrato(nuevo)
                    setErrorArchivoContrato(problema)
                  }}
                  confirmacionPdf={confirmacionPdf}
                  onUsarDatosPdf={() => setErrorFormulario(null)}
                  onInmueble={(inmueble) =>
                    completarInmueble(
                      inmueble,
                      (campo) => formPropiedad.getValues(campo),
                      (campo, valor) => formPropiedad.setValue(campo, valor, { shouldDirty: true, shouldValidate: true }),
                      confirmacionPdf.reiniciar,
                    )
                  }                />
              </fieldset>
            )}

            {errorFormulario && (
              <p className="alerta alerta--error" role="alert">
                {errorFormulario}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={cerrarAlta} disabled={guardandoAlta}>
                {propiedadCreada ? 'Cerrar sin contrato' : 'Cancelar'}
              </button>
              <button type="submit" disabled={guardandoAlta} aria-busy={guardandoAlta}>
                {guardandoAlta
                  ? 'Guardando…'
                  : propiedadCreada
                    ? 'Guardar contrato'
                    : conContrato
                      ? 'Guardar propiedad y contrato'
                      : 'Guardar propiedad'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {/* Se oculta mientras se cambia la modalidad; lo escrito se conserva en los formularios. */}
      {propiedadEditar && !propiedadModalidad && (
        <Dialogo titulo={`Editar propiedad — ${propiedadEditar.nombre}`} onCerrar={cerrarEditar} bloqueado={guardandoEdicion} ancho={contratoEditar.activo ? 'amplio' : 'normal'}>
          <form onSubmit={handleSubmitEditar(guardarEdicion)} noValidate>
            {!sesionEsPropietario && (
              <div className="campo">
                <label htmlFor="editar_propietario_id">Propietario *</label>
                {/* La clave vuelve a aplicar el dueño actual cuando termina de llegar la lista. */}
                <select key={propietarios?.length ?? 0} {...propsCampo('editar_propietario_id', errorsEditar.propietario_id)} {...registrarEditar('propietario_id')}>
                  {!propietarios?.some((p) => p.id === propiedadEditar.propietario_id) && (
                    <option value={propiedadEditar.propietario_id}>{propiedadEditar.propietario_nombre}</option>
                  )}
                  {propietarios?.map((propietario) => (
                    <option key={propietario.id} value={propietario.id}>
                      {propietario.nombre}
                    </option>
                  ))}
                </select>
                <p className="campo-ayuda">Solo se puede cambiar si la propiedad aún no tiene contratos, movimientos ni informes.</p>
                <ErrorCampo id="editar_propietario_id" error={errorsEditar.propietario_id} />
              </div>
            )}
            <div className="rejilla-formulario">
              <div className="campo">
                <label htmlFor="editar_predio">Número de predio *</label>
                <input {...propsCampo('editar_predio', errorsEditar.predio)} autoComplete="off" {...registrarEditar('predio')} />
                <ErrorCampo id="editar_predio" error={errorsEditar.predio} />
              </div>
              <div className="campo">
                <label htmlFor="editar_nombre">Nombre *</label>
                <input {...propsCampo('editar_nombre', errorsEditar.nombre)} {...registrarEditar('nombre')} />
                <ErrorCampo id="editar_nombre" error={errorsEditar.nombre} />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="editar_ubicacion">Ubicación *</label>
              <input {...propsCampo('editar_ubicacion', errorsEditar.ubicacion)} {...registrarEditar('ubicacion')} />
              <ErrorCampo id="editar_ubicacion" error={errorsEditar.ubicacion} />
            </div>
            <div className="campo">
              <label htmlFor="editar_clasificacion">Clasificación *</label>
              <select {...propsCampo('editar_clasificacion', errorsEditar.clasificacion)} {...registrarEditar('clasificacion')}>
                {catalogos?.clasificacion.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="editar_clasificacion" error={errorsEditar.clasificacion} />
            </div>
            <div className="campo">
              <label htmlFor="editar_metros_cuadrados">Metros cuadrados *</label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                {...sinNegativos}
                {...propsCampo('editar_metros_cuadrados', errorsEditar.metros_cuadrados)}
                {...registrarEditar('metros_cuadrados')}
              />
              <ErrorCampo id="editar_metros_cuadrados" error={errorsEditar.metros_cuadrados} />
            </div>
            <div className="campo">
              <label htmlFor="editar_infraestructura">Infraestructura</label>
              <input id="editar_infraestructura" {...registrarEditar('infraestructura')} />
            </div>
            <div className="campo">
              <label htmlFor="editar_estado">Estado *</label>
              <select
                {...propsCampo('editar_estado', errorsEditar.estado)}
                aria-describedby={errorsEditar.estado ? 'editar_estado-error' : 'editar_estado-ayuda'}
                {...registrarEditar('estado')}
              >
                {opcionesEstado(propiedadEditar.estado).map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                    {opcion.activo === false ? ' (inactivo)' : ''}
                  </option>
                ))}
              </select>
              <ErrorCampo id="editar_estado" error={errorsEditar.estado} />
              <p className="campo-ayuda" id="editar_estado-ayuda">
                Modalidad actual: {propiedadEditar.tipo_renta ? etiquetaCatalogo(catalogos?.tipoRenta, propiedadEditar.tipo_renta) : 'sin definir'}.{' '}
                <button type="button" className="boton-enlace" disabled={guardandoEdicion} onClick={() => abrirModalidad(propiedadEditar)}>
                  Cambiar modalidad
                </button>
              </p>
            </div>

            {puedeRegistrarContratos && (
              <SeccionContratoPropiedad
                contrato={contratoEditar}
                catalogos={catalogos}
                propiedadId={propiedadEditar.id}
                tipoRenta={propiedadEditar.tipo_renta}
                propietarioId={sesionEsPropietario ? null : observarEditar('propietario_id') || propiedadEditar.propietario_id}
                sesionEsPropietario={sesionEsPropietario}
                admiteContratoNuevo={propiedadEditar.activa && observarEditar('estado') !== 'libre'}
                deshabilitado={guardandoEdicion}
                onUsarDatosPdf={() => setErrorEditar(null)}
                onInmueble={(inmueble) =>
                  completarInmueble(
                    inmueble,
                    (campo) => valoresEditar(campo),
                    (campo, valor) => ponerEditar(campo, valor, { shouldDirty: true, shouldValidate: true }),
                    contratoEditar.confirmacionPdf.reiniciar,
                  )
                }
              />
            )}

            {errorEditar && (
              <p className="alerta alerta--error" role="alert">
                {errorEditar}
              </p>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={cerrarEditar} disabled={guardandoEdicion}>
                {edicionParcial ? 'Cerrar' : 'Cancelar'}
              </button>
              <button type="submit" disabled={guardandoEdicion} aria-busy={guardandoEdicion}>
                {guardandoEdicion ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}

      {propiedadSituacion && (
        <Confirmacion
          titulo={propiedadSituacion.activa ? '¿Desactivar esta propiedad?' : '¿Activar esta propiedad?'}
          textoConfirmar={propiedadSituacion.activa ? 'Desactivar' : 'Activar'}
          peligro={propiedadSituacion.activa}
          procesando={cambiandoSituacion}
          error={errorSituacion}
          onConfirmar={cambiarSituacion}
          onCancelar={() => setPropiedadSituacion(null)}
        >
          <p>
            <strong>{propiedadSituacion.nombre}</strong> (predio {propiedadSituacion.predio}).
          </p>
          {propiedadSituacion.activa ? (
            <p>
              No se borra nada: sus contratos, inventario, movimientos e informes se conservan y siguen visibles. Mientras esté
              inactiva no se le podrán registrar contratos, bienes, movimientos ni informes nuevos.
            </p>
          ) : (
            <p>Volverá a admitir contratos, bienes, movimientos e informes nuevos.</p>
          )}
        </Confirmacion>
      )}

      {propiedadModalidad && (
        <Dialogo
          titulo={`Cambiar modalidad — ${propiedadModalidad.nombre}`}
          descripcion="El período actual se cerrará el día anterior a la nueva fecha y quedará en el historial."
          onCerrar={() => setPropiedadModalidad(null)}
          bloqueado={guardandoModalidad}
        >
          <form onSubmit={handleSubmitModalidad(guardarModalidad)} noValidate>
            <div className="campo">
              <label htmlFor="nueva_modalidad">Nuevo tipo de renta *</label>
              <select {...propsCampo('nueva_modalidad', errorsModalidad.tipo_renta)} {...registrarModalidad('tipo_renta')}>
                <option value="">Selecciona…</option>
                {catalogos?.tipoRenta.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
              <ErrorCampo id="nueva_modalidad" error={errorsModalidad.tipo_renta} />
            </div>
            <div className="campo">
              <label htmlFor="desde">Vigente desde *</label>
              <input type="date" {...propsCampo('desde', errorsModalidad.desde)} {...registrarModalidad('desde')} />
              <ErrorCampo id="desde" error={errorsModalidad.desde} />
            </div>

            {errorModalidad && (
              <p className="alerta alerta--error" role="alert">
                {errorModalidad}
              </p>
            )}

            <h3 className="modal__subtitulo">Historial</h3>
            {errorHistorial ? (
              <p className="alerta alerta--error">
                {errorHistorial}{' '}
                <button type="button" className="boton-enlace" onClick={() => cargarHistorial(propiedadModalidad)}>
                  Reintentar
                </button>
              </p>
            ) : historial === null ? (
              <p className="texto-suave" role="status">
                Cargando historial…
              </p>
            ) : historial.length === 0 ? (
              <p className="texto-suave">Sin períodos registrados.</p>
            ) : (
              <ul className="lista-historial">
                {historial.map((periodo) => (
                  <li key={periodo.id}>
                    <strong>{etiquetaCatalogo(catalogos?.tipoRenta, periodo.tipo_renta)}</strong>: {fecha(periodo.desde)} — {periodo.hasta ? fecha(periodo.hasta) : 'vigente'}
                  </li>
                ))}
              </ul>
            )}

            <div className="modal__acciones">
              <button type="button" className="boton-secundario" onClick={() => setPropiedadModalidad(null)} disabled={guardandoModalidad}>
                Cerrar
              </button>
              <button type="submit" disabled={guardandoModalidad} aria-busy={guardandoModalidad}>
                {guardandoModalidad ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </div>
  )
}
