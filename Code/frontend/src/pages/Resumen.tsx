import { Link } from 'react-router-dom'
import { api } from '../api/cliente'
import { EstadoError } from '../components/Estados'
import { Icono } from '../components/Icono'
import { useAuth } from '../context/AuthContext'
import { useConsulta } from '../hooks/useConsulta'
import { diasHasta, fecha, mes as nombreMes, mesActual, moneda, textoDiasRestantes } from '../lib/formato'

interface PropiedadResumen {
  id: string
  estado: 'rentada' | 'libre' | 'mantenimiento'
}

interface AlertaContrato {
  id: string
  propiedad_nombre: string
  fecha_vencimiento: string
}

interface Consolidado {
  ingresos: number
  egresos: number
  comision: number
  utilidad_neta: number
}

// Resumen del propietario con datos reales: cada indicador lleva al listado filtrado que lo explica.
export function Resumen() {
  const { sesion } = useAuth()
  const permisos = sesion!.permisos
  const mes = mesActual()

  const propiedades = useConsulta(() => api.get<PropiedadResumen[]>('/propiedades').then((r) => r.data), [])
  const alertas = useConsulta(() => api.get<AlertaContrato[]>('/alertas/contratos').then((r) => r.data), [], {
    activa: permisos.contratos,
  })
  const reporte = useConsulta(
    () => api.get<{ consolidado: Consolidado }>('/reportes/mensual', { params: { mes } }).then((r) => r.data.consolidado),
    [mes],
    { activa: permisos.reportes },
  )

  const libres = propiedades.datos?.filter((p) => p.estado === 'libre').length
  const total = propiedades.datos?.length
  const porVencer = alertas.datos?.filter((a) => diasHasta(a.fecha_vencimiento) >= 0) ?? []
  const vencidos = (alertas.datos?.length ?? 0) - porVencer.length

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <div>
          <h1>Resumen</h1>
          <p className="encabezado-pagina__sub">Hola, {sesion!.nombre}. Esto es lo que requiere tu atención en {nombreMes(mes)}.</p>
        </div>
      </div>

      <div className="kpis kpis--resumen">
        {permisos.contratos && (
          <Link to="/contratos?filtro=por-vencer" className="kpi kpi--enlace">
            <span className="kpi__etiqueta">Contratos por vencer</span>
            <span className="kpi__valor">{alertas.cargandoInicial ? '—' : alertas.error ? '!' : porVencer.length}</span>
            <span className="kpi__detalle">
              {alertas.error
                ? 'No se pudo consultar'
                : vencidos > 0
                  ? `y ${vencidos} ya vencido${vencidos === 1 ? '' : 's'}`
                  : 'Dentro del plazo de aviso'}
              <Icono nombre="flecha" tamano={14} />
            </span>
          </Link>
        )}

        <Link to="/propiedades?estado=libre" className="kpi kpi--enlace">
          <span className="kpi__etiqueta">Inmuebles disponibles</span>
          <span className="kpi__valor">{propiedades.cargandoInicial ? '—' : propiedades.error ? '!' : libres}</span>
          <span className="kpi__detalle">
            {propiedades.error ? 'No se pudo consultar' : total !== undefined ? `de ${total} propiedades` : ' '}
            <Icono nombre="flecha" tamano={14} />
          </span>
        </Link>

        {permisos.reportes && (
          <Link to={`/reportes?mes=${mes}`} className="kpi kpi--enlace">
            <span className="kpi__etiqueta">Utilidad neta de {nombreMes(mes)}</span>
            <span className="kpi__valor cifra">
              {reporte.cargandoInicial ? '—' : reporte.error ? '!' : moneda(reporte.datos?.utilidad_neta)}
            </span>
            <span className="kpi__detalle cifra">
              {reporte.datos
                ? `Ingresos ${moneda(reporte.datos.ingresos)} · Egresos ${moneda(reporte.datos.egresos)}`
                : reporte.error
                  ? 'No se pudo consultar'
                  : ' '}
              <Icono nombre="flecha" tamano={14} />
            </span>
          </Link>
        )}
      </div>

      {propiedades.error && <EstadoError mensaje={propiedades.error} onReintentar={propiedades.recargar} />}

      {permisos.contratos && (
        <section className="panel" aria-labelledby="resumen-vencimientos">
          <div className="panel__encabezado">
            <h2 id="resumen-vencimientos">Vencimientos próximos</h2>
            <Link to="/contratos?filtro=por-vencer">Ver todos</Link>
          </div>
          {alertas.error ? (
            <EstadoError mensaje={alertas.error} onReintentar={alertas.recargar} />
          ) : alertas.cargandoInicial ? (
            <p className="texto-suave" role="status">
              Cargando vencimientos…
            </p>
          ) : alertas.datos && alertas.datos.length > 0 ? (
            <ul className="lista-avisos">
              {alertas.datos.slice(0, 5).map((alerta) => {
                const dias = diasHasta(alerta.fecha_vencimiento)
                return (
                  <li key={alerta.id} className="lista-avisos__item">
                    <div>
                      <strong>{alerta.propiedad_nombre}</strong>
                      <span className="texto-suave"> · vence el {fecha(alerta.fecha_vencimiento)}</span>
                    </div>
                    <span className={`etiqueta ${dias < 0 ? 'etiqueta--inactivo' : 'etiqueta--advertencia'}`}>
                      {textoDiasRestantes(dias)}
                    </span>
                    <Link to={`/contratos?filtro=por-vencer&contrato=${alerta.id}`} className="lista-avisos__accion">
                      Abrir contrato<span className="sr-only"> de {alerta.propiedad_nombre}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="texto-suave">Ningún contrato está dentro de su plazo de aviso.</p>
          )}
        </section>
      )}
    </div>
  )
}
