import { readFile } from 'node:fs/promises'
import { pool, withTransaction } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { asegurarAccesoPropiedad, asegurarAccesoRegistro, asegurarPropiedadActiva, filtrarPorPropietario, propietarioDeSesion } from '../../utils/alcance.js'
import { asegurarPdfValido, guardarPdf, rutaCompleta } from '../../utils/archivosPdf.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { asegurarAdministradorDePropietario } from '../administradores/service.js'
import { calcularEstado } from './estado.js'
import { extraerDatos } from './extraccionPdf.js'
import type { CrearContratoInput, FiltrosContratoInput, LeerPdfInput } from './schemas.js'
import { compararConPdf, contieneFrase, contieneNombre, leerTextoPdf, soloPalabras } from './verificacionPdf.js'

// Contrato con su propiedad, dueño, inquilino y (en administración) la persona a cargo.
const SELECT_CONTRATO = `
  SELECT c.*, i.nombre AS inquilino_nombre, i.cedula AS inquilino_cedula, p.nombre AS propiedad_nombre,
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

/** Datos del contrato que se reconocen en el PDF, para completar el formulario. No guarda nada. */
export async function leerDatosPdf(archivo: Buffer, contexto: LeerPdfInput, usuario: UsuarioJwt) {
  asegurarPdfValido(archivo)
  const texto = await leerTextoPdf(archivo)
  if (texto === null) return { legible: false, datos: {} }

  const frase = ` ${soloPalabras(texto)} `
  const condiciones = ['p.activa']
  const valores: unknown[] = []
  filtrarPorPropietario(usuario, 'p.id', condiciones, valores)
  const { rows: propiedades } = await pool.query(
    `SELECT p.id, p.propietario_id, p.nombre, p.predio, p.ubicacion, p.estado FROM propiedad p WHERE ${condiciones.join(' AND ')}`,
    valores,
  )
  // La elegida vale si el PDF la menciona de cualquier forma; si no, se busca otra por predio y luego por nombre
  // (la ubicación no basta: la comparten los departamentos de un edificio).
  const elegida = propiedades.find((p) => p.id === contexto.propiedad_id)
  const mencionaElegida = elegida && [elegida.nombre, elegida.predio, elegida.ubicacion].some((dato) => contieneFrase(frase, dato))
  const candidatas = propiedades.filter((p) => p.estado !== 'libre')
  const porPredio = candidatas.filter((p) => soloPalabras(p.predio).length >= 4 && contieneFrase(frase, p.predio))
  const halladas = porPredio.length ? porPredio : candidatas.filter((p) => soloPalabras(p.nombre).length >= 6 && contieneFrase(frase, p.nombre))
  const propiedad = mencionaElegida ? elegida : halladas.length === 1 ? halladas[0] : undefined

  // El dueño no se propone como administrador: su nombre consta en todo contrato.
  const propietarioId = propietarioDeSesion(usuario) ?? (propiedad ?? elegida)?.propietario_id ?? contexto.propietario_id
  const { rows: administradores } = propietarioId
    ? await pool.query('SELECT id, nombre FROM administrador_propiedad WHERE propietario_id = $1 AND usuario_id IS NULL', [propietarioId])
    : { rows: [] }
  const palabras = new Set(frase.trim().split(' '))
  const mencionados = administradores.filter((a) => contieneNombre(palabras, a.nombre))

  return {
    legible: true,
    datos: {
      ...extraerDatos(texto),
      propiedad_id: propiedad?.id,
      administrador_propiedad_id: mencionados.length === 1 ? mencionados[0].id : undefined,
      administrador_nombre: mencionados.length === 1 ? mencionados[0].nombre : undefined,
    },
  }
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

/**
 * Corrige los datos de un contrato no terminado. La propiedad y el tipo no cambian (eso es otro contrato).
 * La comisión y el administrador alimentan la liquidación de los meses ya cobrados, incluso cerrados:
 * quedan fijos en cuanto el contrato tiene ingresos o informes, y sus fechas deben seguir cubriéndolos.
 */
export async function editarContrato(id: string, datos: CrearContratoInput, archivo: Buffer | null, usuario: UsuarioJwt) {
  await asegurarAccesoRegistro(usuario, 'contrato', id)
  const { rows: actuales } = await pool.query(
    `SELECT c.propiedad_id, c.tipo, c.estado, c.garantia, c.porcentaje_comision, c.administrador_propiedad_id, c.ruta_pdf,
            to_char(c.fecha_firma, 'YYYY-MM-DD') AS fecha_firma, to_char(c.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
            to_char(c.fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento,
            i.nombre AS inquilino_nombre, i.cedula AS inquilino_cedula
     FROM contrato c LEFT JOIN inquilino i ON i.id = c.inquilino_id WHERE c.id = $1`,
    [id],
  )
  const actual = actuales[0]
  if (!actual) throw new ErrorHttp(404, 'no_encontrado', 'Contrato no encontrado')
  if (datos.propiedad_id !== actual.propiedad_id) {
    const mensaje = 'La propiedad de un contrato no se puede cambiar: registra otro contrato.'
    throw new ErrorHttp(422, 'propiedad_fija', mensaje, { propiedad_id: mensaje })
  }
  if (datos.tipo !== actual.tipo) {
    const mensaje = 'El tipo de un contrato no se puede cambiar: termina este y registra otro.'
    throw new ErrorHttp(422, 'tipo_fijo', mensaje, { tipo: mensaje })
  }
  if (datos.inquilino_cedula && !datos.inquilino_nombre) {
    const mensaje = 'Escribe el nombre del inquilino al que pertenece esta cédula o RUC.'
    throw new ErrorHttp(422, 'inquilino_sin_nombre', mensaje, { inquilino_nombre: mensaje })
  }
  if (datos.administrador_propiedad_id && datos.administrador_propiedad_id !== actual.administrador_propiedad_id) {
    const propiedad = await asegurarAccesoPropiedad(usuario, actual.propiedad_id)
    await asegurarAdministradorDePropietario(datos.administrador_propiedad_id, propiedad.propietario_id)
  }

  if (archivo) asegurarPdfValido(archivo)
  // Cambios que no constan en el documento (p. ej. los días de aviso) no piden revisar el PDF otra vez.
  const cambiaLoFirmado =
    datos.fecha_firma !== actual.fecha_firma ||
    datos.fecha_inicio !== actual.fecha_inicio ||
    datos.fecha_vencimiento !== actual.fecha_vencimiento ||
    datos.garantia !== Number(actual.garantia) ||
    (datos.porcentaje_comision ?? null) !== (actual.porcentaje_comision === null ? null : Number(actual.porcentaje_comision)) ||
    (datos.administrador_propiedad_id ?? null) !== actual.administrador_propiedad_id ||
    (datos.inquilino_nombre ?? null) !== actual.inquilino_nombre ||
    (datos.inquilino_cedula ?? null) !== actual.inquilino_cedula
  if (archivo || cambiaLoFirmado) {
    // Si el PDF guardado ya no está en el disco se trata como ilegible: pide confirmación.
    const documento = archivo ?? (await readFile(rutaCompleta(actual.ruta_pdf)).catch(() => Buffer.alloc(0)))
    await verificarContraPdf(datos, documento)
  }

  await withTransaction(async (cliente) => {
    const { rows } = await cliente.query('SELECT estado, inquilino_id, porcentaje_comision, administrador_propiedad_id FROM contrato WHERE id = $1 FOR UPDATE', [id])
    const bloqueado = rows[0]
    if (bloqueado.estado === 'terminado') {
      throw new ErrorHttp(409, 'contrato_terminado', 'Un contrato terminado no se puede editar')
    }

    const { rows: usos } = await cliente.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE $2::date >= u.mes + INTERVAL '1 month' OR $3::date < u.mes)::int AS fuera
       FROM (SELECT date_trunc('month', fecha)::date AS mes FROM movimiento WHERE contrato_id = $1
             UNION ALL
             SELECT mes FROM informe_mensual WHERE contrato_id = $1) u`,
      [id, datos.fecha_inicio, datos.fecha_vencimiento],
    )
    if (usos[0].total > 0) {
      const fijos: Record<string, string> = {}
      const motivo = 'No se puede cambiar: el contrato ya tiene ingresos o informes registrados.'
      if (datos.porcentaje_comision !== undefined && datos.porcentaje_comision !== Number(bloqueado.porcentaje_comision)) {
        fijos.porcentaje_comision = motivo
      }
      // Un contrato antiguo sin administrador sí puede completarlo.
      if (bloqueado.administrador_propiedad_id && datos.administrador_propiedad_id !== bloqueado.administrador_propiedad_id) {
        fijos.administrador_propiedad_id = motivo
      }
      if (Object.keys(fijos).length) {
        throw new ErrorHttp(409, 'contrato_con_movimientos', 'La comisión y el administrador ya se usaron en liquidaciones: termina este contrato y registra otro.', fijos)
      }
    }
    if (usos[0].fuera > 0) {
      const mensaje = 'Con estas fechas quedarían fuera del contrato ingresos o informes ya registrados.'
      throw new ErrorHttp(409, 'fechas_con_movimientos', mensaje, { fecha_vencimiento: mensaje })
    }

    // Se corrige el inquilino del contrato; si otro contrato también lo usa, se crea uno aparte.
    let inquilinoId: string | null = null
    if (datos.inquilino_nombre && datos.tipo !== 'administracion') {
      const { rows: corregidos } = await cliente.query(
        `UPDATE inquilino SET nombre = $2, cedula = $3, telefono = COALESCE($4, telefono), email = COALESCE($5, email)
         WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM contrato WHERE inquilino_id = $1 AND id <> $6)
         RETURNING id`,
        [bloqueado.inquilino_id, datos.inquilino_nombre, datos.inquilino_cedula ?? null, datos.inquilino_telefono || null, datos.inquilino_email || null, id],
      )
      inquilinoId = corregidos[0]?.id ?? null
      if (!inquilinoId) {
        const { rows: nuevos } = await cliente.query(
          `INSERT INTO inquilino (nombre, cedula, telefono, email) VALUES ($1, $2, $3, $4) RETURNING id`,
          [datos.inquilino_nombre, datos.inquilino_cedula ?? null, datos.inquilino_telefono || null, datos.inquilino_email || null],
        )
        inquilinoId = nuevos[0].id
      }
    }

    const rutaPdf = archivo ? await guardarPdf(archivo) : null
    await cliente.query(
      `UPDATE contrato SET inquilino_id = $2, fecha_firma = $3, fecha_inicio = $4, fecha_vencimiento = $5, garantia = $6,
              porcentaje_comision = $7, dias_aviso = $8, administrador_propiedad_id = $9, ruta_pdf = COALESCE($10, ruta_pdf)
       WHERE id = $1`,
      [
        id,
        inquilinoId,
        datos.fecha_firma,
        datos.fecha_inicio,
        datos.fecha_vencimiento,
        datos.garantia,
        datos.porcentaje_comision ?? null,
        datos.dias_aviso ?? null,
        datos.administrador_propiedad_id ?? null,
        rutaPdf,
      ],
    )
  })

  return obtenerContrato(id, usuario)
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
