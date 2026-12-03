import { pool, withTransaction } from '../../db.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type {
  CambiarModalidadInput,
  CrearPropiedadInput,
  EditarPropiedadInput,
  FiltrosPropiedadInput,
} from './schemas.js'

async function obtenerPropietarioUnico() {
  // RN-23: existe un único propietario en el sistema.
  const { rows } = await pool.query(
    `SELECT id FROM usuario WHERE rol = 'propietario' AND activo = TRUE ORDER BY creado_en ASC LIMIT 1`,
  )
  if (!rows[0]) throw new ErrorHttp(422, 'sin_propietario', 'No existe un propietario activo en el sistema')
  return rows[0].id as string
}

export async function listarPropiedades(filtros: FiltrosPropiedadInput) {
  const condiciones: string[] = []
  const valores: unknown[] = []
  let i = 1

  if (filtros.tipo_renta) {
    condiciones.push(`tipo_renta = $${i++}`)
    valores.push(filtros.tipo_renta)
  }
  if (filtros.estado) {
    condiciones.push(`estado = $${i++}`)
    valores.push(filtros.estado)
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  const { rows } = await pool.query(`SELECT * FROM propiedad ${where} ORDER BY creado_en DESC`, valores)
  return rows
}

// Solo id y nombre: lo que necesitan los selectores de movimientos, reportes, cierre e informes
// para roles que operan sobre las propiedades sin administrarlas (p. ej. asistente).
export async function listarOpcionesPropiedades() {
  const { rows } = await pool.query('SELECT id, nombre FROM propiedad ORDER BY nombre ASC')
  return rows as { id: string; nombre: string }[]
}

export async function obtenerPropiedad(id: string) {
  const { rows } = await pool.query('SELECT * FROM propiedad WHERE id = $1', [id])
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')
  return rows[0]
}

export async function crearPropiedad(datos: CrearPropiedadInput) {
  const propietarioId = await obtenerPropietarioUnico()

  return withTransaction(async (cliente) => {
    const { rows } = await cliente.query(
      `INSERT INTO propiedad (propietario_id, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura, tipo_renta, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        propietarioId,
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
        `INSERT INTO historial_modalidad (propiedad_id, tipo_renta, desde) VALUES ($1, $2, CURRENT_DATE)`,
        [propiedad.id, propiedad.tipo_renta],
      )
    }

    return propiedad
  })
}

export async function editarPropiedad(id: string, datos: EditarPropiedadInput) {
  const sets: string[] = []
  const valores: unknown[] = []
  let i = 1

  for (const [campo, valor] of Object.entries(datos)) {
    sets.push(`${campo} = $${i++}`)
    valores.push(valor)
  }

  valores.push(id)
  const { rows } = await pool.query(`UPDATE propiedad SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`, valores)
  if (!rows[0]) throw new ErrorHttp(404, 'no_encontrado', 'Propiedad no encontrada')
  return rows[0]
}

export async function obtenerHistorialModalidad(propiedadId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM historial_modalidad WHERE propiedad_id = $1 ORDER BY desde DESC`,
    [propiedadId],
  )
  return rows
}

export async function cambiarModalidad(propiedadId: string, datos: CambiarModalidadInput) {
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

    if (vigente && datos.desde <= vigente.desde) {
      throw new ErrorHttp(409, 'fecha_invalida', 'La fecha debe ser posterior al inicio del período vigente')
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
