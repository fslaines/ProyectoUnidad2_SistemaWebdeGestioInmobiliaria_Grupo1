import { moneda } from '../lib/formato'
import { sinNegativos } from '../lib/numeros'

// Fila editable del «Informe detallado» (los importes se escriben como texto y se validan al guardar).
export interface ReservaBorrador {
  clave: string
  codigo: string
  fecha_inicio: string
  fecha_fin: string
  noches: string
  ingreso_bruto: string
  tarifa_servicio: string
  tarifa_limpieza: string
}

export type ErroresReserva = Partial<Record<keyof Omit<ReservaBorrador, 'clave'>, string>>

export function reservaVacia(mes: string): ReservaBorrador {
  return {
    clave: crypto.randomUUID(),
    codigo: '',
    fecha_inicio: mes ? `${mes}-01` : '',
    fecha_fin: mes ? `${mes}-01` : '',
    noches: '0',
    ingreso_bruto: '',
    tarifa_servicio: '0',
    tarifa_limpieza: '0',
  }
}

const centavos = (texto: string) => Math.round(Number(texto || 0) * 100)
const importeValido = (texto: string) => texto.trim() !== '' && Number.isFinite(Number(texto)) && Number(texto) >= 0 && Math.abs(Number(texto) * 100 - centavos(texto)) < 1e-6

/** Cobro recibido y reserva neto en centavos: bruto − tarifa por servicio; neto = cobro − limpieza. */
export function calcularReserva(r: ReservaBorrador) {
  const cobro = centavos(r.ingreso_bruto) - centavos(r.tarifa_servicio)
  return { cobro, neto: cobro - centavos(r.tarifa_limpieza) }
}

function nochesEntre(inicio: string, fin: string) {
  if (!inicio || !fin) return null
  const dias = Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000)
  return Number.isFinite(dias) && dias >= 0 ? dias : null
}

export function validarReserva(r: ReservaBorrador, mes: string): ErroresReserva {
  const errores: ErroresReserva = {}
  if (!r.codigo.trim()) errores.codigo = 'Escribe el código'
  if (!r.fecha_inicio) errores.fecha_inicio = 'Fecha obligatoria'
  else if (mes && !r.fecha_inicio.startsWith(mes)) errores.fecha_inicio = 'Debe empezar en el mes del informe'
  if (!r.fecha_fin) errores.fecha_fin = 'Fecha obligatoria'
  else if (r.fecha_inicio && r.fecha_fin < r.fecha_inicio) errores.fecha_fin = 'No puede ser anterior a la entrada'
  if (!/^\d+$/.test(r.noches.trim())) errores.noches = 'Número entero'
  if (!importeValido(r.ingreso_bruto)) errores.ingreso_bruto = 'Importe ≥ 0 con hasta 2 decimales'
  if (!importeValido(r.tarifa_servicio)) errores.tarifa_servicio = 'Importe ≥ 0 con hasta 2 decimales'
  if (!importeValido(r.tarifa_limpieza)) errores.tarifa_limpieza = 'Importe ≥ 0 con hasta 2 decimales'
  if (!Object.keys(errores).length && calcularReserva(r).cobro < 0) errores.tarifa_servicio = 'Supera el ingreso bruto'
  return errores
}

interface Props {
  reservas: ReservaBorrador[]
  errores: Record<string, ErroresReserva>
  onCambiar: (reservas: ReservaBorrador[]) => void
  onValidarFila: (clave: string) => void
}

const COLUMNAS: { campo: keyof Omit<ReservaBorrador, 'clave'>; titulo: string; tipo: string; cifra?: boolean }[] = [
  { campo: 'codigo', titulo: 'Código', tipo: 'text' },
  { campo: 'fecha_inicio', titulo: 'Entrada', tipo: 'date' },
  { campo: 'fecha_fin', titulo: 'Salida', tipo: 'date' },
  { campo: 'noches', titulo: 'Noches', tipo: 'number', cifra: true },
  { campo: 'ingreso_bruto', titulo: 'Ingresos brutos', tipo: 'number', cifra: true },
  { campo: 'tarifa_servicio', titulo: 'Tarifa por servicio', tipo: 'number', cifra: true },
  { campo: 'tarifa_limpieza', titulo: 'Limpieza', tipo: 'number', cifra: true },
]

export function EditorReservas({ reservas, errores, onCambiar, onValidarFila }: Props) {
  function cambiar(clave: string, campo: keyof ReservaBorrador, valor: string) {
    onCambiar(
      reservas.map((r) => {
        if (r.clave !== clave) return r
        const siguiente = { ...r, [campo]: valor }
        // Las noches se proponen a partir de las fechas (se pueden corregir a mano, p. ej. 0 en una cancelación).
        if (campo === 'fecha_inicio' || campo === 'fecha_fin') {
          const noches = nochesEntre(siguiente.fecha_inicio, siguiente.fecha_fin)
          if (noches !== null) siguiente.noches = String(noches)
        }
        return siguiente
      }),
    )
  }

  const totalNeto = reservas.reduce((suma, r) => suma + calcularReserva(r).neto, 0)

  return (
    <div className="tabla-desplazable" tabIndex={-1}>
      <table className="tabla tabla--compacta reservas-editor">
        <caption className="sr-only">Reservas del mes</caption>
        <thead>
          <tr>
            {COLUMNAS.map((c) => (
              <th key={c.campo} scope="col" className={c.cifra ? 'cifra' : undefined}>
                {c.titulo}
              </th>
            ))}
            <th scope="col" className="cifra">
              Reserva neto
            </th>
            <th scope="col">
              <span className="sr-only">Quitar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {reservas.map((r, indice) => {
            const err = errores[r.clave] ?? {}
            return (
              <tr key={r.clave}>
                {COLUMNAS.map((c) => {
                  const id = `reserva-${indice}-${c.campo}`
                  return (
                    <td key={c.campo}>
                      <input
                        id={id}
                        type={c.tipo}
                        step={c.campo === 'noches' ? '1' : c.tipo === 'number' ? '0.01' : undefined}
                        {...(c.tipo === 'number' ? sinNegativos : {})}
                        inputMode={c.tipo === 'number' ? (c.campo === 'noches' ? 'numeric' : 'decimal') : undefined}
                        aria-label={`${c.titulo}, reserva ${indice + 1}`}
                        aria-invalid={err[c.campo] ? true : undefined}
                        aria-describedby={err[c.campo] ? `${id}-error` : undefined}
                        value={r[c.campo]}
                        onChange={(e) => cambiar(r.clave, c.campo, e.target.value)}
                        onBlur={() => onValidarFila(r.clave)}
                      />
                      {err[c.campo] && (
                        <span className="campo-error" id={`${id}-error`}>
                          {err[c.campo]}
                        </span>
                      )}
                    </td>
                  )
                })}
                <td className="cifra">{moneda(calcularReserva(r).neto / 100)}</td>
                <td>
                  <button
                    type="button"
                    className="boton-secundario boton-pequeno"
                    onClick={() => onCambiar(reservas.filter((x) => x.clave !== r.clave))}
                  >
                    Quitar<span className="sr-only"> reserva {indice + 1}</span>
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={COLUMNAS.length}>
              Base de la comisión (suma de «Reserva neto»)
            </th>
            <td className="cifra">{moneda(totalNeto / 100)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
