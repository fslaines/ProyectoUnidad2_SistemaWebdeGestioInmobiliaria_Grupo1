// Shader de la escultura líquida del login (adaptado de la capa gráfica de SculptureHero).
// Lo usan el renderizador en vivo (EsculturaLiquida.tsx) y el script que hornea la imagen estática
// (scripts/hornear-escultura.cjs), para que ambas composiciones sean la misma forma.

export const TIEMPO_INICIAL = 1.5

export const VERTICES = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

export const FRAGMENTOS = `
precision mediump float;
uniform vec2 uRes;
uniform float uTiempo;
uniform float uEntrada;
uniform float uVertical;      // 0 = composición horizontal (escritorio), 1 = vertical (móvil)
uniform vec2 uPuntero;        // posición del puntero en coordenadas de escena
uniform float uInfluencia;    // 0..1, suavizada en JS
uniform vec3 uBlanco;         // --escultura-blanco
uniform vec3 uReflejo;        // --escultura-reflejo
uniform vec3 uSombra;         // --escultura-sombra

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Hundimiento suave alrededor del puntero (gaussiana): solo desplaza, nunca rompe la forma.
float empuje(vec2 p) {
  vec2 d = p - uPuntero;
  return exp(-dot(d, d) / 0.06) * uInfluencia;
}

// Distancia firmada (positiva dentro) de una cinta ondulada.
float cinta(vec2 p, float t, float fase, float grosor) {
  float e = empuje(p);
  float centro = mix(0.20, 0.06, uVertical) * sin(p.x * 1.45 + t * 0.32 + fase)
               + 0.07 * sin(p.x * 3.20 - t * 0.47 + fase * 1.7)
               + 0.11 * e;
  float d = p.y - centro;
  float pliegue = (0.045 + 0.05 * e) * sin(p.x * 6.5 + d * 8.0 - t * 0.7 + fase);
  float ancho = grosor + 0.06 * sin(p.x * 2.1 + t * 0.38 + fase) - 0.03 * e;
  return ancho - abs(d + pliegue);
}

// Perfil redondeado de la cinta + hoyuelo suave bajo el puntero (cambia la luz, no el contorno).
float altura(vec2 p, float t, float fase, float grosor) {
  float f = cinta(p, t, fase, grosor);
  return sqrt(max(f, 0.0) / grosor) - 0.85 * empuje(p) * smoothstep(0.0, 0.03, f);
}

vec4 superficie(vec2 p, float t, float fase, float grosor) {
  float f = cinta(p, t, fase, grosor);
  if (f < -0.02) return vec4(0.0);
  float e = 0.004;
  float hx = altura(p + vec2(e, 0.0), t, fase, grosor) - altura(p - vec2(e, 0.0), t, fase, grosor);
  float hy = altura(p + vec2(0.0, e), t, fase, grosor) - altura(p - vec2(0.0, e), t, fase, grosor);
  vec3 n = normalize(vec3(-hx / (2.0 * e) * 0.2, -hy / (2.0 * e) * 0.2, 1.0));

  vec3 luz = normalize(vec3(-0.45, 0.65, 0.75));
  // Luz envolvente + especular ancho: porcelana / nácar mate, sin brillo duro.
  float difusa = clamp(dot(n, luz) * 0.6 + 0.4, 0.0, 1.0);
  float especular = pow(max(dot(reflect(-luz, n), vec3(0.0, 0.0, 1.0)), 0.0), 14.0);
  float borde = pow(1.0 - n.z, 1.5);

  // Mayoría clara; la sombra salvia solo en las caras que no reciben luz.
  vec3 color = mix(uSombra, uBlanco, smoothstep(0.2, 0.82, difusa));
  color = mix(color, uReflejo, 0.35 * borde);
  color = mix(color, uBlanco, especular * 0.5);
  return vec4(color, smoothstep(0.0, 0.012, f));
}

// Sombra proyectada abajo-derecha, ancha y tenue: separa el volumen del fondo claro.
vec4 sombra(vec2 p, float t, float fase, float grosor) {
  float f = cinta(p + vec2(-0.025, 0.06), t, fase, grosor);
  // En móvil las cintas son finas: la sombra se refuerza para que el volumen se lea.
  return vec4(uSombra, smoothstep(-0.12, 0.04, f) * mix(0.5, 0.8, uVertical));
}

vec4 sobre(vec4 abajo, vec4 arriba) {
  vec3 c = arriba.rgb * arriba.a + abajo.rgb * abajo.a * (1.0 - arriba.a);
  float a = arriba.a + abajo.a * (1.0 - arriba.a);
  return vec4(a > 0.0 ? c / a : vec3(0.0), a);
}

void main() {
  vec2 q = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTiempo;
  vec4 acum = vec4(0.0);

  if (uVertical < 0.5) {
    // Escritorio: dos cintas diagonales que asoman a ambos lados de la tarjeta.
    vec2 p = rot(-0.32) * q;
    acum = sobre(acum, sombra(p + vec2(0.0, 0.17), t, 2.1, 0.15));
    acum = sobre(acum, superficie(p + vec2(0.0, 0.17), t, 2.1, 0.15));
    acum = sobre(acum, sombra(p - vec2(0.0, 0.05), t, 0.0, 0.22));
    acum = sobre(acum, superficie(p - vec2(0.0, 0.05), t, 0.0, 0.22));
  } else {
    // Móvil: una cinta encuadrada por encima y otra por debajo de la tarjeta.
    // Cintas finas y diagonales: sus bordes iluminados quedan dentro del encuadre estrecho.
    // Su borde con luz y sombra cae en la franja libre sobre y bajo la tarjeta.
    vec2 p = rot(-0.22) * q;
    acum = sobre(acum, sombra(p - vec2(0.0, 0.45), t, 2.1, 0.065));
    acum = sobre(acum, superficie(p - vec2(0.0, 0.45), t, 2.1, 0.065));
    acum = sobre(acum, sombra(p + vec2(0.0, 0.45), t, 0.0, 0.07));
    acum = sobre(acum, superficie(p + vec2(0.0, 0.45), t, 0.0, 0.07));
  }

  float alfa = acum.a * uEntrada;
  gl_FragColor = vec4(acum.rgb * alfa, alfa);
}
`
