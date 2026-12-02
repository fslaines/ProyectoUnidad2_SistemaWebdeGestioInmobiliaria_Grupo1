import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '../context/AuthContext'

const esquemaLogin = z.object({
  email: z.string().email('Ingresa un correo válido'),
  clave: z.string().min(1, 'Ingresa tu clave'),
})

type FormularioLogin = z.infer<typeof esquemaLogin>

export function Login() {
  const { sesion, cargando, iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const [errorServidor, setErrorServidor] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormularioLogin>({ resolver: zodResolver(esquemaLogin) })

  // Si ya hay sesión, el botón atrás no debe volver a mostrar el login (tarea 1.9).
  if (!cargando && sesion) return <Navigate to="/" replace />

  async function onSubmit(datos: FormularioLogin) {
    setErrorServidor(null)
    setEnviando(true)
    try {
      await iniciarSesion(datos.email, datos.clave)
      navigate('/', { replace: true })
    } catch (error) {
      const mensaje =
        (error as { response?: { data?: { mensaje?: string } } }).response?.data?.mensaje ??
        'No se pudo iniciar sesión'
      setErrorServidor(mensaje)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="pantalla-login">
      <div className="pantalla-login__panel">
        <h1>CasaControl</h1>
        <p>Gestión centralizada de propiedades, contratos y reportes.</p>
      </div>

      <div className="pantalla-login__formulario">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <h2>Iniciar sesión</h2>

          <label htmlFor="email">Correo</label>
          <input id="email" type="email" autoComplete="username" {...register('email')} />
          {errors.email && <p className="campo-error">{errors.email.message}</p>}

          <label htmlFor="clave">Clave</label>
          <input id="clave" type="password" autoComplete="current-password" {...register('clave')} />
          {errors.clave && <p className="campo-error">{errors.clave.message}</p>}

          {errorServidor && <p className="campo-error">{errorServidor}</p>}

          <button type="submit" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  )
}
