import { useEffect, useRef } from 'react'
import { FRAGMENTOS, TIEMPO_INICIAL, VERTICES } from './esculturaShader'

/*
 * Escultura líquida del login, en vivo (WebGL). Se carga como chunk aparte (React.lazy) después de
 * mostrar el formulario y la composición estática. Nunca intercepta eventos: escucha el puntero en
 * window de forma pasiva y su contenedor tiene pointer-events: none y aria-hidden.
 *
 * - interactivo (escritorio): el puntero hunde suavemente la superficie cercana; sobre la tarjeta la
 *   respuesta se suspende y, al detenerse o salir el puntero, la forma vuelve poco a poco.
 * - ambiental (móvil): solo movimiento lento, menos resolución y ~30 fps. El tacto no se usa.
 */

export interface EsculturaProps {
  modo: 'interactivo' | 'ambiental'
  // 1 = ritmo normal; menor = más lento (por ejemplo, mientras se valida el acceso).
  ritmo: number
  onListo: () => void
  onFallo: () => void
}

// Zonas donde el fondo no responde: la tarjeta (campos, CAPTCHA, ayuda) y el enlace de retorno.
const SELECTOR_SIN_RESPUESTA = '.pantalla-login__card, .enlace-volver'

function colorDeToken(nombre: string, porDefecto: [number, number, number]): [number, number, number] {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim()
  const hex = /^#([0-9a-f]{6})$/i.exec(valor)?.[1]
  if (!hex) return porDefecto
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
}

function compilar(gl: WebGLRenderingContext, tipo: number, fuente: string) {
  const shader = gl.createShader(tipo)
  if (!shader) return null
  gl.shaderSource(shader, fuente)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export default function EsculturaLiquida({ modo, ritmo, onListo, onFallo }: EsculturaProps) {
  const contenedorRef = useRef<HTMLDivElement>(null)
  const ritmoRef = useRef(ritmo)
  const avisosRef = useRef({ onListo, onFallo })

  useEffect(() => {
    ritmoRef.current = ritmo
  }, [ritmo])

  useEffect(() => {
    avisosRef.current = { onListo, onFallo }
  }, [onListo, onFallo])

  useEffect(() => {
    const contenedor = contenedorRef.current
    if (!contenedor) return
    const fallar = () => avisosRef.current.onFallo()

    // Canvas nuevo por montaje: un contexto liberado con loseContext no se puede reutilizar.
    const canvas = document.createElement('canvas')
    canvas.className = 'escultura__lienzo'
    contenedor.appendChild(canvas)

    let gl: WebGLRenderingContext | null = null
    try {
      gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' })
    } catch {
      gl = null
    }
    const vs = gl && compilar(gl, gl.VERTEX_SHADER, VERTICES)
    const fs = gl && compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTOS)
    const programa = gl?.createProgram() ?? null
    if (gl && vs && fs && programa) {
      gl.attachShader(programa, vs)
      gl.attachShader(programa, fs)
      gl.linkProgram(programa)
    }
    if (!gl || !vs || !fs || !programa || !gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      canvas.remove()
      fallar()
      return
    }
    const ctx = gl
    ctx.useProgram(programa)

    const buffer = ctx.createBuffer()
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buffer)
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW)
    const aPos = ctx.getAttribLocation(programa, 'aPos')
    ctx.enableVertexAttribArray(aPos)
    ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)

    const u = (nombre: string) => ctx.getUniformLocation(programa, nombre)
    const uRes = u('uRes')
    const uTiempo = u('uTiempo')
    const uEntrada = u('uEntrada')
    const uVertical = u('uVertical')
    const uPuntero = u('uPuntero')
    const uInfluencia = u('uInfluencia')

    // Paleta desde los tokens (styles/tokens.css): una sola fuente de verdad.
    ctx.uniform3fv(u('uBlanco'), colorDeToken('--escultura-blanco', [1, 0.992, 0.976]))
    ctx.uniform3fv(u('uReflejo'), colorDeToken('--escultura-reflejo', [0.957, 0.941, 0.91]))
    ctx.uniform3fv(u('uSombra'), colorDeToken('--escultura-sombra', [0.812, 0.804, 0.706]))
    ctx.uniform1f(uEntrada, 1)

    const ambiental = modo === 'ambiental'
    // Resolución limitada: el volumen es suave, no necesita la densidad de píxeles completa.
    const escala = ambiental ? 0.55 : Math.min(window.devicePixelRatio || 1, 1.25)
    const MAX_PIXELES = 2_400_000

    function ajustarTamano() {
      let ancho = Math.round(canvas.clientWidth * escala)
      let alto = Math.round(canvas.clientHeight * escala)
      const exceso = (ancho * alto) / MAX_PIXELES
      if (exceso > 1) {
        ancho = Math.round(ancho / Math.sqrt(exceso))
        alto = Math.round(alto / Math.sqrt(exceso))
      }
      if (canvas.width !== ancho || canvas.height !== alto) {
        canvas.width = ancho
        canvas.height = alto
        ctx.viewport(0, 0, ancho, alto)
        ctx.uniform2f(uRes, ancho, alto)
        ctx.uniform1f(uVertical, ancho / alto < 0.9 ? 1 : 0)
      }
    }

    // ---------- Puntero (solo escritorio) ----------
    const puntero = { x: 0, y: 0, objetivoX: 0, objetivoY: 0, influencia: 0, objetivo: 0, ultimoMovimiento: 0 }

    function alMoverPuntero(evento: PointerEvent) {
      if (evento.pointerType === 'touch') return
      const alto = window.innerHeight
      puntero.objetivoX = (evento.clientX - window.innerWidth / 2) / alto
      puntero.objetivoY = (alto / 2 - evento.clientY) / alto
      const sobreFormulario = (evento.target as Element | null)?.closest?.(SELECTOR_SIN_RESPUESTA)
      puntero.objetivo = sobreFormulario ? 0 : 1
      puntero.ultimoMovimiento = performance.now()
      // Si la forma estaba en reposo, el hundimiento nace donde está el puntero (sin barrido).
      if (puntero.influencia < 0.02) {
        puntero.x = puntero.objetivoX
        puntero.y = puntero.objetivoY
      }
    }
    const alSalirPuntero = () => {
      puntero.objetivo = 0
    }
    if (!ambiental) {
      window.addEventListener('pointermove', alMoverPuntero, { passive: true })
      document.documentElement.addEventListener('pointerleave', alSalirPuntero)
      window.addEventListener('blur', alSalirPuntero)
    }

    // ---------- Bucle ----------
    let cuadro = 0
    let anterior = 0
    let tiempo = TIEMPO_INICIAL
    let ritmoActual = ritmoRef.current
    let primerCuadro = true
    let saltar = false

    function dibujar(ahora: number) {
      cuadro = requestAnimationFrame(dibujar)
      const dt = anterior ? Math.min(0.05, (ahora - anterior) / 1000) : 0
      // Móvil: ~30 fps.
      if (ambiental && (saltar = !saltar) && !primerCuadro) return
      anterior = ahora

      ritmoActual += (ritmoRef.current - ritmoActual) * (1 - Math.exp(-dt * 3))
      tiempo += dt * 0.55 * ritmoActual

      if (!ambiental) {
        if (ahora - puntero.ultimoMovimiento > 180) puntero.objetivo = 0
        const subida = puntero.objetivo > puntero.influencia
        puntero.influencia += (puntero.objetivo - puntero.influencia) * (1 - Math.exp(-dt * (subida ? 5 : 1.6)))
        const seguimiento = 1 - Math.exp(-dt * 7)
        puntero.x += (puntero.objetivoX - puntero.x) * seguimiento
        puntero.y += (puntero.objetivoY - puntero.y) * seguimiento
      }

      ajustarTamano()
      ctx.uniform1f(uTiempo, tiempo)
      ctx.uniform2f(uPuntero, puntero.x, puntero.y)
      ctx.uniform1f(uInfluencia, puntero.influencia)
      ctx.clearColor(0, 0, 0, 0)
      ctx.clear(ctx.COLOR_BUFFER_BIT)
      ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4)

      if (primerCuadro) {
        primerCuadro = false
        avisosRef.current.onListo()
      }
    }

    function iniciar() {
      cancelAnimationFrame(cuadro)
      anterior = 0
      cuadro = requestAnimationFrame(dibujar)
    }

    // Pestaña oculta: sin render.
    function alCambiarVisibilidad() {
      if (document.hidden) cancelAnimationFrame(cuadro)
      else iniciar()
    }
    document.addEventListener('visibilitychange', alCambiarVisibilidad)

    const alPerderContexto = (evento: Event) => {
      evento.preventDefault()
      cancelAnimationFrame(cuadro)
      fallar()
    }
    canvas.addEventListener('webglcontextlost', alPerderContexto)

    if (!document.hidden) iniciar()

    return () => {
      cancelAnimationFrame(cuadro)
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
      window.removeEventListener('pointermove', alMoverPuntero)
      document.documentElement.removeEventListener('pointerleave', alSalirPuntero)
      window.removeEventListener('blur', alSalirPuntero)
      canvas.removeEventListener('webglcontextlost', alPerderContexto)
      ctx.deleteBuffer(buffer)
      ctx.deleteProgram(programa)
      ctx.deleteShader(vs)
      ctx.deleteShader(fs)
      ctx.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }, [modo])

  return <div ref={contenedorRef} className="escultura__vivo" />
}
