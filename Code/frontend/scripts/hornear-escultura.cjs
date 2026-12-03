/*
 * Hornea la composición estática de la escultura del login con el mismo shader que el fondo en vivo.
 * Se usa como primer fondo, con movimiento reducido y cuando WebGL no está disponible.
 *
 * Uso (requiere playwright-core con un Chromium instalado; no es dependencia del proyecto):
 *   PLAYWRIGHT_CORE=<ruta a playwright-core> node scripts/hornear-escultura.cjs
 * Salida: src/assets/escultura-horizontal.webp y src/assets/escultura-vertical.webp
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')

const fuente = fs.readFileSync(path.join(__dirname, '../src/components/login/esculturaShader.ts'), 'utf8')
const extraer = (nombre) => new RegExp(`export const ${nombre} = \`([\\s\\S]*?)\``).exec(fuente)[1]
const VERTICES = extraer('VERTICES')
const FRAGMENTOS = extraer('FRAGMENTOS')
const TIEMPO_INICIAL = Number(/TIEMPO_INICIAL = ([\d.]+)/.exec(fuente)[1])

// Mismos valores que --escultura-* en src/styles/tokens.css.
const tokens = fs.readFileSync(path.join(__dirname, '../src/styles/tokens.css'), 'utf8')
const token = (n) => {
  const hex = new RegExp(`--escultura-${n}:\\s*#([0-9a-fA-F]{6})`).exec(tokens)[1]
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}

// Proporciones extremas: la imagen se escala por altura y se recorta a los lados, igual que el shader.
const VARIANTES = [
  { nombre: 'horizontal', ancho: 1920, alto: 800, vertical: 0 },
  { nombre: 'vertical', ancho: 720, alto: 800, vertical: 1 },
]

;(async () => {
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const pagina = await navegador.newPage()
  for (const v of VARIANTES) {
    const datos = await pagina.evaluate(
      ({ v, VERTICES, FRAGMENTOS, TIEMPO_INICIAL, colores }) => {
        const canvas = document.createElement('canvas')
        canvas.width = v.ancho
        canvas.height = v.alto
        const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true })
        const sh = (t, s) => {
          const x = gl.createShader(t)
          gl.shaderSource(x, s)
          gl.compileShader(x)
          if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x))
          return x
        }
        const p = gl.createProgram()
        gl.attachShader(p, sh(gl.VERTEX_SHADER, VERTICES))
        gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAGMENTOS))
        gl.linkProgram(p)
        gl.useProgram(p)
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
        const a = gl.getAttribLocation(p, 'aPos')
        gl.enableVertexAttribArray(a)
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
        const u = (n) => gl.getUniformLocation(p, n)
        gl.viewport(0, 0, v.ancho, v.alto)
        gl.uniform2f(u('uRes'), v.ancho, v.alto)
        gl.uniform1f(u('uTiempo'), TIEMPO_INICIAL)
        gl.uniform1f(u('uEntrada'), 1)
        gl.uniform1f(u('uVertical'), v.vertical)
        gl.uniform2f(u('uPuntero'), 0, 0)
        gl.uniform1f(u('uInfluencia'), 0)
        gl.uniform3fv(u('uBlanco'), colores.blanco)
        gl.uniform3fv(u('uReflejo'), colores.reflejo)
        gl.uniform3fv(u('uSombra'), colores.sombra)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        return canvas.toDataURL('image/webp', 0.86)
      },
      { v, VERTICES, FRAGMENTOS, TIEMPO_INICIAL, colores: { blanco: token('blanco'), reflejo: token('reflejo'), sombra: token('sombra') } },
    )
    const destino = path.join(__dirname, `../src/assets/escultura-${v.nombre}.webp`)
    fs.writeFileSync(destino, Buffer.from(datos.split(',')[1], 'base64'))
    console.log(destino, Math.round(fs.statSync(destino).size / 1024), 'KB')
  }
  await navegador.close()
})()
