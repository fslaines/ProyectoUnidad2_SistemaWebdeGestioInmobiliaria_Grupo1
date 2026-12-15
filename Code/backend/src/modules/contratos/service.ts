import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { asegurarAccesoPropiedad, asegurarAccesoRegistro, asegurarPropiedadActiva, filtrarPorPropietario } from '../../utils/alcance.js'
import { asegurarPdfValido, guardarPdf, rutaCompleta } from '../../utils/archivosPdf.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { asegurarAdministradorDePropietario } from '../administradores/service.js'
import type { CrearContratoInput, FiltrosContratoInput } from './schemas.js'
import { compararConPdf, leerTextoPdf } from './verificacionPdf.js'

// Estado calculado al consultar (plan, Fase 2): terminado si se marcó a mano,
// vencido si hoy > fecha_vencimiento, vigente en otro caso. Nunca se escribe en la BD.
function calcularEstado(fila: { estado: string; fecha_vencimiento: string }) {
  if (fila.estado === 'terminado') return 'terminado' as const
  const hoy = new Date().toISOString().slice(0, 10)
  return fila.fecha_vencimiento < hoy ? ('vencido' as const) : ('vigente' as const)
}

// Contrato con su propiedad, dueño, inquilino y (en administración) la persona a cargo.
const SELECT_CONTRATO = `
  SELECT c.*, i.nombre AS inquilino_nombre, p.nombre AS propiedad_nombre,
         u.nombre AS propietario_nombre,
         COALESCE(ua.nombre, a.nombre) AS administrador_nombre,
         (a.usuario_id IS NOT NULL)    AS administrador_es_propietario
  FROM contrato c
  JOIN propiedad p ON p.id = c.propiedad_id
  JOIN usuario u ON u.id = p.propietario_id
  LEFT JOIN inquilino i ON i.id = c.inquilino_id
  LEFT JOIN administrador_propiedad a ON a.id = c.administrador_propiedad_id
  LEFT JOIN usuario ua ON ua.id = a.usuario_id`

/**
 * Reglas entre la propiedad y el tipo de contrato (se aplican al guardar, sin tocar contratos anteriores):
 * - una propiedad Libre no lleva contrato;
 * - la renta Tradicional no admite contrato de Administración;
 * - la Anticresis se define con el tipo de renta: renta «anticresis» ⇔ contrato «anticresis».
 */
function validarCompatibilidad(propiedad: { estado: string; tipo_renta: string | null }, tipo: string) {
  if (propiedad.estado === 'libre') {
    throw new ErrorHttp(422, 'propiedad_libre', 'La propiedad está libre: cambia su estado a «Rentada» o «Mantenimiento» antes de registrar un contrato', {
      propiedad_id: 'La propiedad está libre: cambia su estado antes de registrar un contrato.',
    })
  }
  if (propiedad.tipo_renta === 'tradicional' && tipo === 'administracion') {
    throw new ErrorHttp(422, 'tipo_incompatible', 'La renta tradicional no admite contratos de administración', {
      tipo: 'La renta tradicional no admite contratos de administración. Elige «Arrendamiento».',
    })
  }
  if (propiedad.tipo_renta === 'anticresis' && tipo !== 'anticresis') {
    throw new ErrorHttp(422, 'tipo_incompatible', 'Una propiedad en anticresis solo admite el contrato de anticresis', {
      tipo: 'Una propiedad en anticresis solo admite el contrato de anticresis.',
    })
  }
  if (tipo === 'anticresis' && propiedad.tipo_renta !== 'anticresis') {
    throw new ErrorHttp(422, 'tipo_incompatible', 'El contrato de anticresis requiere que el tipo de renta de la propiedad sea «Anticresis»', {
      tipo: 'La anticresis se registra eligiendo «Anticresis» como tipo de renta de la propiedad.',
    })
  }
}

export async function listarContratos(filtros: FiltrosContratoInput, usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []

  if (filtros.propiedad_id) {
    valores.push(filtros.propiedad_id)
    condiciones.push(`c.propiedad_id = $${valores.length}`)
  }
  filtrarPorPropietario(usuario, 'c.propiedad_id', condiciones, valores)
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''

  const { rows } = await pool.query(`${SELECT_CONTRATO} ${where} ORDER BY c.creado_en DESC`, valores)
  return rows.map((fila) => ({ ...fila, estado: calcularEstado(fila) }))
}

export async function obtenerContrato(id: string, usuario: UsuarioJwt) {
  await asegurarAccesoRegistro(usuario, 'contrato', id)
  const { rows } = await pool.query(`${SELECT_CONTRATO} WHERE c.id = $1`, [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return { ...rows[0], estado: calcularEstado(rows[0]) }
}

/**
 * Los datos del formulario deben aparecer en el contrato firmado. Si alguno no está, o el PDF no se puede
 * leer, no se guarda hasta que quien registra lo corrija o confirme que ya lo revisó.
 */
async function verificarContraPdf(datos: CrearContratoInput, archivo: Buffer) {
  if (datos.confirmar_diferencias) return

  const texto = await leerTextoPdf(archivo)
  if (texto === null) {
    const mensaje = 'No se pudo leer el texto del PDF (puede ser un escaneo): compara tú los datos con el documento y confírmalos.'
    throw new ErrorHttp(409, 'contrato_sin_verificar', mensaje, { pdf: mensaje })
  }

  const { rows } = await pool.query(
    `SELECT p.nombre, p.predio, p.ubicacion,
            (SELECT COALESCE(u.nombre, a.nombre) FROM administrador_propiedad a
             LEFT JOIN usuario u ON u.id = a.usuario_id WHERE a.id = $2) AS administrador_nombre
     FROM propiedad p WHERE p.id = $1`,
    [datos.propiedad_id, datos.administrador_propiedad_id ?? null],
  )
  const { administrador_nombre, ...propiedad } = rows[0]
  const diferencias = compararConPdf(texto, { ...datos, administrador_nombre: administrador_nombre ?? undefined, propiedad })
  if (!diferencias.length) return

  const lista = diferencias.map((d) => `${d.etiqueta.toLowerCase()} (${d.valor})`).join('; ')
  throw new ErrorHttp(
    409,
    'contrato_sin_verificar',
    `Estos datos no aparecen en el PDF: ${lista}. Corrígelos o confirma que son correctos.`,
    Object.fromEntries(diferencias.map((d) => [d.campo, `No encontramos «${d.valor}» en el PDF del contrato.`])),
  )
}

export async function crearContrato(datos: CrearContratoInput, archivo: Buffer, usuario: UsuarioJwt) {
  // Todo lo que puede rechazarse se valida antes de escribir el PDF.
  const propiedad = await asegurarPropiedadActiva(usuario, datos.propiedad_id)
  validarCompatibilidad(propiedad, datos.tipo)
  if (datos.tipo === 'administracion' && datos.administrador_propiedad_id) {
    await asegurarAdministradorDePropietario(datos.administrador_propiedad_id, propiedad.propietario_id)
  }

  asegurarPdfValido(archivo)
  await verificarContraPdf(datos, archivo)

  const rutaPdf = await guardarPdf(archivo)

  return withTransaction(async (cliente) => {
    let inquilinoId: string | null = null

    if (datos.inquilino_nombre && datos.tipo !== 'administracion') {
      const { rows } = await cliente.query(
        `INSERT INTO inquilino (nombre, cedula, telefono, email) VALUES ($1, $2, $3, $4) RETURNING id`,
        [datos.inquilino_nombre, datos.inquilino_cedula ?? null, datos.inquilino_telefono ?? null, datos.inquilino_email || null],
      )
      inquilinoId = rows[0].id
    }

    const { rows } = await cliente.query(
      `INSERT INTO contrato
         (propiedad_id, inquilino_id, tipo, fecha_firma, fecha_inicio, fecha_vencimiento, garantia,
          porcentaje_comision, dias_aviso, ruta_pdf, subido_por, administrador_propiedad_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        datos.propiedad_id,
        inquilinoId,
        datos.tipo,
        datos.fecha_firma,
        datos.fecha_inicio,
        datos.fecha_vencimiento,
        datos.garantia,
        // 0 se guarda como 0; solo «sin dato» queda NULL.
        datos.porcentaje_comision ?? null,
        datos.dias_aviso ?? null,
        rutaPdf,
        usuario.id,
        datos.administrador_propiedad_id ?? null,
      ],
    )

    return { ...rows[0], estado: calcularEstado(rows[0]) }
  })
}

export async function terminarContrato(id: string, usuario: UsuarioJwt) {
  await asegurarAccesoRegistro(usuario, 'contrato', id)
  const { rows } = await pool.query(`UPDATE contrato SET estado = 'terminado' WHERE id = $1 RETURNING *`, [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return { ...rows[0], estado: 'terminado' as const }
}

export async function obtenerRutaPdfContrato(id: string, usuario: UsuarioJwt) {
  await asegurarAccesoRegistro(usuario, 'contrato', id)
  const { rows } = await pool.query('SELECT ruta_pdf FROM contrato WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  return rutaCompleta(rows[0].ruta_pdf)
}

export async function listarAlertasContratos(usuario: UsuarioJwt) {
  const condiciones = [
    `c.estado <> 'terminado'`,
    'c.dias_aviso IS NOT NULL',
    '(c.fecha_vencimiento - c.dias_aviso) <= CURRENT_DATE',
  ]
  const valores: unknown[] = []
  filtrarPorPropietario(usuario, 'c.propiedad_id', condiciones, valores)

  const { rows } = await pool.query(
    `SELECT c.*, p.nombre AS propiedad_nombre
     FROM contrato c
     JOIN propiedad p ON p.id = c.propiedad_id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY c.fecha_vencimiento ASC`,
    valores,
  )
  return rows.map((fila) => ({ ...fila, estado: calcularEstado(fila) }))
}
