import { Link } from 'react-router-dom'
import { AvisosVencimiento, type AlertaContrato } from '../components/AvisosVencimiento'
import { api } from '../api/cliente'
import { EstadoError } from '../components/Estados'
import { Icono } from '../components/Icono'
import { useAuth } from '../context/AuthContext'
import { useConsulta } from '../hooks/useConsulta'
import { diasHasta, mes as nombreMes, mesActual, moneda } from '../lib/formato'

interface PropiedadResumen {
  id: string
  estado: 'rentada' | 'libre' | 'mantenimiento'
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
          <p className="encabezado-pagina__sub">Hola, {sesion!.nombre}. Primero lo urgente; después, cómo va {nombreMes(mes)}.</p>
        </div>
      </div>

      {permisos.contratos && (
        <section className="panel panel--atencion" aria-labelledby="resumen-atencion">
          <div className="panel__encabezado">
            <h2 id="resumen-atencion">Requiere tu atención</h2>
            <Link to="/contratos?filtro=por-vencer">Ver contratos por vencer</Link>
          </div>
          {alertas.error ? (
            <EstadoError mensaje={alertas.error} onReintentar={alertas.recargar} />
          ) : alertas.cargandoInicial ? (
            <p className="texto-suave" role="status">
              Cargando vencimientos…
            </p>
          ) : alertas.datos && alertas.datos.length > 0 ? (
            <AvisosVencimiento
              alertas={alertas.datos}
              accion={(alerta) => (
                <Link to={`/contratos?filtro=por-vencer&contrato=${alerta.id}`} className="lista-avisos__accion">
                  Abrir contrato<span className="sr-only"> de {alerta.propiedad_nombre}</span>
                </Link>
              )}
            />
          ) : (
            <p className="texto-suave">Todo en orden: ningún contrato está dentro de su plazo de aviso.</p>
          )}
        </section>
      )}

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

    </div>
  )
}
