import { useCallback, useEffect, useRef, useState } from 'react'

// La clave de sitio es pública (la secreta vive solo en el backend). Cada entorno define la suya en
// VITE_RECAPTCHA_SITE_KEY al compilar; sin ella se usa la clave de prueba pública de Google, que
// muestra el aviso "solo para pruebas" y únicamente sirve en desarrollo.
const CLAVE_PRUEBA_GOOGLE = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'
export const RECAPTCHA_SITE_KEY: string = import.meta.env.VITE_RECAPTCHA_SITE_KEY || CLAVE_PRUEBA_GOOGLE
export const RECAPTCHA_ES_PRUEBA = RECAPTCHA_SITE_KEY === CLAVE_PRUEBA_GOOGLE

if (RECAPTCHA_ES_PRUEBA && import.meta.env.PROD) {
  console.warn('CasaControl: compilación de producción sin VITE_RECAPTCHA_SITE_KEY; se usa la clave de prueba de reCAPTCHA.')
}

const ID_SCRIPT = 'recaptcha-api'
const CALLBACK_GLOBAL = '__casaControlRecaptchaListo'
const LIMITE_CARGA_MS = 12_000

export type EstadoRecaptcha = 'cargando' | 'listo' | 'verificado' | 'expirado' | 'error'

function cargarScript(): Promise<void> {
  if (window.grecaptcha?.render) return Promise.resolve()

  return new Promise((resolver, rechazar) => {
    const limite = window.setTimeout(() => rechazar(new Error('tiempo')), LIMITE_CARGA_MS)
    const terminar = () => {
      window.clearTimeout(limite)
      resolver()
    }
    ;(window as unknown as Record<string, unknown>)[CALLBACK_GLOBAL] = terminar

    let script = document.getElementById(ID_SCRIPT) as HTMLScriptElement | null
    if (!script) {
      script = document.createElement('script')
      script.id = ID_SCRIPT
      script.src = `https://www.google.com/recaptcha/api.js?onload=${CALLBACK_GLOBAL}&render=explicit&hl=es-419`
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
    script.addEventListener('error', () => {
      window.clearTimeout(limite)
      script?.remove()
      rechazar(new Error('red'))
    })
  })
}

export function useRecaptcha() {
  const contenedorRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<number | undefined>(undefined)
  const [estado, setEstado] = useState<EstadoRecaptcha>('cargando')
  const [token, setToken] = useState('')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    setEstado('cargando')

    cargarScript()
      .then(() => {
        if (!vigente || !contenedorRef.current || !window.grecaptcha) return
        window.grecaptcha.ready(() => {
          if (!vigente || !contenedorRef.current || !window.grecaptcha) return
          // Un contenedor nuevo por intento: grecaptcha no permite renderizar dos veces en el mismo nodo.
          contenedorRef.current.innerHTML = ''
          const nodo = document.createElement('div')
          contenedorRef.current.appendChild(nodo)
          try {
            widgetIdRef.current = window.grecaptcha.render(nodo, {
              sitekey: RECAPTCHA_SITE_KEY,
              callback: (nuevoToken) => {
                setToken(nuevoToken)
                setEstado('verificado')
              },
              'expired-callback': () => {
                setToken('')
                setEstado('expirado')
              },
              'error-callback': () => {
                setToken('')
                setEstado('error')
              },
            })
            setEstado('listo')
          } catch {
            setEstado('error')
          }
        })
      })
      .catch(() => {
        if (vigente) setEstado('error')
      })

    return () => {
      vigente = false
    }
  }, [intento])

  // Vuelve a cargar el widget desde cero (tras un fallo de red o de Google).
  const reintentar = useCallback(() => {
    setToken('')
    widgetIdRef.current = undefined
    setIntento((n) => n + 1)
  }, [])

  // Pide una verificación nueva (tras un login fallido o un token rechazado por el servidor).
  const reiniciar = useCallback((nuevoEstado: EstadoRecaptcha = 'listo') => {
    setToken('')
    if (window.grecaptcha && widgetIdRef.current !== undefined) {
      window.grecaptcha.reset(widgetIdRef.current)
      setEstado(nuevoEstado)
    } else {
      reintentar()
    }
  }, [reintentar])

  return { contenedorRef, estado, token, reintentar, reiniciar }
}
