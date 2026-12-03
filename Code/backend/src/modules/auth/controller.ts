import { envolverAsync } from '../../utils/envolverAsync.js'
import { loginSchema } from './schemas.js'
import { iniciarSesion, obtenerSesion } from './service.js'

export const login = envolverAsync(async (req, res) => {
  const { email, clave, captcha } = loginSchema.parse(req.body)
  const resultado = await iniciarSesion(email, clave, captcha, req.ip)
  res.json(resultado)
})

export const yo = envolverAsync(async (req, res) => {
  const sesion = await obtenerSesion(req.usuario!.id)
  res.json(sesion)
})
