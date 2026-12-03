import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { fecha, mes as nombreMes, moneda } from '../../lib/formato'
import { useTrampaFoco } from '../../hooks/useTrampaFoco'
import { useFondoInerte } from '../Dialogo'
import { Icono } from '../Icono'
import { DashboardPreview, type PasoDemo } from './DashboardPreview'
import { CONTRATO_FOCO, DIAS_PARA_VENCER, MESES_DEMO, PROPIEDAD_FOCO } from './datosDemo'

interface DemoOverlayProps {
  onClose: () => void
}

const MES_ACTUAL = MESES_DEMO[MESES_DEMO.length - 1]

// Recorrido de una tarea real: detectar el vencimiento, abrir la ficha y revisar el saldo.
const PASOS: { corto: string; titulo: string; descripcion: string }[] = [
  {
    corto: 'Ocupación',
    titulo: 'El resumen avisa que un contrato está por vencer',
    descripcion: `De 4 inmuebles, 3 están rentados. En la lista aparece ${PROPIEDAD_FOCO.nombre} con el aviso «vence en ${DIAS_PARA_VENCER} días».`,
  },
  {
    corto: 'Vencimientos',
    titulo: 'La ficha muestra qué propiedad es y cuándo vence',
    descripcion: `Contrato de ${CONTRATO_FOCO.tipo.toLowerCase()} de ${PROPIEDAD_FOCO.nombre} (${PROPIEDAD_FOCO.ubicacion}), vence el ${fecha(CONTRATO_FOCO.vencimiento)}.`,
  },
  {
    corto: 'Saldo',
    titulo: 'Ingresos, egresos y saldo del mes de esa propiedad',
    descripcion: `En ${nombreMes(MES_ACTUAL.mes)}: ingresos ${moneda(MES_ACTUAL.ingresos)}, egresos ${moneda(MES_ACTUAL.egresos)}, saldo ${moneda(MES_ACTUAL.ingresos - MES_ACTUAL.egresos)}.`,
  },
]

// 3 pasos × 4 s = demo de 12 segundos.
const DURACION_PASO_MS = 4000
const TICK_MS = 100

export function DemoOverlay({ onClose }: DemoOverlayProps) {
  const [paso, setPaso] = useState<PasoDemo>(0)
  const [reproduciendo, setReproduciendo] = useState(true)
  const [transcurrido, setTranscurrido] = useState(0)
  const [terminada, setTerminada] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const tituloRef = useRef<HTMLHeadingElement>(null)

  useFondoInerte()
  useTrampaFoco(panelRef, { activo: true, onEscape: onClose, focoInicialRef: tituloRef })

  useEffect(() => {
    if (!reproduciendo) return
    const intervalo = window.setInterval(() => setTranscurrido((t) => t + TICK_MS), TICK_MS)
    return () => window.clearInterval(intervalo)
  }, [reproduciendo])

  useEffect(() => {
    if (transcurrido < DURACION_PASO_MS) return
    if (paso < 2) {
      setPaso((p) => (p + 1) as PasoDemo)
      setTranscurrido(0)
    } else {
      // Al finalizar queda visible el último paso con la acción comercial.
      setReproduciendo(false)
      setTerminada(true)
      setTranscurrido(DURACION_PASO_MS)
    }
  }, [transcurrido, paso])

  function irAPaso(nuevo: PasoDemo) {
    setPaso(nuevo)
    setTranscurrido(0)
    setTerminada(false)
  }

  function reiniciar() {
    irAPaso(0)
    setReproduciendo(true)
  }

  function alternarReproduccion() {
    if (terminada) {
      reiniciar()
      return
    }
    setReproduciendo((v) => !v)
  }

  const progreso = Math.min(1, transcurrido / DURACION_PASO_MS)

  return createPortal(
    <div className="demo-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="demo-overlay__panel" role="dialog" aria-modal="true" aria-labelledby="demo-titulo" aria-describedby="demo-descripcion" ref={panelRef}>
        <div className="demo-overlay__encabezado">
          <div>
            <h2 className="demo-overlay__titulo" id="demo-titulo" ref={tituloRef} tabIndex={-1}>
              Demo de CasaControl
            </h2>
            <p className="demo-overlay__subtitulo">Datos de demostración · {PASOS.length} pasos de 4 segundos</p>
          </div>
          <button type="button" className="boton-icono" onClick={onClose} aria-label="Cerrar demo">
            <Icono nombre="cerrar" />
          </button>
        </div>

        <div className="demo-overlay__cuerpo">
          <ol className="demo-overlay__pasos" aria-label="Pasos de la demo">
            {PASOS.map((p, indice) => (
              <li key={p.corto}>
                <button
                  type="button"
                  className={`demo-overlay__paso${indice === paso ? ' demo-overlay__paso--activo' : ''}${indice < paso ? ' demo-overlay__paso--hecho' : ''}`}
                  aria-current={indice === paso ? 'step' : undefined}
                  onClick={() => irAPaso(indice as PasoDemo)}
                >
                  <span className="demo-overlay__paso-numero">{indice + 1}</span>
                  {p.corto}
                  <span className="demo-overlay__barra" aria-hidden="true">
                    <span
                      style={{
                        transform: `scaleX(${indice < paso ? 1 : indice === paso ? progreso : 0})`,
                      }}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className="demo-overlay__texto" aria-live="polite" id="demo-descripcion">
            <p className="demo-overlay__caption">{PASOS[paso].titulo}</p>
            <p className="demo-overlay__detalle">{PASOS[paso].descripcion}</p>
          </div>

          <div className="demo-overlay__ventana">
            <DashboardPreview paso={paso} />
          </div>

          {terminada && (
            <div className="demo-overlay__final" role="region" aria-label="Siguiente paso">
              <p>
                <strong>Así de rápido sabes qué vence y cuánto dejó cada inmueble.</strong> CasaControl está en piloto
                privado: las cuentas las crea el administrador de tu organización.
              </p>
              <div className="demo-overlay__final-acciones">
                <Link to="/login" className="landing-boton landing-boton--primario">
                  Iniciar sesión
                </Link>
                <Link to="/ayuda" className="landing-boton landing-boton--secundario">
                  Cómo obtener una cuenta
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="demo-overlay__controles">
          <button type="button" className="demo-overlay__control" onClick={alternarReproduccion}>
            <Icono nombre={reproduciendo ? 'pausa' : 'reproducir'} tamano={16} />
            {terminada ? 'Ver de nuevo' : reproduciendo ? 'Pausar' : 'Reanudar'}
          </button>
          <button type="button" className="demo-overlay__control" onClick={reiniciar}>
            <Icono nombre="reiniciar" tamano={16} />
            Reiniciar
          </button>
          <button type="button" className="demo-overlay__control demo-overlay__control--cerrar" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
