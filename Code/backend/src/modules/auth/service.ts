import bcrypt from 'bcrypt'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { env } from '../../config/env.js'
import { pool } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { obtenerPermisos } from './permisosCache.js'
import { verificarRecaptcha } from './recaptcha.js'

// Contador de fallos en memoria (un Map por email): evita agregar una tabla solo para esto.
interface IntentoFallido {
  fallos: number
  primerFallo: number
  bloqueadoHasta?: number
}

const VENTANA_MS = 10 * 60 * 1000
const MAX_FALLOS = 3
const intentosFallidos = new Map<string, IntentoFallido>()

function revisarBloqueo(email: string) {
  const entrada = intentosFallidos.get(email)
  if (!entrada) return

  if (entrada.bloqueadoHasta && Date.now() < entrada.bloqueadoHasta) {
    throw new ErrorHttp(429, 'bloqueado_temporalmente', 'Demasiados intentos fallidos. Intenta de nuevo en unos minutos.')
  }

  if (Date.now() - entrada.primerFallo > VENTANA_MS) {
    intentosFallidos.delete(email)
  }
}

function registrarFallo(email: string) {
  const entrada = intentosFallidos.get(email) ?? { fallos: 0, primerFallo: Date.now() }
  entrada.fallos += 1
  if (entrada.fallos >= MAX_FALLOS) {
    entrada.bloqueadoHasta = Date.now() + VENTANA_MS
  }
  intentosFallidos.set(email, entrada)
}

export async function iniciarSesion(email: string, clave: string, captcha: string, ip?: string) {
  if (!(await verificarRecaptcha(captcha, ip))) {
    throw new ErrorHttp(400, 'captcha_invalido', 'El captcha no es válido. Vuelve a intentarlo.')
  }

  revisarBloqueo(email)

  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.password_hash, u.rol::text AS rol, r.etiqueta AS rol_nombre, u.activo,
            uc.cuenta_id, c.activa AS cuenta_activa
     FROM usuario u
     JOIN permisos_rol r ON r.rol = u.rol
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.email = $1`,
    [email],
  )
  const usuario = rows[0]

  // Mismo mensaje si el email no existe o si la clave está mal, para no revelar qué falló.
  if (!usuario) {
    registrarFallo(email)
    throw new ErrorHttp(401, 'credenciales_invalidas', 'Correo o contraseña incorrectos')
  }

  if (!usuario.activo) {
    throw new ErrorHttp(403, 'usuario_inactivo', 'El usuario está inactivo')
  }
  if (usuario.rol !== 'administrador' && (!usuario.cuenta_id || !usuario.cuenta_activa)) {
    throw new ErrorHttp(403, 'cuenta_inactiva', 'La cuenta no tiene acceso activo')
  }

  const coincide = await bcrypt.compare(clave, usuario.password_hash)
  if (!coincide) {
    registrarFallo(email)
    throw new ErrorHttp(401, 'credenciales_invalidas', 'Correo o contraseña incorrectos')
  }

  intentosFallidos.delete(email)

  const token = jwt.sign(
    { sub: usuario.id },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRA_EN } as SignOptions,
  )
  const permisos = await obtenerPermisos(usuario.rol, usuario.id)

  return {
    token,
    id: usuario.id as string,
    nombre: usuario.nombre as string,
    rol: usuario.rol as string,
    rol_nombre: usuario.rol_nombre as string,
    permisos,
  }
}

export async function obtenerSesion(usuarioId: string) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.rol::text AS rol, r.etiqueta AS rol_nombre, u.activo,
            uc.cuenta_id, c.activa AS cuenta_activa
     FROM usuario u
     JOIN permisos_rol r ON r.rol = u.rol
     LEFT JOIN usuario_cuenta uc ON uc.usuario_id = u.id
     LEFT JOIN cuenta c ON c.id = uc.cuenta_id
     WHERE u.id = $1`,
    [usuarioId],
  )
  const usuario = rows[0]

  if (!usuario || !usuario.activo) {
    throw new ErrorHttp(401, 'no_autenticado', 'La sesión ya no es válida')
  }
  if (usuario.rol !== 'administrador' && (!usuario.cuenta_id || !usuario.cuenta_activa)) {
    throw new ErrorHttp(403, 'cuenta_inactiva', 'La cuenta no tiene acceso activo')
  }

  const permisos = await obtenerPermisos(usuario.rol, usuarioId)
  return {
    id: usuario.id as string,
    nombre: usuario.nombre as string,
    rol: usuario.rol as string,
    rol_nombre: usuario.rol_nombre as string,
    permisos,
  }
}
