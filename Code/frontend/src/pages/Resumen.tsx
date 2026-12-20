import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/cliente'
import { AvisosVencimiento, type AlertaContrato } from '../components/AvisosVencimiento'
import { EstadoError } from '../components/Estados'
import { Icono } from '../components/Icono'
import { MaquetaIso } from '../components/MaquetaIso'
import { useAuth } from '../context/AuthContext'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useConsulta } from '../hooks/useConsulta'
import { conMayuscula, diasHasta, fecha, fechaLarga, iniciales, mes as nombreMes, mesActual, moneda, textoDiasRestantes } from '../lib/formato'

interface PropiedadResumen {
  id: string
  nombre: string
  predio: string
  ubicacion: string
  estado: string
  activa: boolean
}

interface Consolidado {
  ingresos: number
  egresos: number
  comision: number
  utilidad_neta: number
}

interface FilaCierre {
  propiedad_id: string
  propiedad_nombre: string
  estado: 'abierto' | 'en_revision' | 'cerrado'
  cerrado_en: string | null
  tiene_ingresos: boolean
}

interface UsuarioEquipo {
  id: string
  nombre: string
  rol_nombre: string
  activo: boolean
}

interface PaginaEquipo {
  usuarios: UsuarioEquipo[]
  total: number
}

const ETIQUETA_CIERRE = {
  abierto: { clase: 'etiqueta--info', texto: 'Abierto' },
  en_revision: { clase: 'etiqueta--advertencia', texto: 'En revisión' },
  cerrado: { clase: 'etiqueta--activo', texto: 'Cerrado' },
} as const

const CLASE_ESTADO: Record<string, string> = { rentada: 'etiqueta--activo', libre: 'etiqueta--info', mantenimiento: 'etiqueta--advertencia' }
const FILAS_TARJETA = 4

const formatoFechaHora = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' })

const consultarConsolidado = (mes: string) =>
  api.get<{ consolidado: Consolidado }>('/reportes/mensual', { params: { mes } }).then((r) => r.data.consolidado)

// El reporte es mensual: el acumulado del año suma los meses transcurridos.
async function consultarAnio(mes: string) {
  const [anio, ultimo] = mes.split('-')
  const meses = Array.from({ length: Number(ultimo) }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`)
  const consolidados = await Promise.all(meses.map(consultarConsolidado))
  const sumar = (clave: keyof Consolidado) => consolidados.reduce((total, c) => total + Number(c[clave]), 0)
  return { ingresos: sumar('ingresos'), egresos: sumar('egresos'), comision: sumar('comision'), utilidad_neta: sumar('utilidad_neta') }
}

// Resumen con datos reales: cada indicador lleva al listado filtrado que lo explica.
export function Resumen() {
  const { sesion } = useAuth()
  const permisos = sesion!.permisos
  const catalogos = useCatalogos()
  const mes = mesActual()
  const anio = mes.slice(0, 4)
  const [periodo, setPeriodo] = useState<'mes' | 'anio'>('mes')

  const propiedades = useConsulta(() => api.get<PropiedadResumen[]>('/propiedades').then((r) => r.data), [])
  const alertas = useConsulta(() => api.get<AlertaContrato[]>('/alertas/contratos').then((r) => r.data), [], {
    activa: permisos.contratos,
  })
  const reporte = useConsulta(() => (periodo === 'mes' ? consultarConsolidado(mes) : consultarAnio(mes)), [mes, periodo], {
    activa: permisos.reportes,
  })
  const cierre = useConsulta(() => api.get<FilaCierre[]>('/cierre', { params: { mes } }).then((r) => r.data), [mes], {
    activa: permisos.cierre,
  })
  const equipo = useConsulta(
    () => api.get<PaginaEquipo>('/usuarios', { params: { pagina: 1, por_pagina: 10 } }).then((r) => r.data),
    [],
    { activa: permisos.usuarios },
  )

  const libres = propiedades.datos?.filter((p) => p.estado === 'libre').length
  const total = propiedades.datos?.length
  const porVencer = alertas.datos?.filter((a) => diasHasta(a.fecha_vencimiento) >= 0) ?? []
  const vencidos = (alertas.datos?.length ?? 0) - porVencer.length

  // Inmueble destacado: el del contrato más urgente; si no hay avisos, el primero rentado.
  const alertasListas = !permisos.contratos || !alertas.cargandoInicial
  const alertaUrgente = alertas.datos?.reduce<AlertaContrato | undefined>(
    (urgente, a) => (!urgente || a.fecha_vencimiento < urgente.fecha_vencimiento ? a : urgente),
    undefined,
  )
  const destacada = alertasListas
    ? (propiedades.datos?.find((p) => p.id === alertaUrgente?.propiedad_id) ??
      propiedades.datos?.find((p) => p.activa && p.estado === 'rentada') ??
      propiedades.datos?.[0])
    : undefined
  const alertaDestacada = alertas.datos?.find((a) => a.propiedad_id === destacada?.id)
  const cierreDestacada = cierre.datos?.find((f) => f.propiedad_id === destacada?.id)

  const inventario = useConsulta(
    async () => {
      const [bienes, valor] = await Promise.all([
        api.get<{ estado: string }[]>(`/inventario/propiedad/${destacada!.id}`),
        api.get<{ valor_total: number }>(`/inventario/propiedad/${destacada!.id}/valor`),
      ])
      return { activos: bienes.data.filter((b) => b.estado !== 'dado_de_baja').length, valor: Number(valor.data.valor_total) }
    },
    [destacada?.id],
    { activa: permisos.inventario && !!destacada },
  )

  const nombreSoloMes = nombreMes(mes).split(' ')[0]
  const periodoTexto = periodo === 'mes' ? nombreMes(mes) : anio

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <div>
          <p className="encabezado-pagina__antetitulo primera-mayuscula">{fechaLarga()}</p>
          <h1>Resumen</h1>
          <p className="encabezado-pagina__sub">Hola, {sesion!.nombre}. Primero lo urgente; después, cómo va {nombreMes(mes)}.</p>
        </div>
        {permisos.reportes && (
          <div className="segmentado" role="group" aria-label="Periodo de la utilidad neta">
            <button type="button" className={periodo === 'mes' ? 'segmentado__activo' : ''} aria-pressed={periodo === 'mes'} onClick={() => setPeriodo('mes')}>
              {conMayuscula(nombreSoloMes)}
            </button>
            <button type="button" className={periodo === 'anio' ? 'segmentado__activo' : ''} aria-pressed={periodo === 'anio'} onClick={() => setPeriodo('anio')}>
              {anio}
            </button>
          </div>
        )}
      </div>

      {permisos.contratos && (
        <section className={`panel panel--atencion panel--con-emblema${vencidos > 0 ? ' panel--urgente' : ''}`} aria-labelledby="resumen-atencion">
          <span className="panel__emblema" aria-hidden="true">
            <Icono nombre="alerta" tamano={24} />
          </span>
          <div className="panel__cuerpo">
            <div className="panel__encabezado">
              <h2 id="resumen-atencion">
                Requiere tu atención{alertas.datos && alertas.datos.length > 0 ? ` · ${alertas.datos.length}` : ''}
              </h2>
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
          </div>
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
              <span className="kpi__ir">
                <Icono nombre="flecha" tamano={14} />
              </span>
            </span>
          </Link>
        )}

        <Link to="/propiedades?estado=libre" className="kpi kpi--enlace">
          <span className="kpi__etiqueta">Inmuebles disponibles</span>
          <span className="kpi__valor">{propiedades.cargandoInicial ? '—' : propiedades.error ? '!' : libres}</span>
          <span className="kpi__detalle">
            {propiedades.error ? 'No se pudo consultar' : total !== undefined ? `de ${total} ${total === 1 ? 'propiedad' : 'propiedades'}` : ' '}
            <span className="kpi__ir">
              <Icono nombre="flecha" tamano={14} />
            </span>
          </span>
        </Link>

        {permisos.reportes && (
          <Link to={`/reportes?mes=${mes}`} className="kpi kpi--enlace kpi--oscuro" aria-busy={reporte.actualizando}>
            <span className="kpi__etiqueta">Utilidad neta · {periodoTexto}</span>
            <span className="kpi__valor cifra">
              {reporte.cargandoInicial || reporte.actualizando ? '—' : reporte.error ? '!' : moneda(reporte.datos?.utilidad_neta)}
            </span>
            <span className="kpi__detalle">
              <span>
                {reporte.error
                  ? 'No se pudo consultar'
                  : reporte.datos && !reporte.actualizando
                    ? `Ingresos ${moneda(reporte.datos.ingresos)} · Egresos ${moneda(reporte.datos.egresos)}`
                    : ' '}
              </span>
              <span className="kpi__ir">
                <Icono nombre="flecha" tamano={14} />
              </span>
            </span>
          </Link>
        )}
      </div>

      {propiedades.error && <EstadoError mensaje={propiedades.error} onReintentar={propiedades.recargar} />}

      {destacada && (
        <section className="destacado" aria-labelledby="resumen-destacado">
          <div className="destacado__escena">
            <MaquetaIso flotar etiquetas vacia={destacada.estado !== 'rentada'} />
          </div>
          <div className="destacado__datos">
            <span className={`etiqueta etiqueta--punto ${CLASE_ESTADO[destacada.estado] ?? 'etiqueta--neutral'}`}>
              {etiquetaCatalogo(catalogos?.estadoPropiedad, destacada.estado)}
            </span>
            <h2 id="resumen-destacado">{destacada.nombre}</h2>
            <p className="texto-suave">
              Predio {destacada.predio} · {destacada.ubicacion}
            </p>
            <dl className="filas">
              {alertaDestacada && (
                <div>
                  <dt>Contrato</dt>
                  <dd>
                    <span className={`etiqueta ${diasHasta(alertaDestacada.fecha_vencimiento) < 0 ? 'etiqueta--inactivo' : 'etiqueta--advertencia'}`}>
                      {textoDiasRestantes(diasHasta(alertaDestacada.fecha_vencimiento))}
                    </span>
                    <span className="sr-only"> ({fecha(alertaDestacada.fecha_vencimiento)})</span>
                  </dd>
                </div>
              )}
              {permisos.inventario && (
                <div>
                  <dt>Inventario</dt>
                  <dd className="cifra">
                    {inventario.datos
                      ? `${inventario.datos.activos} ${inventario.datos.activos === 1 ? 'bien' : 'bienes'} · ${moneda(inventario.datos.valor)}`
                      : inventario.error
                        ? 'No disponible'
                        : '—'}
                  </dd>
                </div>
              )}
              {cierreDestacada && (
                <div>
                  <dt className="primera-mayuscula">{nombreSoloMes}</dt>
                  <dd>
                    <span className={`etiqueta ${ETIQUETA_CIERRE[cierreDestacada.estado].clase}`}>{ETIQUETA_CIERRE[cierreDestacada.estado].texto}</span>
                  </dd>
                </div>
              )}
            </dl>
            <div className="grupo-botones">
              {permisos.inventario && (
                <Link to={`/inventario?propiedad=${destacada.id}`} className="boton-enlace-primario">
                  Ver inventario
                </Link>
              )}
              <Link to={`/propiedades?q=${encodeURIComponent(destacada.nombre)}`} className="boton-enlace-secundario">
                Ver ficha
              </Link>
            </div>
          </div>
        </section>
      )}

      {((cierre.datos && cierre.datos.length > 0) || equipo.datos) && (
        <div className="dos-columnas">
          {cierre.datos && cierre.datos.length > 0 && (
            <section className="panel" aria-labelledby="resumen-cierre">
              <div className="panel__encabezado">
                <h2 id="resumen-cierre">Cierre de {nombreSoloMes}</h2>
                <Link to={`/cierre?mes=${mes}`}>Ver todos ({cierre.datos.length})</Link>
              </div>
              <ul className="lista-tarjeta">
                {cierre.datos.slice(0, FILAS_TARJETA).map((fila) => (
                  <li key={fila.propiedad_id}>
                    <div>
                      <strong>{fila.propiedad_nombre}</strong>
                      <span className="celda-detalle">
                        {fila.estado === 'cerrado' && fila.cerrado_en
                          ? formatoFechaHora.format(new Date(fila.cerrado_en))
                          : fila.tiene_ingresos
                            ? 'Con ingresos registrados'
                            : 'Sin ingresos: no se puede cerrar'}
                      </span>
                    </div>
                    <span className={`etiqueta ${ETIQUETA_CIERRE[fila.estado].clase}`}>{ETIQUETA_CIERRE[fila.estado].texto}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {equipo.datos && (
            <section className="panel" aria-labelledby="resumen-equipo">
              <div className="panel__encabezado">
                <h2 id="resumen-equipo">Equipo</h2>
                <Link to="/usuarios">Ver todos ({equipo.datos.total})</Link>
              </div>
              <ul className="lista-tarjeta">
                {equipo.datos.usuarios.slice(0, FILAS_TARJETA).map((usuario) => (
                  <li key={usuario.id}>
                    <span className="avatar" aria-hidden="true">
                      {iniciales(usuario.nombre)}
                    </span>
                    <div>
                      <strong>{usuario.nombre}</strong>
                      <span className="celda-detalle">{usuario.rol_nombre}</span>
                    </div>
                    <span className={`etiqueta ${usuario.activo ? 'etiqueta--activo' : 'etiqueta--inactivo'}`}>{usuario.activo ? 'Activo' : 'Inactivo'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
