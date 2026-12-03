import { useEffect, useRef } from 'react'

/*
 * Onda de escultura líquida blanca (inspirada en SculptureHero) que se muestra detrás de la tarjeta
 * de login solo mientras la autenticación está realmente en curso. Se carga de forma diferida
 * (React.lazy), no intercepta clics y libera el contexto WebGL al desmontarse.
 *
 * Paleta: blanco #FFFFFF, reflejos #F8FAFC y sombras frías #DCE7F5.
 */

const VERTICES = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAGMENTOS = `
precision mediump float;
uniform vec2 uRes;
uniform float uTiempo;
uniform float uEntrada;
uniform float uProfundidad;

const vec3 BLANCO = vec3(1.0);
const vec3 REFLEJO = vec3(0.973, 0.980, 0.988);   // #F8FAFC
const vec3 SOMBRA = vec3(0.863, 0.906, 0.961);    // #DCE7F5

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Distancia firmada (positiva dentro) de una cinta ondulada que cruza la pantalla.
float cinta(vec2 p, float t, float fase, float grosor) {
  float centro = 0.20 * sin(p.x * 1.45 + t * 0.32 + fase)
               + 0.07 * sin(p.x * 3.20 - t * 0.47 + fase * 1.7);
  float d = p.y - centro;
  float pliegue = 0.045 * uProfundidad * sin(p.x * 6.5 + d * 8.0 - t * 0.7 + fase);
  float ancho = grosor + 0.06 * sin(p.x * 2.1 + t * 0.38 + fase);
  return ancho - abs(d + pliegue);
}

float altura(vec2 p, float t, float fase, float grosor) {
  float f = cinta(p, t, fase, grosor);
  // Perfil redondeado: da volumen a la cinta en lugar de un relleno plano.
  return sqrt(max(f, 0.0) / grosor) * uProfundidad;
}

vec4 capa(vec2 p, float t, float fase, float grosor) {
  float f = cinta(p, t, fase, grosor);
  float e = 0.004;
  float h = altura(p, t, fase, grosor);
  float hx = altura(p + vec2(e, 0.0), t, fase, grosor) - altura(p - vec2(e, 0.0), t, fase, grosor);
  float hy = altura(p + vec2(0.0, e), t, fase, grosor) - altura(p - vec2(0.0, e), t, fase, grosor);
  vec3 n = normalize(vec3(-hx / (2.0 * e) * 0.18, -hy / (2.0 * e) * 0.18, 1.0));

  vec3 luz = normalize(vec3(-0.45, 0.65, 0.75));
  float difusa = clamp(dot(n, luz), 0.0, 1.0);
  float especular = pow(max(dot(reflect(-luz, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);

  vec3 color = mix(SOMBRA, BLANCO, smoothstep(0.25, 0.95, difusa));
  color = mix(color, REFLEJO, 0.35 * (1.0 - h));
  color += especular * 0.35;

  float alfa = smoothstep(0.0, 0.012, f);
  return vec4(min(color, vec3(1.0)), alfa);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  p = rot(-0.32) * p;
  float t = uTiempo;

  vec4 fondo = capa(p + vec2(0.0, 0.16), t, 2.1, 0.16);
  vec4 frente = capa(p, t, 0.0, 0.24);

  // Composición de pintor: la cinta del frente tapa a la de atrás.
  vec3 color = mix(fondo.rgb, frente.rgb, frente.a);
  float alfa = max(frente.a, fondo.a * 0.9) * uEntrada;
  gl_FragColor = vec4(color * alfa, alfa);
}
`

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

export default function OndaLiquida({ onFallo }: { onFallo: () => void }) {
  const contenedorRef = useRef<HTMLDivElement>(null)
  const onFalloRef = useRef(onFallo)
  onFalloRef.current = onFallo

  useEffect(() => {
    const contenedor = contenedorRef.current
    if (!contenedor) return
    // Un canvas nuevo por montaje: un contexto liberado con loseContext no se puede reutilizar.
    const canvas = document.createElement('canvas')
    canvas.className = 'onda-liquida__lienzo'
    contenedor.appendChild(canvas)

    let gl: WebGLRenderingContext | null = null
    try {
      gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' })
    } catch {
      gl = null
    }
    if (!gl) {
      onFalloRef.current()
      return
    }

    const vs = compilar(gl, gl.VERTEX_SHADER, VERTICES)
    const fs = compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTOS)
    const programa = gl.createProgram()
    if (!vs || !fs || !programa) {
      onFalloRef.current()
      return
    }
    gl.attachShader(programa, vs)
    gl.attachShader(programa, fs)
    gl.linkProgram(programa)
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      onFalloRef.current()
      return
    }
    gl.useProgram(programa)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(programa, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(programa, 'uRes')
    const uTiempo = gl.getUniformLocation(programa, 'uTiempo')
    const uEntrada = gl.getUniformLocation(programa, 'uEntrada')
    const uProfundidad = gl.getUniformLocation(programa, 'uProfundidad')

    const movil = window.matchMedia('(max-width: 640px)').matches
    // En móvil: menos resolución y menos profundidad.
    const escala = Math.min(window.devicePixelRatio || 1, movil ? 1 : 1.5) * (movil ? 0.75 : 1)

    function ajustarTamano() {
      if (!canvas || !gl) return
      const ancho = Math.round(canvas.clientWidth * escala)
      const alto = Math.round(canvas.clientHeight * escala)
      if (canvas.width !== ancho || canvas.height !== alto) {
        canvas.width = ancho
        canvas.height = alto
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    let cuadro = 0
    const inicio = performance.now()
    function dibujar(ahora: number) {
      if (!gl) return
      ajustarTamano()
      const segundos = (ahora - inicio) / 1000
      gl.uniform2f(uRes, canvas!.width, canvas!.height)
      // Movimiento lento: el tiempo avanza a la mitad de la velocidad real.
      gl.uniform1f(uTiempo, segundos * 0.55 + 1.5)
      gl.uniform1f(uEntrada, Math.min(1, segundos / 0.6))
      gl.uniform1f(uProfundidad, movil ? 0.6 : 1)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      cuadro = requestAnimationFrame(dibujar)
    }

    const alPerderContexto = (evento: Event) => {
      evento.preventDefault()
      cancelAnimationFrame(cuadro)
      onFalloRef.current()
    }
    canvas.addEventListener('webglcontextlost', alPerderContexto)
    cuadro = requestAnimationFrame(dibujar)

    return () => {
      cancelAnimationFrame(cuadro)
      canvas.removeEventListener('webglcontextlost', alPerderContexto)
      if (gl) {
        gl.deleteBuffer(buffer)
        gl.deleteProgram(programa)
        gl.deleteShader(vs)
        gl.deleteShader(fs)
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      }
      canvas.remove()
    }
  }, [])

  return <div ref={contenedorRef} className="onda-liquida" aria-hidden="true" />
}
