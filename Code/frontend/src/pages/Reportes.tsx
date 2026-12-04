import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/cliente'
import { AreaTabla, EsqueletoTabla, EstadoError, EstadoVacio, IndicadorActualizando } from '../components/Estados'
import { etiquetaCatalogo, useCatalogos } from '../hooks/useCatalogos'
import { useColores } from '../hooks/useColores'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useConsulta } from '../hooks/useConsulta'
import { useOpcionesPropiedades } from '../hooks/useOpcionesPropiedades'
import { mensajeError, mes as nombreMes, mesActual, moneda } from '../lib/formato'

interface FilaReporte {
  propiedad_id: string
  propiedad_nombre: string
  tipo_renta: string | null
  ingresos: string
  egresos: string
  comision: string
  utilidad_neta: string
}

interface Consolidado {
  ingresos: number
  egresos: number
  comision: number
  utilidad_neta: number
}

// Mismas series y colores en toda la app (tokens --color-serie-*); la leyenda las nombra.
const SERIES = [
  { clave: 'ingresos', nombre: 'Ingresos' },
  { clave: 'egresos', nombre: 'Egresos' },
  { clave: 'comision', nombre: 'Comisión' },
  { clave: 'utilidad', nombre: 'Utilidad neta' },
] as const

export function Reportes() {
  const colores = useColores()
  const reducirMovimiento = usePrefersReducedMotion()
  const catalogos = useCatalogos()
  const opciones = useOpcionesPropiedades()
  const [params, setParams] = useSearchParams()
  const mes = params.get('mes') || mesActual()
  const propiedadId = params.get('propiedad') ?? ''
  const tipoRenta = params.get('tipo_renta') ?? ''
  const [errorExportar, setErrorExportar] = useState<string | null>(null)
  const [exportando, setExportando] = useState<'pdf' | 'csv' | null>(null)

  function actualizarParam(clave: string, valor: string) {
    setParams(
      (actual) => {
        const siguiente = new URLSearchParams(actual)
        if (valor) siguiente.set(clave, valor)
        else siguiente.delete(clave)
        return siguiente
      },
      { replace: true },
    )
  }

  function parametrosFiltro() {
    const filtros: Record<string, string> = { mes }
    if (propiedadId) filtros.propiedad_id = propiedadId
    if (tipoRenta) filtros.tipo_renta = tipoRenta
    return filtros
  }

  const consulta = useConsulta(
    () =>
      api
        .get<{ propiedades: FilaReporte[]; consolidado: Consolidado }>('/reportes/mensual', { params: parametrosFiltro() })
        .then((r) => r.data),
    [mes, propiedadId, tipoRenta],
  )
  const filas = consulta.datos?.propiedades ?? []
  const consolidado = consulta.datos?.consolidado

  async function exportar(formato: 'pdf' | 'csv') {
    setErrorExportar(null)
    setExportando(formato)
    try {
      const respuesta = await api.get('/reportes/mensual', {
        params: { ...parametrosFiltro(), formato },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(respuesta.data as Blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `reporte-${mes}.${formato}`
      enlace.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setErrorExportar(mensajeError(error, `No se pudo exportar el ${formato.toUpperCase()}.`))
    } finally {
      setExportando(null)
    }
  }

  const datosGrafico = filas.map((fila) => ({
    nombre: fila.propiedad_nombre,
    ingresos: Number(fila.ingresos),
    egresos: Number(fila.egresos),
    comision: Number(fila.comision),
    utilidad: Number(fila.utilidad_neta),
  }))

  const periodo = nombreMes(mes)
  const alcance = propiedadId
    ? (opciones.datos?.find((p) => p.id === propiedadId)?.nombre ?? 'propiedad seleccionada')
    : tipoRenta
      ? `propiedades en renta ${etiquetaCatalogo(catalogos?.tipoRenta, tipoRenta).toLowerCase()}`
      : 'todo el portafolio'

  return (
    <div className="pagina">
      <div className="encabezado-pagina">
        <h1>Reportes</h1>
        <div className="grupo-botones">
          <button type="button" className="boton-secundario" onClick={() => exportar('pdf')} disabled={!!exportando} aria-busy={exportando === 'pdf'}>
            {exportando === 'pdf' ? 'Exportando…' : 'Exportar PDF'}
          </button>
          <button type="button" className="boton-secundario" onClick={() => exportar('csv')} disabled={!!exportando} aria-busy={exportando === 'csv'}>
            {exportando === 'csv' ? 'Exportando…' : 'Exportar CSV'}
          </button>
        </div>
      </div>

      {errorExportar && (
        <p className="alerta alerta--error" role="alert">
          {errorExportar}
        </p>
      )}

      <div className="filtros">
        <div className="filtro">
          <label htmlFor="rep-mes">Mes</label>
          <input id="rep-mes" type="month" value={mes} onChange={(e) => e.target.value && actualizarParam('mes', e.target.value)} />
        </div>
        <div className="filtro">
          <label htmlFor="rep-propiedad">Propiedad</label>
          <select id="rep-propiedad" value={propiedadId} onChange={(e) => actualizarParam('propiedad', e.target.value)}>
            <option value="">Todas</option>
            {opciones.datos?.map((propiedad) => (
              <option key={propiedad.id} value={propiedad.id}>
                {propiedad.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="rep-tipo">Tipo de renta</label>
          <select id="rep-tipo" value={tipoRenta} onChange={(e) => actualizarParam('tipo_renta', e.target.value)}>
            <option value="">Todos</option>
            {catalogos?.tipoRenta.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <IndicadorActualizando activo={consulta.actualizando} />
      </div>

      <section aria-labelledby="rep-totales">
        <h2 className="titulo-seccion" id="rep-totales">
          Totales de {periodo} · {alcance}
        </h2>
        <div className="kpis">
          {(
            [
              ['Ingresos', consolidado?.ingresos],
              ['Egresos', consolidado?.egresos],
              ['Comisión', consolidado?.comision],
              ['Utilidad neta', consolidado?.utilidad_neta],
            ] as const
          ).map(([etiqueta, valor]) => (
            <div className="kpi" key={etiqueta}>
              <span className="kpi__etiqueta">{etiqueta}</span>
              <span className={`kpi__valor cifra${(valor ?? 0) < 0 ? ' texto-peligro' : ''}`}>{valor === undefined ? '—' : moneda(valor)}</span>
            </div>
          ))}
        </div>
      </section>

      {consulta.cargandoInicial ? (
        <EsqueletoTabla columnas={6} />
      ) : consulta.error && !consulta.datos ? (
        <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />
      ) : filas.length === 0 ? (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <EstadoVacio titulo={`Sin datos para ${periodo}`}>
            No hay movimientos ni informes registrados para {alcance} en este mes. Prueba con otro mes u otros filtros.
          </EstadoVacio>
        </>
      ) : (
        <>
          {consulta.error && <EstadoError mensaje={consulta.error} onReintentar={consulta.recargar} />}
          <figure className="panel grafico" aria-labelledby="rep-grafico-titulo">
            <figcaption id="rep-grafico-titulo" className="titulo-seccion">
              Ingresos, egresos, comisión y utilidad por propiedad · {periodo}
            </figcaption>
            <div className="grafico__lienzo">
              <ResponsiveContainer>
                <BarChart data={datosGrafico} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={colores.rejilla} vertical={false} />
                  <XAxis dataKey="nombre" tick={{ fontSize: 11, fill: colores.eje }} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11, fill: colores.eje }} tickFormatter={(v: number) => moneda(v, { sinDecimales: true })} width={80} />
                  <Tooltip formatter={(valor) => moneda(Number(valor))} />
                  {/* Sin ordenar: la leyenda sigue el orden de las barras (ingresos, egresos, comisión, utilidad). */}
                  <Legend wrapperStyle={{ fontSize: 13 }} itemSorter={null} />
                  {SERIES.map((serie) => (
                    <Bar key={serie.clave} dataKey={serie.clave} fill={colores[serie.clave]} name={serie.nombre} radius={[4, 4, 0, 0]} isAnimationActive={!reducirMovimiento} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>

          <AreaTabla etiqueta={`Reporte de ${periodo}`} actualizando={consulta.actualizando}>
            <table className="tabla tabla--responsiva">
              <caption className="sr-only">Reporte de {periodo}</caption>
              <thead>
                <tr>
                  <th scope="col">Propiedad</th>
                  <th scope="col" className="col-secundaria">
                    Tipo de renta
                  </th>
                  <th scope="col" className="cifra">
                    Ingresos
                  </th>
                  <th scope="col" className="cifra">
                    Egresos
                  </th>
                  <th scope="col" className="cifra col-secundaria">
                    Comisión
                  </th>
                  <th scope="col" className="cifra">
                    Utilidad neta
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr key={fila.propiedad_id}>
                    <th scope="row">{fila.propiedad_nombre}</th>
                    <td className="col-secundaria">{etiquetaCatalogo(catalogos?.tipoRenta, fila.tipo_renta)}</td>
                    <td className="cifra">{moneda(fila.ingresos)}</td>
                    <td className="cifra">{moneda(fila.egresos)}</td>
                    <td className="cifra col-secundaria">{moneda(fila.comision)}</td>
                    <td className={`cifra${Number(fila.utilidad_neta) < 0 ? ' texto-peligro' : ''}`}>{moneda(fila.utilidad_neta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AreaTabla>
        </>
      )}
    </div>
  )
}
