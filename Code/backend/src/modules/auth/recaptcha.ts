import { env } from '../../config/env.js'

export async function verificarRecaptcha(token: string, ip?: string) {
  if (!token) return false

  const parametros = new URLSearchParams({
    secret: env.RECAPTCHA_SECRET_KEY,
    response: token,
  })
  if (ip) parametros.set('remoteip', ip)

  try {
    const respuesta = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: parametros,
    })
    const datos = (await respuesta.json()) as { success?: boolean }
    return datos.success === true
  } catch {
    // Si Google no responde (sin internet, caído, etc.) no dejamos entrar a nadie.
    return false
  }
}
