import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../api/cliente'
import type { Permisos } from '../context/AuthContext'
import { camposError, mensajeError } from '../lib/formato'
import { Dialogo } from './Dialogo'
import { ErrorCampo, propsCampo } from './ErrorCampo'

const esquemaRol = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(40, 'El nombre admite hasta 40 caracteres'),
  permisos: z.array(z.string()),
})
type FormularioRol = z.infer<typeof esquemaRol>

interface Props {
  modulos: { clave: keyof Permisos; etiqueta: string }[]
  onCerrar: () => void
  onCreado: (nombre: string) => Promise<void>
}

export function DialogoNuevoRol({ modulos, onCerrar, onCreado }: Props) {
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormularioRol>({ resolver: zodResolver(esquemaRol), defaultValues: { nombre: '', permisos: [] } })

  async function guardar({ nombre, permisos }: FormularioRol) {
    setErrorFormulario(null)
    try {
      await api.post('/roles', { nombre, permisos: Object.fromEntries(permisos.map((clave) => [clave, true])) })
    } catch (error) {
      const errorNombre = camposError(error).nombre
      if (errorNombre) setError('nombre', { message: errorNombre }, { shouldFocus: true })
      else setErrorFormulario(mensajeError(error, 'No se pudo crear el rol.'))
      return
    }
    await onCreado(nombre)
  }

  return (
    <Dialogo titulo="Nuevo rol" onCerrar={onCerrar} bloqueado={isSubmitting}>
      <form onSubmit={handleSubmit(guardar)} noValidate>
        <div className="campo">
          <label htmlFor="rol-nombre">Nombre del rol *</label>
          <input autoComplete="off" maxLength={40} {...propsCampo('rol-nombre', errors.nombre)} {...register('nombre')} />
          <ErrorCampo id="rol-nombre" error={errors.nombre} />
        </div>

        <fieldset className="fieldset-plano casillas-permisos" aria-describedby="rol-permisos-ayuda">
          <legend>Módulos que puede usar</legend>
          {modulos.map(({ clave, etiqueta }) => (
            <div className="campo--casilla" key={clave}>
              <label htmlFor={`rol-permiso-${clave}`}>
                <input id={`rol-permiso-${clave}`} type="checkbox" className="casilla" value={clave} {...register('permisos')} /> {etiqueta}
              </label>
            </div>
          ))}
        </fieldset>
        <p className="campo-ayuda" id="rol-permisos-ayuda">
          En esos módulos verá las propiedades de todos los propietarios. Puedes cambiar los permisos después en la tabla.
        </p>

        {errorFormulario && (
          <p className="alerta alerta--error" role="alert">
            {errorFormulario}
          </p>
        )}

        <div className="modal__acciones">
          <button type="button" className="boton-secundario" onClick={onCerrar} disabled={isSubmitting}>
            Cancelar
          </button>
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? 'Creando…' : 'Crear rol'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}
