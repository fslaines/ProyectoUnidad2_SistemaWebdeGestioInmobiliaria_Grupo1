# Capturas de la interfaz (build de producción servido con vite preview en local) para RV/RVAL.
# La sesión se abre por la API (reCAPTCHA sustituido por stub) y el token se coloca en sessionStorage,
# igual que lo hace AuthContext tras un login correcto.
import json, sys, urllib.request
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:4173'
OUT = sys.argv[1]

def token(email, clave):
    req = urllib.request.Request(BASE + '/api/auth/login', data=json.dumps({'email': email, 'clave': clave, 'captcha': 't'}).encode(),
                                 headers={'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req))['token']

def capturar(page, ruta, nombre, espera=1500, accion=None):
    page.goto(BASE + ruta); page.wait_for_load_state('networkidle'); page.wait_for_timeout(espera)
    if accion: accion(page); page.wait_for_timeout(900)
    page.screenshot(path=f'{OUT}/{nombre}.png', full_page=False)
    print('ok', nombre)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, locale='es-EC', timezone_id='America/Guayaquil')
    page = ctx.new_page()
    capturar(page, '/login', 'UI-01_login', 2500)
    sesiones = {'propietario': token('propietario.demo@casacontrol.test', 'Propietario123!'),
                'asistente': token('asistente.demo@casacontrol.test', 'Asistente123!')}
    page.goto(BASE + '/'); page.evaluate("t => sessionStorage.setItem('token', t)", sesiones['propietario'])
    # Propiedades creadas o usadas por verificacion_api.mjs (se buscan por nombre)
    req = urllib.request.Request(BASE + '/api/propiedades', headers={'Authorization': 'Bearer ' + sesiones['propietario']})
    props = json.load(urllib.request.urlopen(req))
    props = props if isinstance(props, list) else props.get('datos', [])
    rv = next(p['id'] for p in props if p['nombre'].startswith('Depto. Prueba RV'))
    turistico = next(p['id'] for p in props if p['nombre'] == 'Depto. Centro Turístico')
    for ruta, nombre in [('/resumen', 'UI-02_resumen_propietario'), ('/propiedades', 'UI-03_propiedades'),
                         ('/contratos', 'UI-04_contratos_alertas'), (f'/inventario?propiedad={rv}', 'UI-05_inventario'),
                         (f'/movimientos?propiedad={rv}&mes=2026-10', 'UI-06_movimientos'),
                         (f'/informes?propiedad={turistico}&mes=2026-11', 'UI-07_informes_comision'),
                         ('/reportes?mes=2026-12', 'UI-08_reportes'), ('/cierre?mes=2026-10', 'UI-09_cierre_mes')]:
        capturar(page, ruta, nombre, 2200)
    page.evaluate("t => sessionStorage.setItem('token', t)", sesiones['asistente'])
    capturar(page, f'/movimientos?propiedad={rv}&mes=2026-10', 'UI-10_menu_asistente', 2200)
    capturar(page, '/usuarios', 'UI-11_asistente_usuarios_denegado', 1800)
    capturar(page, '/contratos', 'UI-12_asistente_contratos_denegado', 1800)
    b.close()
