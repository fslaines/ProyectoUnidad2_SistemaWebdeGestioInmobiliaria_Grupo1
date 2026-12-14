// Grupo 1 · CasaControl · Pruebas dinámicas del RV (verificación, ISO/IEC/IEEE 12207 §6.4.9)
// Ejecuta contra la API local (sin tocar la VM ni el servidor productivo).
// Uso local:  API=http://localhost:3100 PGURL=postgresql://... node verificacion_api.mjs <salida.json>
// Uso Docker: API=http://localhost:8090 PSQL_CMD="docker exec -i inmobiliaria_db psql -U inmobiliaria -d inmobiliaria_db" node verificacion_api.mjs <salida.json>
// Credenciales del administrador: ADMIN_EMAIL / ADMIN_PASSWORD (por defecto las del entorno local de pruebas).
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const API = process.env.API ?? 'http://localhost:3100'
const PGURL = process.env.PGURL
const salida = process.argv[2] ?? 'resultados_verificacion.json'
const resultados = []
let casoActual = ''

function caso(id, titulo) { casoActual = id; console.log(`\n=== ${id} · ${titulo}`) }
function registrar(paso, esperado, obtenido, ok) {
  resultados.push({ caso: casoActual, paso, esperado, obtenido, ok, hora: new Date().toISOString() })
  console.log(`${ok ? 'OK ' : 'NO '} ${paso}\n    esperado: ${esperado}\n    obtenido: ${obtenido}`)
}
async function pedir(metodo, ruta, { token, json, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  const t0 = performance.now()
  const r = await fetch(API + ruta, { method: metodo, headers, body })
  const ms = Math.round(performance.now() - t0)
  const tipo = r.headers.get('content-type') ?? ''
  const buf = Buffer.from(await r.arrayBuffer())
  let datos = null
  if (tipo.includes('json')) { try { datos = JSON.parse(buf.toString('utf8')) } catch { /* nada */ } }
  return { status: r.status, tipo, datos, buf, ms }
}
// PSQL_CMD permite usar el psql del contenedor: PSQL_CMD="docker exec -i inmobiliaria_db psql -U inmobiliaria -d inmobiliaria_db"
function sql(consulta) {
  const base = process.env.PSQL_CMD ? process.env.PSQL_CMD.split(' ') : ['psql', PGURL]
  try {
    return { ok: true, salida: execFileSync(base[0], [...base.slice(1), '-At', '-v', 'ON_ERROR_STOP=1', '-c', consulta], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() }
  } catch (e) { return { ok: false, salida: String(e.stderr ?? e.message).trim() } }
}
const pdfMinimo = () => new Blob([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')], { type: 'application/pdf' })
const login = (email, clave) => pedir('POST', '/api/auth/login', { json: { email, clave, captcha: 'token-prueba' } })

const SUFIJO = Date.now().toString().slice(-6)

// ---------------------------------------------------------------- CV-06
caso('CV-06', 'Autenticación, permisos por rol y acceso a contratos (RF-05, RF-06, RNF-01)')
const lAdmin = await login(process.env.ADMIN_EMAIL ?? 'admin@casacontrol.test', process.env.ADMIN_PASSWORD ?? 'AdminPruebas2026!')
registrar('Login del administrador con credenciales válidas', 'HTTP 200 con token y rol administrador',
  `HTTP ${lAdmin.status}, rol=${lAdmin.datos?.rol}, token=${lAdmin.datos?.token ? 'sí' : 'no'}`, lAdmin.status === 200 && lAdmin.datos?.rol === 'administrador')
const lProp = await login('propietario.demo@casacontrol.test', 'Propietario123!')
registrar('Login del propietario demo', 'HTTP 200, rol propietario', `HTTP ${lProp.status}, rol=${lProp.datos?.rol}`, lProp.status === 200 && lProp.datos?.rol === 'propietario')
const lAsis = await login('asistente.demo@casacontrol.test', 'Asistente123!')
registrar('Login del asistente demo', 'HTTP 200, rol asistente', `HTTP ${lAsis.status}, rol=${lAsis.datos?.rol}`, lAsis.status === 200 && lAsis.datos?.rol === 'asistente')
const tAdmin = lAdmin.datos?.token, tProp = lProp.datos?.token, tAsis = lAsis.datos?.token

const malo = await login('propietario.demo@casacontrol.test', 'ClaveIncorrecta1')
registrar('Login con contraseña incorrecta', 'HTTP 401 credenciales_invalidas, sin token',
  `HTTP ${malo.status}, error=${malo.datos?.error}, token=${malo.datos?.token ? 'sí' : 'no'}`, malo.status === 401 && !malo.datos?.token)
const inexistente = await login(`nadie${SUFIJO}@casacontrol.test`, 'Cualquiera123')
registrar('Login con correo inexistente', 'HTTP 401 con el mismo mensaje que la clave errónea',
  `HTTP ${inexistente.status}, mensaje="${inexistente.datos?.mensaje}" vs "${malo.datos?.mensaje}"`, inexistente.status === 401 && inexistente.datos?.mensaje === malo.datos?.mensaje)
const correoBloqueo = `bloqueo${SUFIJO}@casacontrol.test`
const intentos = []
for (let i = 0; i < 4; i++) intentos.push((await login(correoBloqueo, 'Mala12345')).status)
registrar('Cuatro intentos fallidos seguidos con el mismo correo', '401, 401, 401 y luego 429 (bloqueo temporal)', intentos.join(', '), intentos.join(',') === '401,401,401,429')

const sinToken = await pedir('GET', '/api/propiedades')
registrar('GET /api/propiedades sin token', 'HTTP 401', `HTTP ${sinToken.status}`, sinToken.status === 401)
const tokenFalso = await pedir('GET', '/api/propiedades', { token: 'eyJhbGciOiJIUzI1NiJ9.e30.firma_falsa' })
registrar('GET /api/propiedades con token alterado', 'HTTP 401 token_invalido', `HTTP ${tokenFalso.status}, error=${tokenFalso.datos?.error}`, tokenFalso.status === 401)
const asisUsuarios = await pedir('GET', '/api/usuarios', { token: tAsis })
registrar('Asistente consulta /api/usuarios', 'HTTP 403 (solo el administrador gestiona usuarios)', `HTTP ${asisUsuarios.status}`, asisUsuarios.status === 403)
const asisContratos = await pedir('GET', '/api/contratos', { token: tAsis })
registrar('Asistente consulta /api/contratos', 'HTTP 403 (el asistente no sube ni descarga contratos, ST-03)', `HTTP ${asisContratos.status}`, asisContratos.status === 403)
const propUsuarios = await pedir('GET', '/api/usuarios', { token: tProp })
registrar('Propietario consulta /api/usuarios', 'HTTP 403', `HTTP ${propUsuarios.status}`, propUsuarios.status === 403)
const asisMov = await pedir('GET', '/api/movimientos?mes=2026-12', { token: tAsis })
registrar('Asistente consulta movimientos (permiso propio de su rol)', 'HTTP 200', `HTTP ${asisMov.status}`, asisMov.status === 200)

const contratosProp = await pedir('GET', '/api/contratos', { token: tProp })
const contratoDemo = contratosProp.datos?.[0] ?? contratosProp.datos?.datos?.[0]
// --------------------------------------------------------------- CV-07
caso('CV-07', 'Propiedades, estado y modalidad de renta (RF-01 a RF-04, RF-30)')
const nombreProp = `Depto. Prueba RV ${SUFIJO}`
const alta = await pedir('POST', '/api/propiedades', { token: tProp, json: {
  predio: `RV-${SUFIJO}`, nombre: nombreProp, ubicacion: 'Av. de pruebas 123, Quito', clasificacion: 'departamento',
  metros_cuadrados: 70.5, infraestructura: '2 dormitorios', tipo_renta: 'tradicional', estado: 'rentada' } })
const propId = alta.datos?.id
registrar('Alta de propiedad con todos los campos de RF-01', 'HTTP 201 con id asignado', `HTTP ${alta.status}, id=${propId}`, [200, 201].includes(alta.status) && !!propId)
const faltan = await pedir('POST', '/api/propiedades', { token: tProp, json: { predio: `RV-X${SUFIJO}`, nombre: '', ubicacion: '', clasificacion: 'casa', metros_cuadrados: 0 } })
const camposError = faltan.datos?.detalles ? Object.keys(faltan.datos.detalles).join(', ') : JSON.stringify(faltan.datos).slice(0, 160)
registrar('Alta con nombre, ubicación vacíos y m² = 0', 'HTTP 400 que señala los campos obligatorios', `HTTP ${faltan.status}; campos: ${camposError}`, faltan.status === 400)
const dup = await pedir('POST', '/api/propiedades', { token: tProp, json: { predio: `RV-D${SUFIJO}`, nombre: nombreProp.toUpperCase() + ' ', ubicacion: 'X', clasificacion: 'casa', metros_cuadrados: 50 } })
registrar('Alta con un nombre ya usado por el mismo propietario (otras mayúsculas/espacios)', 'Rechazo (HTTP 409 o 400)', `HTTP ${dup.status}, error=${dup.datos?.error}`, [400, 409].includes(dup.status))
const edicion = await pedir('PUT', `/api/propiedades/${propId}`, { token: tProp, json: { metros_cuadrados: 72.25, infraestructura: '2 dormitorios, 1 parqueadero' } })
registrar('Edición de m² e infraestructura (RF-02)', 'HTTP 200 y m² = 72.25', `HTTP ${edicion.status}, m²=${edicion.datos?.metros_cuadrados}`, edicion.status === 200 && Number(edicion.datos?.metros_cuadrados) === 72.25)
const t0 = performance.now()
const lista = await pedir('GET', '/api/propiedades', { token: tProp })
const filas = Array.isArray(lista.datos) ? lista.datos : lista.datos?.datos ?? []
const mia = filas.find((p) => p.id === propId)
registrar('Listado de propiedades del propietario (RF-03)', 'Incluye la nueva propiedad con tipo de renta y estado',
  `HTTP ${lista.status}, ${filas.length} propiedades; nueva: tipo_renta=${mia?.tipo_renta}, estado=${mia?.estado}; ${lista.ms} ms`, lista.status === 200 && mia?.tipo_renta === 'tradicional' && !!mia?.estado)
const listaAsis = await pedir('GET', '/api/propiedades', { token: tAsis })
registrar('Listado consultado por el asistente', 'HTTP 403 (permisos_rol: asistente sin permiso «propiedades»)', `HTTP ${listaAsis.status}`, listaAsis.status === 403)
const estado = await pedir('PUT', `/api/propiedades/${propId}`, { token: tProp, json: { estado: 'mantenimiento' } })
registrar('Cambio de estado a «mantenimiento» (RF-04)', 'HTTP 200, estado=mantenimiento', `HTTP ${estado.status}, estado=${estado.datos?.estado}`, estado.status === 200 && estado.datos?.estado === 'mantenimiento')
const estadoInvalido = await pedir('PUT', `/api/propiedades/${propId}`, { token: tProp, json: { estado: 'demolida' } })
registrar('Cambio a un estado que no existe en el catálogo', 'Rechazo 4xx', `HTTP ${estadoInvalido.status}, error=${estadoInvalido.datos?.error}`, estadoInvalido.status >= 400 && estadoInvalido.status < 500)
await pedir('PUT', `/api/propiedades/${propId}`, { token: tProp, json: { estado: 'rentada' } })
const hoy = new Date(); const fecha = (d) => new Date(hoy.getTime() + d * 864e5).toISOString().slice(0, 10)
const modalAntes = await pedir('PATCH', `/api/propiedades/${propId}/modalidad`, { token: tProp, json: { tipo_renta: 'temporal', desde: fecha(-12) } })
registrar(`Cambio de modalidad con fecha anterior al inicio del período vigente (desde ${fecha(-12)}) — flujo alterno RF-30`, 'Rechazo controlado HTTP 409 fecha_invalida (regla en propiedades/service.ts)',
  `HTTP ${modalAntes.status}, error=${modalAntes.datos?.error}, mensaje="${modalAntes.datos?.mensaje}"`, modalAntes.status === 409)
const modal = await pedir('PATCH', `/api/propiedades/${propId}/modalidad`, { token: tProp, json: { tipo_renta: 'temporal', desde: fecha(7) } })
registrar(`Cambio de modalidad tradicional → temporal desde ${fecha(7)} (RF-30)`, 'HTTP 200', `HTTP ${modal.status}`, modal.status === 200)
const hist = await pedir('GET', `/api/propiedades/${propId}/modalidad`, { token: tProp })
const histFilas = Array.isArray(hist.datos) ? hist.datos : hist.datos?.historial ?? []
registrar('Historial de modalidad', `Dos períodos: tradicional (cerrado el ${fecha(6)}) y temporal desde ${fecha(7)} (vigente)`,
  histFilas.map((h) => `${h.tipo_renta} ${String(h.desde).slice(0, 10)}→${h.hasta ? String(h.hasta).slice(0, 10) : 'vigente'}`).join(' | '),
  histFilas.length >= 2 && histFilas.some((h) => h.tipo_renta === 'temporal' && !h.hasta))
// volver a tradicional para el contrato de arrendamiento
await pedir('PATCH', `/api/propiedades/${propId}/modalidad`, { token: tProp, json: { tipo_renta: 'tradicional', desde: fecha(8) } })

// --------------------------------------------------------------- CV-08
caso('CV-08', 'Contratos, PDF y alertas (RF-07, RF-08, RF-09, RF-29, RF-32, RNF-01, RNF-06, RNF-09)')
function formContrato(archivo, nombre, extra = {}) {
  const f = new FormData()
  const campos = { propiedad_id: propId, tipo: 'arrendamiento', fecha_firma: '2026-12-01', fecha_inicio: '2026-12-05', fecha_vencimiento: '2027-12-04',
    garantia: '650.00', dias_aviso: '30', inquilino_nombre: 'Inquilino Ficticio RV', inquilino_cedula: '1700000000', ...extra }
  for (const [k, v] of Object.entries(campos)) f.append(k, v)
  if (archivo) f.append('pdf', archivo, nombre)
  return f
}
const cOk = await pedir('POST', '/api/contratos', { token: tProp, form: formContrato(pdfMinimo(), 'contrato_rv.pdf') })
const contratoId = cOk.datos?.id
registrar('Alta de contrato de arrendamiento con PDF, fechas y garantía (RF-07, RF-08, RF-32)', 'HTTP 201, estado vigente',
  `HTTP ${cOk.status}, id=${contratoId}, tipo=${cOk.datos?.tipo}, estado=${cOk.datos?.estado}, garantia=${cOk.datos?.garantia}`, [200, 201].includes(cOk.status) && cOk.datos?.estado === 'vigente')
const cTxt = await pedir('POST', '/api/contratos', { token: tProp, form: formContrato(new Blob(['texto plano'], { type: 'text/plain' }), 'contrato.txt') })
registrar('Adjuntar un .txt como contrato (RNF-09)', 'HTTP 415 archivo_invalido', `HTTP ${cTxt.status}, error=${cTxt.datos?.error}`, cTxt.status === 415)
const cFalso = await pedir('POST', '/api/contratos', { token: tProp, form: formContrato(new Blob(['no soy un pdf'], { type: 'application/pdf' }), 'disfrazado.pdf') })
registrar('Adjuntar un archivo con extensión .pdf y MIME PDF pero sin firma %PDF', 'HTTP 415 (validación por contenido)', `HTTP ${cFalso.status}, error=${cFalso.datos?.error}`, cFalso.status === 415)
const cFechas = await pedir('POST', '/api/contratos', { token: tProp, form: formContrato(pdfMinimo(), 'c.pdf', { fecha_inicio: '2026-11-01' }) })
registrar('Fecha de inicio anterior a la firma', 'HTTP 400 con error en fecha_inicio', `HTTP ${cFechas.status}, ${JSON.stringify(cFechas.datos?.detalles ?? cFechas.datos?.mensaje ?? '').slice(0, 120)}`, cFechas.status === 400)
const cAdmSinPct = await pedir('POST', '/api/contratos', { token: tProp, form: formContrato(pdfMinimo(), 'c.pdf', { tipo: 'administracion' }) })
registrar('Contrato de administración sin porcentaje de comisión (RF-16)', 'Rechazo 4xx que pide el porcentaje', `HTTP ${cAdmSinPct.status}, ${JSON.stringify(cAdmSinPct.datos?.detalles ?? cAdmSinPct.datos?.mensaje ?? '').slice(0, 160)}`, cAdmSinPct.status >= 400 && cAdmSinPct.status < 500)
const dSin = await pedir('GET', `/api/contratos/${contratoId}/pdf`)
registrar('Descarga del PDF sin sesión (RNF-01)', 'HTTP 401', `HTTP ${dSin.status}`, dSin.status === 401)
const dAsis = await pedir('GET', `/api/contratos/${contratoId}/pdf`, { token: tAsis })
registrar('Descarga del PDF con rol asistente (RNF-01)', 'HTTP 403', `HTTP ${dAsis.status}`, dAsis.status === 403)
const dProp = await pedir('GET', `/api/contratos/${contratoId}/pdf`, { token: tProp })
registrar('Descarga del PDF por el propietario', 'HTTP 200, application/pdf, inicia con %PDF', `HTTP ${dProp.status}, ${dProp.tipo}, inicio=${dProp.buf.subarray(0, 4).toString('latin1')}`, dProp.status === 200 && dProp.buf.subarray(0, 4).toString('latin1') === '%PDF')
const ruta = sql(`SELECT ruta_pdf FROM contrato WHERE id = '${contratoId}'`)
registrar('Almacenamiento del PDF fuera de la BD (RNF-06)', 'La BD guarda solo el nombre del archivo (UUID.pdf), no el binario', `ruta_pdf=${ruta.salida}`, /^[0-9a-f-]{36}\.pdf$/.test(ruta.salida))
const alertas = await pedir('GET', '/api/alertas/contratos', { token: tProp })
const filasAl = Array.isArray(alertas.datos) ? alertas.datos : alertas.datos?.datos ?? []
registrar('Alertas de vencimiento (RF-29)', 'Incluye el contrato demo que vence en 10 días con aviso de 15 días',
  `HTTP ${alertas.status}; ${filasAl.length} alerta(s): ${filasAl.map((a) => `${a.propiedad_nombre ?? a.propiedad_id} vence ${String(a.fecha_vencimiento).slice(0, 10)}`).join('; ')}`,
  alertas.status === 200 && filasAl.length >= 1)
const contratosLista = await pedir('GET', '/api/contratos', { token: tProp })
const cl = Array.isArray(contratosLista.datos) ? contratosLista.datos : []
registrar('Estado calculado de los contratos (RF-09)', 'Cada contrato con estado vigente, vencido o terminado', cl.map((c) => c.estado).join(', '), cl.length > 0 && cl.every((c) => ['vigente', 'vencido', 'terminado'].includes(c.estado)))

// --------------------------------------------------------------- CV-09
caso('CV-09', 'Inventario valorizado y acta de entrega (RF-10, RF-11, RF-12, RF-31, RNF-02)')
const b1 = await pedir('POST', `/api/inventario/propiedad/${propId}`, { token: tProp, json: { descripcion: 'Refrigeradora', categoria: 'Electrodomésticos', cantidad: 1, precio_unitario: 489.99, estado: 'nuevo', fecha: '2026-12-01' } })
const b2 = await pedir('POST', `/api/inventario/propiedad/${propId}`, { token: tProp, json: { descripcion: 'Silla de comedor', categoria: 'Muebles', cantidad: 4, precio_unitario: 35.10, estado: 'bueno' } })
const b3 = await pedir('POST', `/api/inventario/propiedad/${propId}`, { token: tProp, json: { descripcion: 'Microondas', categoria: 'Electrodomésticos', cantidad: 1, precio_unitario: 120.00, estado: 'bueno' } })
registrar('Alta de tres bienes (RF-10)', 'HTTP 201 en los tres', `${b1.status}, ${b2.status}, ${b3.status}`, [b1, b2, b3].every((b) => [200, 201].includes(b.status)))
const v1 = await pedir('GET', `/api/inventario/propiedad/${propId}/valor`, { token: tProp })
registrar('Valor total del inventario activo (RF-12)', '489.99 + 4×35.10 + 120.00 = 750.39', JSON.stringify(v1.datos), Number(v1.datos?.valor_total ?? v1.datos?.total) === 750.39)
const baja = await pedir('PUT', `/api/inventario/${b3.datos?.id}`, { token: tProp, json: { estado: 'dado_de_baja' } })
const v2 = await pedir('GET', `/api/inventario/propiedad/${propId}/valor`, { token: tProp })
registrar('Dar de baja el microondas y recalcular (RF-11, RF-12)', 'HTTP 200 y valor total = 630.39 (excluye el bien dado de baja)', `PUT ${baja.status}; ${JSON.stringify(v2.datos)}`, baja.status === 200 && Number(v2.datos?.valor_total ?? v2.datos?.total) === 630.39)
const acta = await pedir('GET', `/api/inventario/propiedad/${propId}/acta`, { token: tProp })
registrar('Acta de entrega valorizada en PDF (RF-31)', 'HTTP 200, application/pdf, archivo con firma %PDF', `HTTP ${acta.status}, ${acta.tipo}, ${acta.buf.length} bytes, inicio=${acta.buf.subarray(0, 4).toString('latin1')}`, acta.status === 200 && acta.buf.subarray(0, 4).toString('latin1') === '%PDF')
writeFileSync(salida.replace(/\.json$/, '_acta.pdf'), acta.buf)
const floats = sql(`SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND data_type IN ('real','double precision')`)
const monetarias = sql(`SELECT string_agg(table_name||'.'||column_name||':'||data_type, ', ' ORDER BY table_name, column_name) FROM information_schema.columns WHERE table_schema='public' AND table_name NOT LIKE 'vw_%' AND column_name ~ '(valor|precio|garantia|monto|ingreso_bruto|comision|ajustes|tarifa|retencion)'`)
registrar('Tipos de las columnas monetarias en la BD (RNF-02)', '0 columnas real/double precision; importes en numeric', `real/double=${floats.salida}; ${monetarias.salida}`, floats.salida === '0' && !/real|double/.test(monetarias.salida))

// --------------------------------------------------------------- CV-10
caso('CV-10', 'Ingresos/egresos, utilidad y cierre de mes (RF-18 a RF-21, RF-24 a RF-26, RNF-03)')
const MES = '2026-10'
const m1 = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'ingreso', categoria: 'canon', fecha: `${MES}-05`, valor: 650.00, descripcion: 'Canon octubre' } })
const m2 = await pedir('POST', '/api/movimientos', { token: tAsis, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'luz', fecha: `${MES}-12`, valor: 35.40 } })
const m3 = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'agua', fecha: `${MES}-15`, valor: 12.15 } })
registrar('Registro de 1 ingreso y 2 egresos (el egreso de luz lo registra el asistente) (RF-18, RF-19)', 'HTTP 201 en los tres', `${m1.status}, ${m2.status} (asistente), ${m3.status}`, [m1, m2, m3].every((m) => [200, 201].includes(m.status)))
const mNeg = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'agua', fecha: `${MES}-16`, valor: -5 } })
const mDec = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'agua', fecha: `${MES}-16`, valor: 1.234 } })
registrar('Valor negativo y valor con 3 decimales', 'HTTP 400 en ambos', `${mNeg.status}, ${mDec.status}`, mNeg.status === 400 && mDec.status === 400)
const listaMes = await pedir('GET', `/api/movimientos?propiedad_id=${propId}&mes=${MES}`, { token: tProp })
const lm = Array.isArray(listaMes.datos) ? listaMes.datos : listaMes.datos?.datos ?? []
const otroMes = await pedir('GET', `/api/movimientos?propiedad_id=${propId}&mes=2026-11`, { token: tProp })
const om = Array.isArray(otroMes.datos) ? otroMes.datos : otroMes.datos?.datos ?? []
registrar('Consulta filtrada por mes (RF-20)', `${MES}: 3 movimientos; 2026-11: 0`, `${MES}: ${lm.length}; 2026-11: ${om.length}`, lm.length === 3 && om.length === 0)
const resumen = await pedir('GET', `/api/movimientos/resumen?propiedad_id=${propId}&mes=${MES}`, { token: tProp })
registrar('Resumen del mes', 'ingresos 650.00, egresos 47.55, saldo 602.45', JSON.stringify(resumen.datos).slice(0, 200), Number(resumen.datos?.ingresos) === 650 && Number(resumen.datos?.egresos) === 47.55 && Number(resumen.datos?.saldo) === 602.45)
const rep = await pedir('GET', `/api/reportes/mensual?mes=${MES}&propiedad_id=${propId}`, { token: tProp })
const repTxt = JSON.stringify(rep.datos)
registrar('Reporte mensual JSON: utilidad neta (RF-21, RF-22)', 'utilidad neta = 650.00 − 47.55 − 0 = 602.45', `HTTP ${rep.status}, ${rep.ms} ms; ${repTxt.slice(0, 260)}`, rep.status === 200 && repTxt.includes('602.45'))
const rev = await pedir('PATCH', `/api/cierre/${propId}/revision`, { token: tProp, json: { mes: MES } })
const movRev = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'internet', fecha: `${MES}-20`, valor: 25.00 } })
registrar('Mes en revisión sigue editable (RF-26)', 'PATCH revisión 200 y nuevo egreso aceptado (201)', `revisión ${rev.status} (${rev.datos?.estado}); egreso ${movRev.status}`, rev.status === 200 && [200, 201].includes(movRev.status))
const cierre = await pedir('PATCH', `/api/cierre/${propId}/cerrar`, { token: tAsis, json: { mes: MES } })
registrar('Cierre del mes ejecutado por el asistente con resumen consolidado (RF-24)', 'HTTP 200, estado cerrado y resumen con utilidad 577.45',
  `HTTP ${cierre.status}, estado=${cierre.datos?.estado}, resumen=${JSON.stringify(cierre.datos?.resumen)}`, cierre.status === 200 && cierre.datos?.estado === 'cerrado' && Number(cierre.datos?.resumen?.utilidad_neta) === 577.45)
const post = await pedir('POST', '/api/movimientos', { token: tProp, json: { propiedad_id: propId, tipo: 'egreso', categoria: 'luz', fecha: `${MES}-28`, valor: 10 } })
registrar('Nuevo movimiento en el mes cerrado (RF-25, RNF-03)', 'HTTP 409 mes_cerrado', `HTTP ${post.status}, error=${post.datos?.error}`, post.status === 409)
const put = await pedir('PUT', `/api/movimientos/${m1.datos?.id}`, { token: tProp, json: { valor: 700 } })
registrar('Editar un movimiento del mes cerrado (RF-25, RNF-03)', 'HTTP 409', `HTTP ${put.status}, error=${put.datos?.error}`, put.status === 409)
const recierre = await pedir('PATCH', `/api/cierre/${propId}/cerrar`, { token: tProp, json: { mes: MES } })
registrar('Volver a cerrar el mismo mes', 'HTTP 409', `HTTP ${recierre.status}`, recierre.status === 409)
const directo = sql(`INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, registrado_por) VALUES ('${propId}', 'egreso', 'luz', '${MES}-29', 9.99, (SELECT id FROM usuario WHERE rol='propietario' LIMIT 1))`)
registrar('INSERT directo en la BD sobre el mes cerrado, saltando la API (ADR-04)', 'El disparador de la BD rechaza la operación', directo.ok ? 'INSERT aceptado' : directo.salida.split('\n')[0], !directo.ok && /cerrad/i.test(directo.salida))
const valor = sql(`SELECT valor FROM movimiento WHERE id='${m1.datos?.id}'`)
registrar('El importe original quedó intacto', 'valor = 650.00', `valor = ${valor.salida}`, valor.salida === '650.00')
const futuro = await pedir('PATCH', `/api/cierre/${propId}/cerrar`, { token: tProp, json: { mes: '2027-03' } })
registrar('Cerrar un mes que aún no ha empezado (2027-03) — re-prueba de INC-F05', 'Observación: el SRS no fija la regla (PD-01); se registra el comportamiento', `HTTP ${futuro.status}, estado=${futuro.datos?.estado}`, true)

// --------------------------------------------------------------- CV-11
caso('CV-11', 'Informe mensual, comisión, reportes y exportación (RF-14 a RF-17, RF-22, RF-23, RF-27, RF-33, RNF-07) — I2')
const propTemporal = filas.find((p) => p.nombre === 'Depto. Centro Turístico')
const fInf = new FormData()
fInf.append('propiedad_id', propTemporal?.id ?? '')
fInf.append('mes', '2026-11')
fInf.append('ingreso_bruto', '1234.56')
fInf.append('pdf', pdfMinimo(), 'informe_noviembre.pdf')
const inf = await pedir('POST', '/api/informes', { token: tProp, form: fInf })
registrar('Informe de noviembre con ingreso bruto 1234.56 y contrato de administración al 25 % (RF-14, RF-15, RF-17)',
  'HTTP 201 y comisión = ROUND(1234.56 × 25 / 100, 2) = 308.64', `HTTP ${inf.status}, porcentaje=${inf.datos?.porcentaje_aplicado}, comision=${inf.datos?.comision}, ${JSON.stringify(inf.datos?.mensaje ?? '')}`,
  [200, 201].includes(inf.status) && Number(inf.datos?.comision) === 308.64)
const infDup = await pedir('POST', '/api/informes', { token: tProp, form: (() => { const f = new FormData(); f.append('propiedad_id', propTemporal?.id ?? ''); f.append('mes', '2026-11'); f.append('ingreso_bruto', '10'); f.append('pdf', pdfMinimo(), 'x.pdf'); return f })() })
registrar('Segundo informe para la misma propiedad y mes', 'Rechazo 4xx (UNIQUE propiedad, mes)', `HTTP ${infDup.status}, error=${infDup.datos?.error}`, infDup.status >= 400 && infDup.status < 500)
const tRep0 = performance.now()
const repCons = await pedir('GET', '/api/reportes/mensual?mes=2026-12', { token: tProp })
registrar('Reporte consolidado del portafolio, diciembre 2026 (RF-22, RF-27)', 'HTTP 200 con filas por propiedad y totales', `HTTP ${repCons.status}, ${repCons.ms} ms, claves=${Object.keys(repCons.datos ?? {}).join('/')}`, repCons.status === 200)
const repFiltro = await pedir('GET', '/api/reportes/mensual?mes=2026-12&tipo_renta=temporal', { token: tProp })
registrar('Filtro por tipo de renta (RF-22)', 'HTTP 200', `HTTP ${repFiltro.status}, ${repFiltro.ms} ms`, repFiltro.status === 200)
const repPdf = await pedir('GET', `/api/reportes/mensual?mes=${MES}&propiedad_id=${propId}&formato=pdf`, { token: tProp })
writeFileSync(salida.replace(/\.json$/, '_reporte.pdf'), repPdf.buf)
registrar('Exportación PDF (RF-23)', 'HTTP 200, application/pdf con firma %PDF', `HTTP ${repPdf.status}, ${repPdf.tipo}, ${repPdf.buf.length} bytes`, repPdf.status === 200 && repPdf.buf.subarray(0, 4).toString('latin1') === '%PDF')
const repCsv = await pedir('GET', `/api/reportes/mensual?mes=${MES}&propiedad_id=${propId}&formato=csv`, { token: tProp })
writeFileSync(salida.replace(/\.json$/, '_reporte.csv'), repCsv.buf)
registrar('Exportación CSV (RF-33)', 'HTTP 200, text/csv con la utilidad 577.45', `HTTP ${repCsv.status}, ${repCsv.tipo}; ${repCsv.buf.toString('utf8').split('\n').slice(0, 2).join(' ⏎ ').slice(0, 200)}`, repCsv.status === 200 && repCsv.buf.toString('utf8').includes('577.45'))
const tiempos = []
for (let i = 0; i < 5; i++) { tiempos.push((await pedir('GET', '/api/propiedades', { token: tProp })).ms); tiempos.push((await pedir('GET', '/api/reportes/mensual?mes=2026-12', { token: tProp })).ms) }
registrar('Tiempo de respuesta de la API: 5 listados + 5 reportes (RNF-07, referencia local)', '≤ 3000 ms cada uno', `máx ${Math.max(...tiempos)} ms; tiempos: ${tiempos.join(', ')}`, Math.max(...tiempos) <= 3000)

writeFileSync(salida, JSON.stringify({ api: API, ejecutado: new Date().toISOString(), resultados }, null, 2))
const ok = resultados.filter((r) => r.ok).length
console.log(`\nTOTAL: ${ok}/${resultados.length} pasos con el resultado esperado`)
