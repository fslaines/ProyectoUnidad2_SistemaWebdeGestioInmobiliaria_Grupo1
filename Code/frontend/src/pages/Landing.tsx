import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DashboardPreview } from '../components/landing/DashboardPreview'
import { CONTRATO_FOCO, DIAS_PARA_VENCER, MESES_DEMO, PROPIEDAD_FOCO } from '../components/landing/datosDemo'
import { DemoOverlay } from '../components/landing/DemoOverlay'
import { Icono } from '../components/Icono'
import { Marca } from '../components/Marca'
import { useEnVista } from '../hooks/useEnVista'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { fecha, mes as nombreMes, moneda, textoDiasRestantes } from '../lib/formato'
import './Landing.css'

const MES_ACTUAL = MESES_DEMO[MESES_DEMO.length - 1]
const SALDO = MES_ACTUAL.ingresos - MES_ACTUAL.egresos
const MAX_BARRA = Math.max(MES_ACTUAL.ingresos, MES_ACTUAL.egresos, SALDO)

export function Landing() {
  const reducirMovimiento = usePrefersReducedMotion()
  const [demoAbierta, setDemoAbierta] = useState(false)
  const { ref: featuresRef, visible: featuresVisible } = useEnVista<HTMLElement>(0.1)
  const haloRef = useRef<HTMLDivElement>(null)

  // Desplazamiento leve del halo al hacer scroll, solo en escritorio y sin reducción de movimiento.
  useEffect(() => {
    if (reducirMovimiento) return
    let cuadro = 0
    function alDesplazar() {
      if (window.innerWidth < 900) return
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        const desplazamiento = Math.min(24, window.scrollY * 0.08)
        haloRef.current?.style.setProperty('--halo-desplazamiento', `${desplazamiento}px`)
      })
    }
    window.addEventListener('scroll', alDesplazar, { passive: true })
    return () => {
      window.removeEventListener('scroll', alDesplazar)
      cancelAnimationFrame(cuadro)
    }
  }, [reducirMovimiento])

  return (
    <div className={`landing${reducirMovimiento ? ' landing--sin-movimiento' : ''}`}>
      <a href="#contenido" className="saltar-contenido">
        Saltar al contenido
      </a>
      <header className="landing-nav">
        <div className="landing-nav__inner">
          <Marca className="landing-nav__marca" />
          <nav className="landing-nav__enlaces" aria-label="Secciones de la página">
            <a href="#funciones">Funciones</a>
            <a href="#demo">Demo</a>
          </nav>
          {/* Entrada para usuarios actuales, separada del recorrido de visitantes. */}
          <div className="landing-nav__acceso">
            <span className="landing-nav__pregunta">¿Ya tienes cuenta?</span>
            <Link to="/login" className="landing-boton landing-boton--primario landing-boton--compacto">
              Iniciar sesión
            </Link>
          </div>
        </div>
      </header>

      <main id="contenido">
        <section className="landing-hero" id="demo" aria-labelledby="hero-titulo">
          <div className="landing-hero__halo" ref={haloRef} aria-hidden="true" />

          <div className="landing-hero__texto">
            <h1 className="landing-hero__titular" id="hero-titulo">
              Tus propiedades, bajo control
            </h1>
            <p className="landing-hero__descripcion">
              Ocupación, vencimientos y saldo de cada inmueble en una sola vista, para propietarios y administradores.
            </p>
            <div className="landing-hero__acciones">
              <button type="button" className="landing-boton landing-boton--primario" onClick={() => setDemoAbierta(true)}>
                <Icono nombre="reproducir" tamano={16} />
                Ver demo de 12 segundos
              </button>
              <a href="#acceso" className="landing-enlace">
                ¿Cómo obtengo una cuenta?
              </a>
            </div>
          </div>

          <div className="landing-hero__ventana">
            {/* El botón de reproducir vive en la barra de la ventana: visible y sin tapar valores. */}
            <div className="landing-hero__ventana-barra">
              <span className="landing-hero__puntos" aria-hidden="true">
                <span className="landing-hero__punto" />
                <span className="landing-hero__punto" />
                <span className="landing-hero__punto" />
              </span>
              <span className="landing-hero__ventana-titulo" aria-hidden="true">
                CasaControl · Resumen
              </span>
              <button type="button" className="landing-hero__reproducir" onClick={() => setDemoAbierta(true)}>
                <span className="landing-hero__reproducir-icono" aria-hidden="true">
                  <Icono nombre="reproducir" tamano={14} />
                </span>
                Ver demo<span className="sr-only"> de 12 segundos</span>
              </button>
            </div>
            <DashboardPreview paso={null} />
          </div>
        </section>

        <section className="landing-features" id="funciones" ref={featuresRef} aria-labelledby="funciones-titulo">
          <div className="landing-features__encabezado">
            <h2 id="funciones-titulo">Lo que ves cada día en CasaControl</h2>
            <p>Tres pantallas, tres preguntas respondidas. Ejemplos con datos de demostración.</p>
          </div>
          <div className={`landing-features__grid${featuresVisible ? ' landing-features__grid--visible' : ''}`}>
            <article className="landing-card">
              <h3>¿Qué está rentado?</h3>
              <p>Cada inmueble con su ubicación, modalidad de renta y estado al día. Busca por nombre o ubicación.</p>
              <div className="landing-card__muestra" role="group" aria-label="Ejemplo: ficha de propiedad">
                <div className="landing-card__fila landing-card__fila--entre">
                  <strong>{PROPIEDAD_FOCO.nombre}</strong>
                  <span className="etiqueta etiqueta--activo">Rentada</span>
                </div>
                <span className="texto-suave">{PROPIEDAD_FOCO.ubicacion}</span>
                <div className="landing-card__fila">
                  <span className="etiqueta etiqueta--neutral">Modalidad: {PROPIEDAD_FOCO.modalidad}</span>
                </div>
              </div>
            </article>

            <article className="landing-card">
              <h3>¿Qué contrato vence?</h3>
              <p>Define con cuántos días de anticipación quieres el aviso y abre el contrato desde la alerta.</p>
              <div className="landing-card__muestra" role="group" aria-label="Ejemplo: aviso de vencimiento">
                <div className="landing-card__fila landing-card__fila--entre">
                  <strong>{PROPIEDAD_FOCO.nombre}</strong>
                  <span className="cifra">{fecha(CONTRATO_FOCO.vencimiento)}</span>
                </div>
                <span className="texto-suave">Contrato de {CONTRATO_FOCO.tipo.toLowerCase()}</span>
                <div className="landing-card__fila">
                  <span className="etiqueta etiqueta--advertencia">
                    <Icono nombre="alerta" tamano={13} /> {textoDiasRestantes(DIAS_PARA_VENCER)}
                  </span>
                </div>
              </div>
            </article>

            <article className="landing-card">
              <h3>¿Cuánto dejó este mes?</h3>
              <p>Ingresos, egresos y saldo de cada propiedad, con reportes del portafolio en PDF o CSV.</p>
              <div className="landing-card__muestra" role="group" aria-label={`Ejemplo: resumen de ${nombreMes(MES_ACTUAL.mes)}`}>
                <dl className="landing-card__resumen">
                  {(
                    [
                      ['Ingresos', MES_ACTUAL.ingresos, 'ingreso'],
                      ['Egresos', MES_ACTUAL.egresos, 'egreso'],
                      ['Saldo', SALDO, 'saldo'],
                    ] as const
                  ).map(([etiqueta, valor, clase]) => (
                    <div key={etiqueta} className="landing-card__resumen-fila">
                      <dt>{etiqueta}</dt>
                      <dd>
                        <span className={`landing-card__barra landing-card__barra--${clase}`} style={{ width: `${(valor / MAX_BARRA) * 100}%` }} />
                        <span className="cifra">{moneda(valor)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <span className="texto-suave">
                  {PROPIEDAD_FOCO.nombre} · {nombreMes(MES_ACTUAL.mes)}
                </span>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-cta" id="acceso" aria-labelledby="acceso-titulo">
          <div className="landing-cta__tarjeta">
            <h2 id="acceso-titulo">¿Cómo se obtiene una cuenta?</h2>
            <p>
              CasaControl está en <strong>piloto privado</strong> y no tiene registro abierto. El administrador de tu
              organización crea tu usuario y le asigna un rol: propietario, administrador o asistente. Si ya tienes
              cuenta, entra con tu correo.
            </p>
            <div className="landing-cta__acciones">
              <Link to="/login" className="landing-boton landing-boton--primario">
                Iniciar sesión
              </Link>
              <Link to="/ayuda" className="landing-boton landing-boton--secundario">
                Ayuda para ingresar
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <span>© {new Date().getFullYear()} CasaControl · Los ejemplos de esta página usan datos de demostración.</span>
      </footer>

      {demoAbierta && <DemoOverlay onClose={() => setDemoAbierta(false)} />}
    </div>
  )
}
