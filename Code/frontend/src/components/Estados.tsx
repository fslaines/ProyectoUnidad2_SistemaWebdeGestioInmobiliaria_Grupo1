import type { ReactNode } from 'react'

// Esqueleto discreto: solo para la carga inicial, con la misma altura que la tabla para evitar saltos.
export function EsqueletoTabla({ filas = 5, columnas = 4 }: { filas?: number; columnas?: number }) {
  return (
    <div className="tabla-contenedor" aria-busy="true">
      <span className="sr-only" role="status">
        Cargando…
      </span>
      <div className="esqueleto-tabla" aria-hidden="true">
        {Array.from({ length: filas }, (_, fila) => (
          <div className="esqueleto-tabla__fila" key={fila}>
            {Array.from({ length: columnas }, (_, columna) => (
              <span className="esqueleto" key={columna} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="estado estado--error" role="alert">
      <strong>No se pudo cargar la información</strong>
      <p>{mensaje}</p>
      <button type="button" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  )
}

export function EstadoVacio({ titulo, children, accion }: { titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="estado">
      <strong>{titulo}</strong>
      {children && <p>{children}</p>}
      {accion}
    </div>
  )
}

/**
 * Contenedor de tabla: en pantallas estrechas se desplaza dentro de sí mismo (nunca la página),
 * con nombre accesible y foco de teclado para poder desplazarlo.
 */
export function AreaTabla({ etiqueta, actualizando, children }: { etiqueta: string; actualizando?: boolean; children: ReactNode }) {
  return (
    <div
      className={`tabla-contenedor${actualizando ? ' tabla-contenedor--actualizando' : ''}`}
      role="region"
      aria-label={etiqueta}
      tabIndex={0}
    >
      {children}
    </div>
  )
}

// Indicador de actualización: los datos anteriores siguen visibles mientras llega la nueva consulta.
export function IndicadorActualizando({ activo }: { activo: boolean }) {
  return (
    <span className={`actualizando${activo ? ' actualizando--activo' : ''}`} role="status" aria-live="polite">
      {activo ? 'Actualizando…' : ''}
    </span>
  )
}
