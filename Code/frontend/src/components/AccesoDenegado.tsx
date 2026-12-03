import { Link } from 'react-router-dom'

export function AccesoDenegado() {
  return (
    <div className="acceso-denegado">
      <h1>Acceso denegado</h1>
      <p>Tu rol no tiene permiso para ver esta sección. Si lo necesitas, pide a un administrador que lo habilite.</p>
      <Link to="/" className="boton-enlace-primario">
        Ir a mi inicio
      </Link>
    </div>
  )
}
