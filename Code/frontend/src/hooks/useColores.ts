import { useState } from 'react'

const TOKENS = {
  ingresos: '--color-serie-ingresos',
  egresos: '--color-serie-egresos',
  comision: '--color-serie-comision',
  utilidad: '--color-serie-utilidad',
  rejilla: '--color-grafico-rejilla',
  eje: '--color-grafico-eje',
} as const

export type ColoresGrafico = Record<keyof typeof TOKENS, string>

/**
 * Colores de gráficos leídos de styles/tokens.css. Recharts escribe atributos SVG (fill, stroke)
 * que no resuelven var(--…), por eso se pasan los valores ya calculados.
 */
export function useColores(): ColoresGrafico {
  const [colores] = useState(() => {
    const estilos = getComputedStyle(document.documentElement)
    return Object.fromEntries(
      Object.entries(TOKENS).map(([clave, token]) => [clave, estilos.getPropertyValue(token).trim()]),
    ) as ColoresGrafico
  })
  return colores
}
