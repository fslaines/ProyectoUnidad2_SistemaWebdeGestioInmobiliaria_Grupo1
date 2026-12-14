// Doble de prueba (stub) del servicio externo reCAPTCHA de Google.
// El entorno de pruebas no tiene salida a www.google.com; las claves de prueba
// de Google responden siempre success=true, así que el stub reproduce ese
// comportamiento SOLO para la URL de siteverify. Cualquier otra petición pasa sin cambios.
const fetchOriginal = globalThis.fetch
globalThis.fetch = async (url, opciones) => {
  if (String(url).includes('recaptcha/api/siteverify')) {
    return new Response(JSON.stringify({ success: true, stub: true }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    })
  }
  return fetchOriginal(url, opciones)
}
