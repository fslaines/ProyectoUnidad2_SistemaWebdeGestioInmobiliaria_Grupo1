// Iconos de trazo (24×24, 1.75 px) para que el menú y las acciones usen un solo estilo.
const TRAZOS = {
  resumen: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  casa: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10',
  contrato: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  inventario: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',
  movimientos: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4',
  informes: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5',
  reportes: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  cierre: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  usuarios: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .8 3 3 3 6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  salir: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  mas: 'M12 5v14M5 12h14',
  puntos: 'M12 6h.01M12 12h.01M12 18h.01',
  alerta: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  reproducir: 'M8 5v14l11-7z',
  pausa: 'M8 5v14M16 5v14',
  reiniciar: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5',
  cerrar: 'M6 6l12 12M18 6 6 18',
  estados: 'M3 12V4h8l10 10-8 8zM7.5 8h.01',
} as const

export type NombreIcono = keyof typeof TRAZOS

export function Icono({ nombre, tamano = 18, className }: { nombre: NombreIcono; tamano?: number; className?: string }) {
  const relleno = nombre === 'reproducir'
  return (
    <svg
      className={className ? `icono ${className}` : 'icono'}
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill={relleno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={nombre === 'puntos' ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
