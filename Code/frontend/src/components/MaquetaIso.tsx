/*
 * Maqueta isométrica de un departamento, dibujada con SVG (sin imágenes ni librerías 3D).
 * Es una ilustración genérica: no representa el plano real de cada inmueble.
 * Proyección: x hacia la derecha-abajo, y hacia la izquierda-abajo, z hacia arriba.
 *
 * El dibujo se calcula una sola vez por variante y se reutiliza como imagen, así un listado con
 * varias tarjetas no multiplica los nodos del DOM. Sus colores son materiales del dibujo (madera,
 * muros, telas), por eso viven aquí y no en styles/tokens.css.
 */

interface Caja {
  x: number
  y: number
  z: number
  ancho: number
  fondo: number
  alto: number
  color: string
  tapa?: string
  mueble?: boolean
}

type Punto = [number, number, number]

const ESCALA = 26
const MARGEN = 14
const MURO = '#F8F4EC'
const TAPA_MURO = '#4A4740'

const AMBIENTES = [
  { nombre: 'Dormitorio', punto: [2.4, 2, 1.6] as Punto },
  { nombre: 'Baño', punto: [6.2, 1.9, 1.4] as Punto },
  { nombre: 'Cocina', punto: [9.8, 1.6, 2.2] as Punto },
  { nombre: 'Sala', punto: [3, 6.6, 1.8] as Punto },
  { nombre: 'Comedor', punto: [9.3, 6.6, 1.6] as Punto },
]

const PISOS = [
  { x: 0, y: 0, ancho: 4.9, fondo: 3.9, color: '#E6D3B3' },
  { x: 5.1, y: 0, ancho: 2.3, fondo: 3.9, color: '#E4EAE7' },
  { x: 7.6, y: 0, ancho: 4.4, fondo: 3.9, color: '#EFE6D6' },
  { x: 0, y: 4.1, ancho: 12, fondo: 4.9, color: '#EAD8BA' },
]

function crearEscena(): Caja[] {
  const cajas: Caja[] = []
  const muro = (x: number, y: number, ancho: number, fondo: number, alto = 2.3) =>
    cajas.push({ x, y, z: 0, ancho, fondo, alto, color: MURO, tapa: TAPA_MURO })
  const mueble = (x: number, y: number, z: number, ancho: number, fondo: number, alto: number, color: string) =>
    cajas.push({ x, y, z, ancho, fondo, alto, color, mueble: true })

  // Muros perimetrales (corte tipo maqueta) y tabiques bajos con sus puertas.
  muro(-0.2, -0.2, 12.4, 0.2)
  muro(-0.2, 0, 0.2, 9)
  const BAJO = 1.25
  muro(0, 3.9, 3.4, 0.2, BAJO)
  muro(4.4, 3.9, 0.8, 0.2, BAJO)
  muro(5.2, 3.9, 0.6, 0.2, BAJO)
  muro(6.8, 3.9, 0.7, 0.2, BAJO)
  muro(4.9, 0, 0.2, 3.9, BAJO)
  muro(7.4, 0, 0.2, 3.9, BAJO)

  // Dormitorio
  mueble(0.5, 0.05, 0, 2.6, 0.25, 1.2, '#5B6A4F')
  mueble(0.5, 0.3, 0, 2.6, 3.0, 0.45, '#EFE8DC')
  mueble(0.5, 1.7, 0.45, 2.6, 1.6, 0.1, '#7C8B6A')
  mueble(0.7, 0.45, 0.45, 1.0, 0.6, 0.2, '#FFFFFF')
  mueble(1.9, 0.45, 0.45, 1.0, 0.6, 0.2, '#FFFFFF')
  mueble(3.3, 0.2, 0, 0.7, 0.6, 0.6, '#C9A97E')
  mueble(4.1, 1.0, 0, 0.75, 2.4, 1.2, '#D9CCB5')
  // Baño
  mueble(5.2, 0.15, 0, 2.1, 1.0, 0.55, '#FFFFFF')
  mueble(5.25, 2.6, 0, 0.9, 0.55, 0.85, '#FFFFFF')
  mueble(6.6, 2.7, 0, 0.6, 0.7, 0.45, '#FFFFFF')
  // Cocina
  mueble(7.8, 0.05, 0, 4.2, 0.75, 0.85, '#5B6A4F')
  mueble(7.8, 0.05, 0.85, 4.2, 0.8, 0.08, '#EDE6DA')
  mueble(11.2, 0.85, 0, 0.8, 0.8, 1.9, '#E8E2D6')
  mueble(8.6, 2.0, 0, 2.4, 0.9, 0.9, '#EDE6DA')
  mueble(8.9, 3.1, 0, 0.45, 0.45, 0.6, '#1C1C1A')
  mueble(9.9, 3.1, 0, 0.45, 0.45, 0.6, '#1C1C1A')
  // Sala
  mueble(0.7, 5.0, 0, 4.8, 3.4, 0.02, '#D8C5A3')
  mueble(1.4, 4.15, 0, 3.0, 0.5, 0.5, '#C9A97E')
  mueble(1.9, 4.2, 0.5, 2.0, 0.1, 0.68, '#1C1C1A')
  mueble(2.1, 6.0, 0, 1.6, 0.9, 0.35, '#C9A97E')
  mueble(1.0, 7.5, 0, 3.8, 1.0, 0.45, '#8C9A7A')
  mueble(1.0, 8.3, 0.45, 3.8, 0.35, 0.5, '#7C8B6A')
  mueble(0.3, 7.4, 0, 0.5, 0.5, 0.45, '#E8E0D0')
  mueble(0.25, 7.35, 0.45, 0.6, 0.6, 0.7, '#6F8A5C')
  // Comedor
  for (const [x, y] of [[8.2, 5.3], [9.6, 5.3], [8.2, 7.6], [9.6, 7.6]]) mueble(x, y, 0, 0.55, 0.55, 0.5, '#E8E0D0')
  mueble(8.0, 6.0, 0.7, 2.6, 1.4, 0.08, '#C9A97E')
  for (const [x, y] of [[8.1, 6.1], [10.4, 6.1], [8.1, 7.2], [10.4, 7.2]]) mueble(x, y, 0, 0.1, 0.1, 0.7, '#A98B62')
  mueble(11.2, 8.2, 0, 0.55, 0.55, 0.4, '#E8E0D0')
  mueble(11.1, 8.1, 0.4, 0.75, 0.75, 0.9, '#6F8A5C')
  return cajas
}

function oscurecer(hex: string, cantidad: number) {
  const n = parseInt(hex.slice(1), 16)
  const canal = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - cantidad))))
  return `rgb(${canal(n >> 16)},${canal((n >> 8) & 255)},${canal(n & 255)})`
}

const proyectar = ([x, y, z]: Punto): [number, number] => [(x - y) * 0.866 * ESCALA, (x + y) * 0.5 * ESCALA - z * ESCALA]

interface Dibujo {
  src: string
  ancho: number
  alto: number
  // Posición de cada ambiente en porcentaje del dibujo, para colocar su etiqueta encima.
  etiquetas: { nombre: string; izquierda: string; arriba: string }[]
}

function dibujar(vacia: boolean): Dibujo {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const caras: string[] = []

  function cara(puntos: Punto[], relleno: string, atributos = '') {
    const plano = puntos.map(proyectar)
    for (const [x, y] of plano) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    caras.push(`<polygon points="${plano.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="${relleno}" ${atributos}/>`)
  }

  function caja({ x, y, z, ancho: w, fondo: d, alto: h, color, tapa }: Caja, transparente = false) {
    const atributos = transparente
      ? 'fill-opacity="0.12" stroke="#5B6A4F" stroke-opacity=".5" stroke-dasharray="3 3" stroke-width="1"'
      : 'stroke="rgba(28,28,26,.07)" stroke-width=".6" stroke-linejoin="round"'
    cara([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], oscurecer(color, 0.07), atributos)
    cara([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], oscurecer(color, 0.17), atributos)
    cara([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], tapa ?? color, atributos)
  }

  caja({ x: -0.2, y: -0.2, z: -0.4, ancho: 12.4, fondo: 9.4, alto: 0.4, color: '#CFC3AC' })
  for (const { x, y, ancho, fondo, color } of PISOS) {
    cara([[x, y, 0], [x + ancho, y, 0], [x + ancho, y + fondo, 0], [x, y + fondo, 0]], color)
  }
  // De atrás hacia adelante: cada caja tapa a las que quedan detrás.
  const profundidad = (c: Caja) => c.x + c.ancho / 2 + c.y + c.fondo / 2
  for (const c of crearEscena().sort((a, b) => profundidad(a) - profundidad(b) || a.z - b.z)) caja(c, vacia && c.mueble)

  const ancho = maxX - minX + MARGEN * 2
  const alto = maxY - minY + MARGEN * 2
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho.toFixed(0)}" height="${alto.toFixed(0)}" viewBox="${(minX - MARGEN).toFixed(1)} ${(minY - MARGEN).toFixed(1)} ${ancho.toFixed(1)} ${alto.toFixed(1)}">${caras.join('')}</svg>`

  return {
    src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    ancho: Math.round(ancho),
    alto: Math.round(alto),
    etiquetas: AMBIENTES.map(({ nombre, punto }) => {
      const [x, y] = proyectar(punto)
      return {
        nombre,
        izquierda: `${(((x - minX + MARGEN) / ancho) * 100).toFixed(2)}%`,
        arriba: `${(((y - minY + MARGEN) / alto) * 100).toFixed(2)}%`,
      }
    }),
  }
}

const dibujos: Partial<Record<'amoblada' | 'vacia', Dibujo>> = {}
const obtenerDibujo = (vacia: boolean) => (dibujos[vacia ? 'vacia' : 'amoblada'] ??= dibujar(vacia))

interface MaquetaIsoProps {
  // Muebles solo en contorno: inmueble libre o sin bienes registrados.
  vacia?: boolean
  flotar?: boolean
  etiquetas?: boolean
  // Convierte cada etiqueta en un botón «+ Ambiente».
  onAmbiente?: (ambiente: string) => void
}

export function MaquetaIso({ vacia = false, flotar, etiquetas, onAmbiente }: MaquetaIsoProps) {
  const dibujo = obtenerDibujo(vacia)
  return (
    <div className={`maqueta${flotar ? ' maqueta--flotante' : ''}`}>
      <img className="maqueta__dibujo" src={dibujo.src} width={dibujo.ancho} height={dibujo.alto} alt="" draggable={false} />
      {(etiquetas || onAmbiente) &&
        dibujo.etiquetas.map(({ nombre, izquierda, arriba }) =>
          onAmbiente ? (
            <button
              key={nombre}
              type="button"
              className="maqueta__etiqueta maqueta__etiqueta--accion"
              style={{ left: izquierda, top: arriba }}
              onClick={() => onAmbiente(nombre)}
            >
              <span aria-hidden="true">+</span> {nombre}
              <span className="sr-only">: registrar un bien</span>
            </button>
          ) : (
            <span key={nombre} className="maqueta__etiqueta" style={{ left: izquierda, top: arriba }} aria-hidden="true">
              {nombre}
            </span>
          ),
        )}
    </div>
  )
}
