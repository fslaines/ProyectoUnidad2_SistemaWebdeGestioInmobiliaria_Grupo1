import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { FondoEscultura } from '../components/login/FondoEscultura'
import { destinoPermitido } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { RECAPTCHA_ES_PRUEBA, useRecaptcha } from '../hooks/useRecaptcha'

const esquemaLogin = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Ingresa tu correo electrónico')
    .email('Revisa el correo electrónico, por ejemplo nombre@dominio.com'),
  clave: z.string().min(1, 'Ingresa tu contraseña'),
})

type FormularioLogin = z.infer<typeof esquemaLogin>

type ErrorLogin = { tipo: 'credenciales' | 'verificacion' | 'conexion' | 'bloqueo' | 'otro'; mensaje: string }

function clasificarError(error: unknown): ErrorLogin {
  const respuesta = (error as { response?: { status?: number; data?: { error?: string; mensaje?: string } } }).response
  if (!respuesta) {
    return { tipo: 'conexion', mensaje: 'No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.' }
  }
  const codigo = respuesta.data?.error
  if (codigo === 'credenciales_invalidas') {
    return { tipo: 'credenciales', mensaje: 'El correo electrónico o la contraseña no coinciden. Revisa ambos datos y vuelve a intentarlo.' }
  }
  if (codigo === 'captcha_invalido') {
    return { tipo: 'verificacion', mensaje: 'La verificación expiró o no es válida.' }
  }
  if (codigo === 'bloqueado_temporalmente') {
    return { tipo: 'bloqueo', mensaje: 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.' }
  }
  if (codigo === 'usuario_inactivo') {
    return { tipo: 'otro', mensaje: 'Tu usuario está inactivo. Pide a un administrador que lo reactive.' }
  }
  if ((respuesta.status ?? 500) >= 500) {
    return { tipo: 'conexion', mensaje: 'El servidor no respondió como esperábamos. Vuelve a intentarlo en un momento.' }
  }
  return { tipo: 'otro', mensaje: respuesta.data?.mensaje ?? 'No se pudo iniciar sesión.' }
}

export function Login() {
  const { sesion, cargando, iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const recaptcha = useRecaptcha()

  const [errorLogin, setErrorLogin] = useState<ErrorLogin | null>(null)
  const [avisoVerificacion, setAvisoVerificacion] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [verClave, setVerClave] = useState(false)

  const alertaRef = useRef<HTMLDivElement>(null)
  const verificacionRef = useRef<HTMLDivElement>(null)
  const enviandoRef = useRef(false)

  const desde = (location.state as { desde?: string } | null)?.desde

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<FormularioLogin>({ resolver: zodResolver(esquemaLogin), shouldFocusError: true })

  // Al verificarse o expirar, el estado del widget reemplaza el aviso anterior.
  useEffect(() => {
    if (recaptcha.estado === 'verificado' || recaptcha.estado === 'expirado') setAvisoVerificacion(null)
  }, [recaptcha.estado])

  // Si ya hay sesión, el botón atrás no debe volver a mostrar el login (tarea 1.9).
  if (!cargando && sesion && !enviando) {
    return <Navigate to={desde && destinoPermitido(desde, sesion.permisos) ? desde : '/'} replace />
  }

  async function onSubmit(datos: FormularioLogin) {
    if (enviandoRef.current) return

    if (!recaptcha.token) {
      setAvisoVerificacion(
        recaptcha.estado === 'error'
          ? 'La verificación no cargó. Pulsa «Reintentar verificación».'
          : recaptcha.estado === 'cargando'
            ? 'Espera a que termine de cargar la verificación.'
            : 'Marca la casilla «No soy un robot» para continuar.',
      )
      verificacionRef.current?.focus()
      return
    }

    enviandoRef.current = true
    setErrorLogin(null)
    setAvisoVerificacion(null)
    setEnviando(true)

    try {
      const nuevaSesion = await iniciarSesion(datos.email.trim(), datos.clave, recaptcha.token)
      // Entra apenas llega la respuesta: el fondo nunca retrasa el ingreso.
      navigate(desde && destinoPermitido(desde, nuevaSesion.permisos) ? desde : '/', { replace: true })
    } catch (error) {
      const clasificado = clasificarError(error)
      enviandoRef.current = false
      setEnviando(false)

      if (clasificado.tipo === 'verificacion') {
        recaptcha.reiniciar('expirado')
        requestAnimationFrame(() => verificacionRef.current?.focus())
        return
      }

      recaptcha.reiniciar()
      setErrorLogin(clasificado)
      // El correo se conserva; el foco va donde hay que actuar.
      requestAnimationFrame(() => {
        if (clasificado.tipo === 'credenciales') setFocus('clave', { shouldSelect: true })
        else alertaRef.current?.focus()
      })
    }
  }

  const estado = recaptcha.estado

  return (
    <div className="pantalla-login">
      {/* Mismo fondo durante todo el flujo: más lento mientras se valida el acceso. */}
      <FondoEscultura ritmo={enviando ? 0.3 : 1} />

      <main className="pantalla-login__columna">
        <Link to="/" className="enlace-volver">
          <span aria-hidden="true">←</span> Volver al inicio
        </Link>

        <div className="pantalla-login__card">
          <p className="pantalla-login__firma">
            <span className="pantalla-login__isotipo" aria-hidden="true" />
            CasaControl
          </p>
          <h1 className="pantalla-login__titulo">Iniciar sesión</h1>

          {desde && <p className="alerta alerta--info">Inicia sesión para continuar a la página que abriste.</p>}

          <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={enviando}>
            <div className="campo">
              <label htmlFor="email">Correo electrónico</label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                readOnly={enviando}
                {...register('email')}
              />
              {errors.email && (
                <p className="campo-error" id="login-email-error">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="campo">
              <label htmlFor="clave">Contraseña</label>
              <div className="campo-clave">
                <input
                  id="clave"
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={errors.clave || errorLogin?.tipo === 'credenciales' ? true : undefined}
                  aria-describedby={errors.clave ? 'login-clave-error' : errorLogin?.tipo === 'credenciales' ? 'login-alerta' : undefined}
                  readOnly={enviando}
                  {...register('clave')}
                />
                <button type="button" className="campo-clave__alternar" onClick={() => setVerClave((v) => !v)} aria-controls="clave">
                  {verClave ? 'Ocultar' : 'Mostrar'}
                  <span className="sr-only"> contraseña</span>
                </button>
              </div>
              {errors.clave && (
                <p className="campo-error" id="login-clave-error">
                  {errors.clave.message}
                </p>
              )}
            </div>

            <div
              className="verificacion"
              ref={verificacionRef}
              tabIndex={-1}
              role="group"
              aria-labelledby="verificacion-titulo"
              aria-describedby="verificacion-estado"
            >
              <span id="verificacion-titulo" className="verificacion__titulo">
                Verificación
              </span>
              {/* Caja de alto fijo: cargando, lista, expirada o fallida ocupan el mismo espacio. */}
              <div className={`verificacion__caja verificacion__caja--${estado}`}>
                <div className="verificacion__widget" ref={recaptcha.contenedorRef} />
                {estado === 'cargando' && (
                  <div className="verificacion__estado-caja">
                    <span className="indicador-giro" aria-hidden="true" /> Cargando verificación…
                  </div>
                )}
                {estado === 'error' && (
                  <div className="verificacion__estado-caja verificacion__estado-caja--error">
                    <span>No se pudo cargar la verificación.</span>
                    <button type="button" className="boton-secundario boton-pequeno" onClick={recaptcha.reintentar}>
                      Reintentar verificación
                    </button>
                  </div>
                )}
              </div>
              <p id="verificacion-estado" className="verificacion__mensaje" aria-live="polite">
                {avisoVerificacion ? (
                  <span className="campo-error">{avisoVerificacion}</span>
                ) : estado === 'expirado' ? (
                  <span className="texto-aviso">Verificación expirada o no válida. Márcala otra vez.</span>
                ) : estado === 'verificado' ? (
                  <span className="texto-exito">Verificación completada.</span>
                ) : estado === 'error' ? (
                  <span className="sr-only">No se pudo cargar la verificación.</span>
                ) : null}
              </p>
              {RECAPTCHA_ES_PRUEBA && import.meta.env.DEV && (
                <p className="verificacion__nota">Desarrollo: reCAPTCHA en modo de prueba.</p>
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

            <button type="submit" className="boton-bloque boton-acceso" disabled={enviando} aria-disabled={enviando}>
              {enviando && <span className="indicador-giro indicador-giro--claro" aria-hidden="true" />}
              {enviando ? 'Ingresando…' : errorLogin ? 'Volver a intentar' : 'Ingresar'}
            </button>
            <p className="sr-only" role="status" aria-live="polite">
              {enviando ? 'Ingresando, espera un momento.' : ''}
            </p>
          </form>

          <p className="pantalla-login__ayuda">
            ¿No puedes entrar? <Link to="/ayuda">Ayuda para ingresar</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
