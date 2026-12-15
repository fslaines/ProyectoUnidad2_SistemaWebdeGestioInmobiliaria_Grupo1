// Logotipo de la aplicación: casa en un recuadro oliva + «CasaControl».
export function Marca({ className }: { className?: string }) {
  return (
    <span className={`marca${className ? ` ${className}` : ''}`}>
      <span className="marca__logo" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
          <path d="M3.5 9.5 10 4l6.5 5.5V16h-13ZM8 16v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="marca__texto">
        Casa<span className="marca__acento">Control</span>
      </span>
    </span>
  )
}
