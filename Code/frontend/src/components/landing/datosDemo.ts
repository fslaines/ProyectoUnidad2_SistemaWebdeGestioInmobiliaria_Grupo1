// Datos ficticios de la landing y la demo («Datos de demostración»). Las fechas se calculan
// respecto a hoy para que «vence en 5 días» siempre sea coherente con la fecha mostrada.

function sumarDias(dias: number) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function mesRelativo(desplazamiento: number) {
  const fecha = new Date()
  fecha.setDate(1)
  fecha.setMonth(fecha.getMonth() + desplazamiento)
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`
}

export const DIAS_PARA_VENCER = 5

export const PROPIEDADES_DEMO = [
  { id: 'centro', nombre: 'Depto. Centro', ubicacion: 'Av. Solano, Cuenca', estado: 'rentada' as const, modalidad: 'Tradicional', vencimiento: sumarDias(DIAS_PARA_VENCER) },
  { id: 'norte', nombre: 'Casa Norte', ubicacion: 'Calle Larga, Cuenca', estado: 'rentada' as const, modalidad: 'Tradicional', vencimiento: sumarDias(64) },
  { id: 'sur', nombre: 'Local Sur', ubicacion: 'Av. Loja, Cuenca', estado: 'libre' as const, modalidad: '—', vencimiento: null },
  { id: 'rio', nombre: 'Depto. Río', ubicacion: 'Av. 12 de Abril, Cuenca', estado: 'rentada' as const, modalidad: 'Turística', vencimiento: sumarDias(104) },
]

export const PROPIEDAD_FOCO = PROPIEDADES_DEMO[0]

export const CONTRATO_FOCO = {
  tipo: 'Arrendamiento',
  inquilino: 'Inquilino de ejemplo',
  inicio: sumarDias(DIAS_PARA_VENCER - 365),
  vencimiento: PROPIEDAD_FOCO.vencimiento!,
  garantia: 900,
  diasAviso: 30,
}

// Movimientos mensuales de Depto. Centro (últimos 4 meses, el último es el mes en curso).
export const MESES_DEMO = [
  { mes: mesRelativo(-3), ingresos: 850, egresos: 140 },
  { mes: mesRelativo(-2), ingresos: 850, egresos: 310 },
  { mes: mesRelativo(-1), ingresos: 850, egresos: 95 },
  { mes: mesRelativo(0), ingresos: 850, egresos: 180 },
]

export const KPIS_DEMO = {
  ocupacion: 75,
  disponibles: 1,
  porVencer: 1,
  ingresosMes: 2_950,
}
