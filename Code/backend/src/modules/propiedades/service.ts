import { pool, withTransaction } from '../../db.js'
import { aIso } from '../contratos/estado.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { asegurarAccesoPropiedad, filtrarPorPropietario, propietarioDeSesion } from '../../utils/alcance.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import { validarEstadoActivo } from '../estados/service.js'
import type {
  CambiarModalidadInput,
  CrearPropiedadInput,
  EditarPropiedadInput,
  FiltrosPropiedadInput,
} from './schemas.js'

// Propiedad + su dueño + quién la administra hoy (contrato de administración no terminado ni vencido).
const SELECT_PROPIEDAD = `
  SELECT p.*, u.nombre AS propietario_nombre,
         adm.administrador_nombre, adm.administrador_es_propietario
  FROM propiedad p
  JOIN usuario u ON u.id = p.propietario_id
  LEFT JOIN LATERAL (
    SELECT COALESCE(ua.nombre, a.nombre) AS administrador_nombre,
           (a.usuario_id IS NOT NULL)    AS administrador_es_propietario
    FROM contrato c
    JOIN administrador_propiedad a ON a.id = c.administrador_propiedad_id
    LEFT JOIN usuario ua ON ua.id = a.usuario_id
    WHERE c.propiedad_id = p.id
      AND c.tipo = 'administracion'
      AND c.estado <> 'terminado'
      AND c.fecha_vencimiento >= CURRENT_DATE
    ORDER BY c.fecha_inicio DESC
    LIMIT 1
  ) adm ON TRUE`

// Varios propietarios: el propietario registra a su nombre; el administrador del sistema elige el dueño.
async function resolverPropietario(datos: { propietario_id?: string }, usuario: UsuarioJwt) {
  const propio = propietarioDeSesion(usuario)
  if (propio) {
    if (datos.propietario_id && datos.propietario_id !== propio) {
      throw new ErrorHttp(403, 'propietario_ajeno', 'Solo puedes registrar propiedades a tu nombre', {
        propietario_id: 'Solo puedes registrar propiedades a tu nombre',
      })
    }
    return propio
  }

  if (!datos.propietario_id) {
    throw new ErrorHttp(400, 'datos_invalidos', 'Indica a qué propietario pertenece el inmueble', {
      propietario_id: 'Selecciona a qué propietario pertenece el inmueble',
    })
  }
  const { rows } = await pool.query(
    `SELECT id FROM usuario WHERE id = $1 AND rol = 'propietario' AND activo = TRUE`,
    [datos.propietario_id],
  )
  if (!rows[0]) {
    throw new ErrorHttp(422, 'propietario_invalido', 'El propietario elegido no existe o está inactivo', {
      propietario_id: 'El propietario elegido no existe o está inactivo. Elige otro de la lista.',
    })
  }
  return rows[0].id as string
}

function errorNombreRepetido(error: unknown) {
  const { code, constraint } = error as { code?: string; constraint?: string }
  if (code !== '23505') return error
  if (constraint === 'uq_propiedad_nombre') {
    return new ErrorHttp(409, 'duplicado', 'Ya existe una propiedad con ese nombre', {
      nombre: 'Ya existe una propiedad con este nombre: usa otro, por ejemplo añadiendo el número o el sector.',
    })
  }
  if (constraint === 'uq_propiedad_predio') {
    return new ErrorHttp(409, 'duplicado', 'Ya existe una propiedad con ese número de predio', {
      predio: 'Ese número de predio ya está registrado en otra propiedad: revisa que no la estés creando dos veces.',
    })
  }
  return error
}

// El estado debe existir en el catálogo y estar activo (los inactivos ya no se asignan).
const validarEstado = (estado: string) => validarEstadoActivo('propiedad', estado)

export async function listarPropietarios(usuario: UsuarioJwt) {
  const propio = propietarioDeSesion(usuario)
  const { rows } = await pool.query(
    `SELECT id, nombre FROM usuario
     WHERE rol = 'propietario' AND activo = TRUE ${propio ? 'AND id = $1' : ''}
     ORDER BY nombre ASC`,
    propio ? [propio] : [],
  )
  return rows as { id: string; nombre: string }[]
}

export async function listarPropiedades(filtros: FiltrosPropiedadInput, usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []

  if (filtros.tipo_renta) {
    valores.push(filtros.tipo_renta)
    condiciones.push(`p.tipo_renta = $${valores.length}`)
  }
  if (filtros.estado) {
    valores.push(filtros.estado)
    condiciones.push(`p.estado = $${valores.length}`)
  }
  if (filtros.activa) {
    valores.push(filtros.activa === 'true')
    condiciones.push(`p.activa = $${valores.length}`)
  }
  filtrarPorPropietario(usuario, 'p.id', condiciones, valores)

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  const { rows } = await pool.query(`${SELECT_PROPIEDAD} ${where} ORDER BY p.creado_en DESC`, valores)
  return rows
}

// Lo que necesitan los selectores de los demás módulos (también para roles que no administran
// propiedades, p. ej. asistente). Estado, renta y dueño sirven para validar el contrato en el cliente.
export async function listarOpcionesPropiedades(usuario: UsuarioJwt) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  filtrarPorPropietario(usuario, 'p.id', condiciones, valores)
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  const { rows } = await pool.query(
    `SELECT p.id, p.predio, p.nombre, p.estado, p.tipo_renta, p.propietario_id, p.activa
     FROM propiedad p ${where} ORDER BY p.nombre ASC`,
    valores,
  )
  return rows as {
    id: string
    predio: string
    nombre: string
    estado: string
    tipo_renta: string | null
    propietario_id: string
    activa: boolean
  }[]
}

export async function obtenerPropiedad(id: string, usuario: UsuarioJwt) {
  await asegurarAccesoPropiedad(usuario, id)
  const { rows } = await pool.query(`${SELECT_PROPIEDAD} WHERE p.id = $1`, [id])
  return rows[0]
}

export async function crearPropiedad(datos: CrearPropiedadInput, usuario: UsuarioJwt) {
  const propietarioId = await resolverPropietario(datos, usuario)
  await validarEstado(datos.estado)

  return withTransaction(async (cliente) => {
    const { rows } = await cliente.query(
      `INSERT INTO propiedad (propietario_id, predio, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura, tipo_renta, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        propietarioId,
        datos.predio,
        datos.nombre,
        datos.ubicacion,
        datos.clasificacion,
        datos.metros_cuadrados,
        datos.infraestructura ?? null,
        datos.tipo_renta ?? null,
        datos.estado,
      ],
    )
    const propiedad = rows[0]

    // Primer período de modalidad (RN-15 / historial_modalidad), tarea 2.1.
    if (propiedad.tipo_renta) {
      await cliente.query(
        `INSERT INTO historial_modalidad (propiedad_id, tipo_renta, desde) VALUES ($1, $2, (NOW() AT TIME ZONE 'America/Guayaquil')::date)`,
        [propiedad.id, propiedad.tipo_renta],
      )
    }

    return propiedad
  }).catch((error) => {
    throw errorNombreRepetido(error)
  })
}

export async function editarPropiedad(id: string, datos: EditarPropiedadInput, usuario: UsuarioJwt) {
  const actual = await asegurarAccesoPropiedad(usuario, id)
  if (datos.estado && datos.estado !== actual.estado) await validarEstado(datos.estado)

  const { propietario_id: solicitado, ...campos } = datos
  const nuevoPropietario =
    solicitado && solicitado !== actual.propietario_id ? await resolverPropietario(datos, usuario) : null

  const sets: string[] = []
  const valores: unknown[] = []
  for (const [campo, valor] of Object.entries(nuevoPropietario ? { ...campos, propietario_id: nuevoPropietario } : campos)) {
    valores.push(valor)
    sets.push(`${campo} = $${valores.length}`)
  }
  if (!sets.length) return obtenerPropiedad(id, usuario)
  valores.push(id)

  return withTransaction(async (cliente) => {
    if (nuevoPropietario) {
      // El bloqueo impide que se registre historial mientras se cambia de dueño.
      await cliente.query('SELECT id FROM propiedad WHERE id = $1 FOR UPDATE', [id])
      const { rows: historial } = await cliente.query(
        `SELECT 1 FROM contrato WHERE propiedad_id = $1
         UNION ALL SELECT 1 FROM movimiento WHERE propiedad_id = $1
         UNION ALL SELECT 1 FROM informe_mensual WHERE propiedad_id = $1
         UNION ALL SELECT 1 FROM novedad_mensual WHERE propiedad_id = $1
         UNION ALL SELECT 1 FROM cierre_mes WHERE propiedad_id = $1
         LIMIT 1`,
        [id],
      )
      if (historial.length) {
        const mensaje = 'No se puede cambiar el propietario: la propiedad ya tiene contratos, movimientos o informes'
        throw new ErrorHttp(409, 'propiedad_con_historial', mensaje, { propietario_id: mensaje })
      }
    }
    const { rows } = await cliente.query(
      `UPDATE propiedad SET ${sets.join(', ')} WHERE id = $${valores.length} RETURNING *`,
      valores,
    )
    if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')
    return rows[0]
  }).catch((error) => {
    throw errorNombreRepetido(error)
  })
}

export async function obtenerHistorialModalidad(propiedadId: string, usuario: UsuarioJwt) {
  await asegurarAccesoPropiedad(usuario, propiedadId)
  const { rows } = await pool.query(
    `SELECT * FROM historial_modalidad WHERE propiedad_id = $1 ORDER BY desde DESC`,
    [propiedadId],
  )
  return rows
}

export async function cambiarModalidad(propiedadId: string, datos: CambiarModalidadInput, usuario: UsuarioJwt) {
  await asegurarAccesoPropiedad(usuario, propiedadId)

  return withTransaction(async (cliente) => {
    const { rows: propiedadRows } = await cliente.query('SELECT id FROM propiedad WHERE id = $1 FOR UPDATE', [
      propiedadId,
    ])
    if (!propiedadRows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')

    const { rows: vigenteRows } = await cliente.query(
      `SELECT * FROM historial_modalidad WHERE propiedad_id = $1 AND hasta IS NULL`,
      [propiedadId],
    )
    const vigente = vigenteRows[0]

    // pg entrega DATE como objeto Date: sin pasarlo a texto la comparación nunca se cumple.
    if (vigente && datos.desde <= aIso(vigente.desde)) {
      const inicio = aIso(vigente.desde).split('-').reverse().join('/')
      throw new ErrorHttp(409, 'fecha_invalida', `La fecha debe ser posterior al ${inicio}, cuando empezó la modalidad actual`)
    }

    if (vigente) {
      await cliente.query(
        `UPDATE historial_modalidad SET hasta = ($1::date - INTERVAL '1 day')::date WHERE id = $2`,
        [datos.desde, vigente.id],
      )
    }

    await cliente.query(`INSERT INTO historial_modalidad (propiedad_id, tipo_renta, desde) VALUES ($1, $2, $3)`, [
      propiedadId,
      datos.tipo_renta,
      datos.desde,
    ])

    const { rows } = await cliente.query(`UPDATE propiedad SET tipo_renta = $1 WHERE id = $2 RETURNING *`, [
      datos.tipo_renta,
      propiedadId,
    ])

    return rows[0]
  })
}
