import { fecha, mes as nombreMes, mesCorto, moneda, porcentaje, textoDiasRestantes } from '../../lib/formato'
import { Icono, type NombreIcono } from '../Icono'
import { CONTRATO_FOCO, DIAS_PARA_VENCER, KPIS_DEMO, MESES_DEMO, PROPIEDAD_FOCO, PROPIEDADES_DEMO } from './datosDemo'

export type PasoDemo = 0 | 1 | 2

interface DashboardPreviewProps {
  // null = vista del hero (resumen sin resaltes). 0/1/2 = paso activo de la demo.
  paso: PasoDemo | null
}

const MENU: { etiqueta: string; icono: NombreIcono; paso: PasoDemo }[] = [
  { etiqueta: 'Resumen', icono: 'resumen', paso: 0 },
  { etiqueta: 'Contratos', icono: 'contrato', paso: 1 },
  { etiqueta: 'Ingresos y egresos', icono: 'movimientos', paso: 2 },
]

const ESTADO = {
  rentada: { clase: 'etiqueta--activo', texto: 'Rentada' },
  libre: { clase: 'etiqueta--info', texto: 'Libre' },
} as const

const MAX_VALOR = Math.max(...MESES_DEMO.flatMap((m) => [m.ingresos, m.egresos]))
const MES_ACTUAL = MESES_DEMO[MESES_DEMO.length - 1]
const SALDO_MES = MES_ACTUAL.ingresos - MES_ACTUAL.egresos

function VistaResumen({ resaltar }: { resaltar: boolean }) {
  return (
    <>
      <h3 className="mini-dashboard__titulo">Resumen</h3>
      <div className="mini-dashboard__kpis">
        <div className="mini-dashboard__kpi">
          <span>Ocupación</span>
          <strong className="cifra">{porcentaje(KPIS_DEMO.ocupacion)}</strong>
        </div>
        <div className="mini-dashboard__kpi">
          <span>Disponibles</span>
          <strong className="cifra">{KPIS_DEMO.disponibles}</strong>
        </div>
        <div className={`mini-dashboard__kpi${resaltar ? ' mini-dashboard__kpi--alerta' : ''}`}>
          <span>Por vencer</span>
          <strong className="cifra">{KPIS_DEMO.porVencer}</strong>
        </div>
        <div className="mini-dashboard__kpi">
          <span>Ingresos del mes</span>
          <strong className="cifra">{moneda(KPIS_DEMO.ingresosMes, { sinDecimales: true })}</strong>
        </div>
      </div>

      <table className="mini-dashboard__tabla">
        <thead>
          <tr>
            <th>Propiedad</th>
            <th>Estado</th>
            <th className="cifra">Vence</th>
          </tr>
        </thead>
        <tbody>
          {PROPIEDADES_DEMO.map((propiedad) => {
            const foco = propiedad.id === PROPIEDAD_FOCO.id
            return (
              <tr key={propiedad.id} className={resaltar && foco ? 'mini-dashboard__fila--realce' : undefined}>
                <td>{propiedad.nombre}</td>
                <td>
                  <span className={`etiqueta ${ESTADO[propiedad.estado].clase}`}>{ESTADO[propiedad.estado].texto}</span>
                </td>
                <td className="cifra">
                  {propiedad.vencimiento ? fecha(propiedad.vencimiento) : '—'}
                  {foco && (
                    <span className="etiqueta etiqueta--advertencia mini-dashboard__aviso">{textoDiasRestantes(DIAS_PARA_VENCER)}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

function VistaContrato() {
  return (
    <>
      <h3 className="mini-dashboard__titulo">Contrato · {PROPIEDAD_FOCO.nombre}</h3>
      <div className="mini-dashboard__ficha mini-dashboard__ficha--realce">
        <div className="mini-dashboard__ficha-encabezado">
          <div>
            <strong>{PROPIEDAD_FOCO.nombre}</strong>
            <span>{PROPIEDAD_FOCO.ubicacion}</span>
          </div>
          <span className="etiqueta etiqueta--advertencia">
            <Icono nombre="alerta" tamano={13} /> {textoDiasRestantes(DIAS_PARA_VENCER)}
          </span>
        </div>
        <dl className="mini-dashboard__datos">
          <div>
            <dt>Vence el</dt>
            <dd className="cifra mini-dashboard__dato-clave">{fecha(CONTRATO_FOCO.vencimiento)}</dd>
          </div>
          <div>
            <dt>Tipo</dt>
            <dd>{CONTRATO_FOCO.tipo}</dd>
          </div>
          <div>
            <dt>Inquilino</dt>
            <dd>{CONTRATO_FOCO.inquilino}</dd>
          </div>
          <div>
            <dt>Inicio</dt>
            <dd className="cifra">{fecha(CONTRATO_FOCO.inicio)}</dd>
          </div>
          <div>
            <dt>Garantía</dt>
            <dd className="cifra">{moneda(CONTRATO_FOCO.garantia)}</dd>
          </div>
          <div>
            <dt>Aviso</dt>
            <dd>{CONTRATO_FOCO.diasAviso} días antes</dd>
          </div>
        </dl>
      </div>
    </>
  )
}

function VistaSaldo() {
  return (
    <>
      <h3 className="mini-dashboard__titulo">
        Ingresos y egresos · {PROPIEDAD_FOCO.nombre}
      </h3>
      <div className="mini-dashboard__totales">
        <div>
          <span>Ingresos de {nombreMes(MES_ACTUAL.mes)}</span>
          <strong className="cifra">{moneda(MES_ACTUAL.ingresos)}</strong>
        </div>
        <div>
          <span>Egresos</span>
          <strong className="cifra">{moneda(MES_ACTUAL.egresos)}</strong>
        </div>
        <div className="mini-dashboard__totales-saldo">
          <span>Saldo</span>
          <strong className="cifra">{moneda(SALDO_MES)}</strong>
        </div>
      </div>
      <div className="mini-dashboard__grafico">
        <ul className="mini-dashboard__leyenda" aria-label="Leyenda">
          <li>
            <span className="mini-dashboard__muestra mini-dashboard__muestra--ingreso" /> Ingresos
          </li>
          <li>
            <span className="mini-dashboard__muestra mini-dashboard__muestra--egreso" /> Egresos
          </li>
        </ul>
        <div className="mini-dashboard__barras">
          {MESES_DEMO.map((m) => (
            <div className="mini-dashboard__grupo-barra" key={m.mes}>
              <div className="mini-dashboard__par-barras">
                <span
                  className="mini-dashboard__barra mini-dashboard__barra--ingreso"
                  style={{ height: `${(m.ingresos / MAX_VALOR) * 100}%` }}
                  title={`Ingresos ${moneda(m.ingresos)}`}
                />
                <span
                  className="mini-dashboard__barra mini-dashboard__barra--egreso"
                  style={{ height: `${(m.egresos / MAX_VALOR) * 100}%` }}
                  title={`Egresos ${moneda(m.egresos)}`}
                />
              </div>
              <span className="mini-dashboard__mes">{mesCorto(m.mes)}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/**
 * Réplica a escala de la app (mismas etiquetas, iconos y formatos) con datos ficticios.
 * Es decorativa para lectores de pantalla: la demo describe cada paso en texto.
 */
export function DashboardPreview({ paso }: DashboardPreviewProps) {
  const vista = paso ?? 0
  return (
    <div className="mini-dashboard" aria-hidden="true">
      <div className="mini-dashboard__sidebar">
        <span className="mini-dashboard__marca">CasaControl</span>
        {MENU.map((opcion) => (
          <span key={opcion.etiqueta} className={`mini-dashboard__item${opcion.paso === vista ? ' mini-dashboard__item--activo' : ''}`}>
            <Icono nombre={opcion.icono} tamano={14} />
            {opcion.etiqueta}
          </span>
        ))}
      </div>

      <div className="mini-dashboard__contenido">
        <div className="mini-dashboard__etiqueta-demo">Datos de demostración</div>
        <div className="mini-dashboard__vista" key={vista}>
          {vista === 0 && <VistaResumen resaltar={paso === 0} />}
          {vista === 1 && <VistaContrato />}
          {vista === 2 && <VistaSaldo />}
        </div>
      </div>
    </div>
  )
}
