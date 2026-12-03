import { zodResolver } from '@hookform/resolvers/zod'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { destinoPermitido } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { RECAPTCHA_ES_PRUEBA, useRecaptcha } from '../hooks/useRecaptcha'

const cargarOnda = () => import('../components/login/OndaLiquida')
const OndaLiquida = lazy(cargarOnda)

// La onda solo aparece si la petición sigue pendiente pasado este tiempo.
const RETARDO_ONDA_MS = 200

const esquemaLogin = z.object({
  email: z.string().trim().min(1, 'Ingresa tu correo').email('Ingresa un correo válido, por ejemplo nombre@dominio.com'),
  clave: z.string().min(1, 'Ingresa tu clave'),
})

type FormularioLogin = z.infer<typeof esquemaLogin>

type ErrorLogin = { tipo: 'credenciales' | 'verificacion' | 'conexion' | 'bloqueo' | 'otro'; mensaje: string }

function clasificarError(error: unknown): ErrorLogin {
  const respuesta = (error as { response?: { status?: number; data?: { error?: string; mensaje?: string } } }).response
  if (!respuesta) {
    return { tipo: 'conexion', mensaje: 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' }
  }
  const codigo = respuesta.data?.error
  if (codigo === 'credenciales_invalidas') {
    return { tipo: 'credenciales', mensaje: 'El correo o la clave no coinciden. Revisa ambos datos e inténtalo de nuevo.' }
  }
  if (codigo === 'captcha_invalido') {
    return { tipo: 'verificacion', mensaje: 'La verificación expiró o no es válida. Márcala otra vez para continuar.' }
  }
  if (codigo === 'bloqueado_temporalmente') {
    return { tipo: 'bloqueo', mensaje: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.' }
  }
  if (codigo === 'usuario_inactivo') {
    return { tipo: 'otro', mensaje: 'Tu usuario está inactivo. Pide a un administrador que lo reactive.' }
  }
  if ((respuesta.status ?? 500) >= 500) {
    return { tipo: 'conexion', mensaje: 'El servidor no respondió como esperábamos. Inténtalo de nuevo en un momento.' }
  }
  return { tipo: 'otro', mensaje: respuesta.data?.mensaje ?? 'No se pudo iniciar sesión.' }
}

export function Login() {
  const { sesion, cargando, iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const reducirMovimiento = usePrefersReducedMotion()
  const recaptcha = useRecaptcha()

  const [errorLogin, setErrorLogin] = useState<ErrorLogin | null>(null)
  const [errorCaptcha, setErrorCaptcha] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [mostrarOnda, setMostrarOnda] = useState(false)
  const [webglNoDisponible, setWebglNoDisponible] = useState(false)
  const [verClave, setVerClave] = useState(false)

  const alertaRef = useRef<HTMLDivElement>(null)
  const captchaRef = useRef<HTMLDivElement>(null)
  const enviandoRef = useRef(false)

  const desde = (location.state as { desde?: string } | null)?.desde

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<FormularioLogin>({ resolver: zodResolver(esquemaLogin), shouldFocusError: true })

  // Con espera real de más de 200 ms aparece la onda; si la respuesta llega antes, no se muestra.
  useEffect(() => {
    if (!enviando) {
      setMostrarOnda(false)
      return
    }
    const temporizador = window.setTimeout(() => setMostrarOnda(true), RETARDO_ONDA_MS)
    return () => window.clearTimeout(temporizador)
  }, [enviando])

  // Al verificarse o expirar, el estado del widget reemplaza cualquier aviso anterior del captcha.
  useEffect(() => {
    if (recaptcha.estado === 'verificado' || recaptcha.estado === 'expirado') setErrorCaptcha(null)
  }, [recaptcha.estado])

  // Si ya hay sesión, el botón atrás no debe volver a mostrar el login (tarea 1.9).
  if (!cargando && sesion && !enviando) {
    return <Navigate to={sesion && desde && destinoPermitido(desde, sesion.permisos) ? desde : '/'} replace />
  }

  async function onSubmit(datos: FormularioLogin) {
    if (enviandoRef.current) return

    if (!recaptcha.token) {
      setErrorCaptcha(
        recaptcha.estado === 'error'
          ? 'No se pudo cargar la verificación. Pulsa «Reintentar verificación».'
          : recaptcha.estado === 'cargando'
            ? 'Espera a que termine de cargar la verificación.'
            : 'Marca la casilla «No soy un robot» para continuar.',
      )
      captchaRef.current?.focus()
      return
    }

    enviandoRef.current = true
    setErrorLogin(null)
    setErrorCaptcha(null)
    setEnviando(true)
    if (!reducirMovimiento && !webglNoDisponible) void cargarOnda()

    try {
      const nuevaSesion = await iniciarSesion(datos.email.trim(), datos.clave, recaptcha.token)
      // Entra apenas llega la respuesta: la animación nunca retrasa el ingreso.
      const destino = desde && destinoPermitido(desde, nuevaSesion.permisos) ? desde : '/'
      navigate(destino, { replace: true })
    } catch (error) {
      const clasificado = clasificarError(error)
      enviandoRef.current = false
      setEnviando(false)

      if (clasificado.tipo === 'verificacion') {
        // Muestra «Verificación expirada. Márcala otra vez.» junto al widget y lleva el foco ahí.
        recaptcha.reiniciar('expirado')
        requestAnimationFrame(() => captchaRef.current?.focus())
        return
      }

      recaptcha.reiniciar()
      setErrorLogin(clasificado)
      // Devuelve el foco donde el usuario debe actuar; el correo se conserva.
      requestAnimationFrame(() => {
        if (clasificado.tipo === 'credenciales') setFocus('clave', { shouldSelect: true })
        else alertaRef.current?.focus()
      })
    }
  }

  const ondaActiva = mostrarOnda && !reducirMovimiento && !webglNoDisponible
  const idErrorEmail = 'login-email-error'
  const idErrorClave = 'login-clave-error'
  const idEstadoCaptcha = 'login-captcha-estado'

  return (
    <div className={`pantalla-login${enviando ? ' pantalla-login--enviando' : ''}`}>
      <div className="pantalla-login__halo" aria-hidden="true" />

      {ondaActiva && (
        <Suspense fallback={null}>
          <OndaLiquida onFallo={() => setWebglNoDisponible(true)} />
        </Suspense>
      )}

      <div className="pantalla-login__columna">
        <Link to="/" className="enlace-volver">
          <span aria-hidden="true">←</span> Volver al inicio
        </Link>

        <div className="pantalla-login__card">
          <div className="pantalla-login__marca">
            <span className="pantalla-login__logo">CasaControl</span>
            <p>Gestión centralizada de propiedades, contratos y reportes.</p>
          </div>

          {desde && (
            <p className="alerta alerta--info">Inicia sesión para continuar a la página que abriste.</p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={enviando}>
            <h1 className="pantalla-login__titulo">Iniciar sesión</h1>

            <div className="campo">
              <label htmlFor="email">Correo</label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? idErrorEmail : undefined}
                readOnly={enviando}
                {...register('email')}
              />
              {errors.email && (
                <p className="campo-error" id={idErrorEmail}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="campo">
              <label htmlFor="clave">Clave</label>
              <div className="campo-clave">
                <input
                  id="clave"
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={errors.clave || errorLogin?.tipo === 'credenciales' ? true : undefined}
                  aria-describedby={
                    errors.clave ? idErrorClave : errorLogin?.tipo === 'credenciales' ? 'login-alerta' : undefined
                  }
                  readOnly={enviando}
                  {...register('clave')}
                />
                <button
                  type="button"
                  className="campo-clave__alternar"
                  onClick={() => setVerClave((v) => !v)}
                  aria-controls="clave"
                >
                  {verClave ? 'Ocultar' : 'Mostrar'}
                  <span className="sr-only"> contraseña</span>
                </button>
              </div>
              {errors.clave && (
                <p className="campo-error" id={idErrorClave}>
                  {errors.clave.message}
                </p>
              )}
            </div>

            <div
              className="pantalla-login__verificacion"
              ref={captchaRef}
              tabIndex={-1}
              role="group"
              aria-labelledby="login-captcha-titulo"
              aria-describedby={idEstadoCaptcha}
            >
              <span id="login-captcha-titulo" className="sr-only">
                Verificación anti-robots
              </span>
              <div
                className={`pantalla-login__captcha pantalla-login__captcha--${recaptcha.estado}`}
                ref={recaptcha.contenedorRef}
              />
              <div id={idEstadoCaptcha} className="pantalla-login__captcha-estado" aria-live="polite">
                {recaptcha.estado === 'cargando' && (
                  <span className="estado-linea">
                    <span className="indicador-giro" aria-hidden="true" /> Cargando verificación…
                  </span>
                )}
                {recaptcha.estado === 'expirado' && !errorCaptcha && (
                  <span className="estado-linea estado-linea--aviso">Verificación expirada o no válida. Márcala otra vez.</span>
                )}
                {recaptcha.estado === 'error' && (
                  <span className="estado-linea estado-linea--error">
                    No se pudo cargar la verificación.
                    <button type="button" className="boton-enlace" onClick={recaptcha.reintentar}>
                      Reintentar verificación
                    </button>
                  </span>
                )}
                {errorCaptcha && <span className="campo-error">{errorCaptcha}</span>}
              </div>
              {RECAPTCHA_ES_PRUEBA && import.meta.env.DEV && (
                <p className="pantalla-login__nota">Entorno de desarrollo: se usa la clave de prueba de reCAPTCHA.</p>
              )}
            </div>

            <div
              id="login-alerta"
              ref={alertaRef}
              tabIndex={-1}
              className={errorLogin ? `alerta alerta--error alerta--${errorLogin.tipo}` : 'sr-only'}
              role={errorLogin ? 'alert' : undefined}
            >
              {errorLogin?.mensaje}
            </div>

            <button type="submit" className="boton-bloque" disabled={enviando} aria-disabled={enviando}>
              {enviando && <span className="indicador-giro indicador-giro--claro" aria-hidden="true" />}
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
            <p className="sr-only" role="status" aria-live="polite">
              {enviando ? 'Ingresando, espera un momento.' : ''}
            </p>
          </form>

          <p className="pantalla-login__ayuda">
            ¿No puedes entrar? <Link to="/ayuda">Ayuda para ingresar</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
