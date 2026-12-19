import { Link } from 'react-router-dom'

// Destino real del enlace «Ayuda para ingresar»: explica, con lo que hoy hace el sistema,
// cómo se obtiene una cuenta y qué hacer ante cada problema de acceso.
export function Ayuda() {
  return (
    <div className="pantalla-ayuda">
      <div className="pantalla-login__halo" aria-hidden="true" />
      <main className="pantalla-ayuda__card">
        <Link to="/login" className="enlace-volver">
          <span aria-hidden="true">←</span> Volver a iniciar sesión
        </Link>
        <h1>Ayuda para ingresar</h1>

        <section aria-labelledby="ayuda-cuenta">
          <h2 id="ayuda-cuenta">¿Cómo obtengo una cuenta?</h2>
          <p>
            CasaControl funciona en piloto privado y no tiene registro abierto. El administrador de tu organización crea
            cada usuario desde <strong>Usuarios y roles</strong> y le asigna un rol (propietario, administrador,
            asistente u otro que haya creado). Pídele que te dé de alta con tu correo.
          </p>
        </section>

        <section aria-labelledby="ayuda-clave">
          <h2 id="ayuda-clave">Olvidé mi contraseña</h2>
          <p>
            Por ahora no hay recuperación automática por correo. El administrador puede asignarte una contraseña nueva (mínimo
            8 caracteres) al editar tu usuario.
          </p>
        </section>

        <section aria-labelledby="ayuda-bloqueo">
          <h2 id="ayuda-bloqueo">«Demasiados intentos fallidos»</h2>
          <p>
            Tras 3 intentos fallidos con el mismo correo, el acceso se pausa durante 10 minutos para proteger la cuenta.
            Espera ese tiempo y vuelve a intentarlo.
          </p>
        </section>

        <section aria-labelledby="ayuda-verificacion">
          <h2 id="ayuda-verificacion">La verificación no carga o expiró</h2>
          <p>
            La casilla «No soy un robot» la provee Google reCAPTCHA y necesita conexión a internet. Si dice que expiró,
            márcala otra vez. Si no carga, pulsa «Reintentar verificación», desactiva bloqueadores de contenido para este
            sitio o prueba con otra red.
          </p>
        </section>

        <section aria-labelledby="ayuda-inactivo">
          <h2 id="ayuda-inactivo">«Tu usuario está inactivo»</h2>
          <p>Un administrador desactivó la cuenta. Solo él puede reactivarla desde Usuarios y roles.</p>
        </section>
      </main>
    </div>
  )
}
