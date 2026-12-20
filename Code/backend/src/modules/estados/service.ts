import { pool } from '../../db.js'
import type { UsuarioJwt } from '../../middlewares/auth.js'
import { ErrorHttp } from '../../utils/ErrorHttp.js'
import type { Ambito, CrearEstadoInput, EditarEstadoInput } from './schemas.js'

// Tabla de catálogo y consulta de uso restringida a la cuenta actual.
const AMBITOS = {
  propiedad: {
    tabla: 'catalogo_estado_propiedad',
    uso: 'SELECT COUNT(*)::int FROM propiedad u WHERE u.estado = e.codigo AND u.cuenta_id = $1',
    nombre: 'propiedades',
  },
  bien: {
    tabla: 'catalogo_estado_bien',
    uso: `SELECT COUNT(*)::int FROM bien_inventario u
          JOIN propiedad p ON p.id = u.propiedad_id
          WHERE u.estado = e.codigo AND p.cuenta_id = $1`,
    nombre: 'bienes',
  },
} as const

export interface Estado {
  codigo: string
  etiqueta: string
  orden: number
  activo: boolean
  sistema: boolean
  en_uso: number | null
}

async function listarAmbito(ambito: Ambito, cuentaId: string | null) {
  const { tabla, uso } = AMBITOS[ambito]
  const enUso = cuentaId ? `(${uso})` : 'NULL::int'
  const { rows } = await pool.query(
    `SELECT e.codigo, e.etiqueta, e.orden, e.activo, e.sistema, ${enUso} AS en_uso
     FROM ${tabla} e
     ORDER BY e.orden, e.etiqueta`,
    cuentaId ? [cuentaId] : [],
  )
  return rows as Estado[]
}

export async function listarEstados(usuario: UsuarioJwt) {
  const [propiedad, bien] = await Promise.all([
    listarAmbito('propiedad', usuario.cuentaId),
    listarAmbito('bien', usuario.cuentaId),
  ])
  return { propiedad, bien }
}

// «En revisión» → «en_revision»: el código interno sale del nombre, sin tildes ni espacios.
function codigoDesdeEtiqueta(etiqueta: string) {
  return (
    etiqueta
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'estado'
  )
}

function errorDuplicado(error: unknown) {
  const { code } = error as { code?: string }
  if (code !== '23505') return error
  return new ErrorHttp(409, 'duplicado', 'Ya existe un estado con ese nombre', {
    etiqueta: 'Ya existe un estado con ese nombre: si está inactivo, actívalo en lugar de crear otro.',
  })
}

export async function crearEstado(ambito: Ambito, datos: CrearEstadoInput) {
  const { tabla } = AMBITOS[ambito]
  const base = codigoDesdeEtiqueta(datos.etiqueta)

  // Si el código ya existe (p. ej. «Dañado» y «Danado») se le agrega un número.
  const { rows: existentes } = await pool.query(`SELECT codigo FROM ${tabla} WHERE codigo LIKE $1`, [`${base}%`])
  const usados = new Set(existentes.map((fila) => fila.codigo as string))
  let codigo = base
  for (let n = 2; usados.has(codigo); n++) codigo = `${base.slice(0, 36)}_${n}`

  try {
    const { rows } = await pool.query(
      `INSERT INTO ${tabla} (codigo, etiqueta, orden)
       VALUES ($1, $2, (SELECT COALESCE(MAX(orden), 0) + 1 FROM ${tabla}))
       RETURNING codigo, etiqueta, orden, activo, sistema, 0 AS en_uso`,
      [codigo, datos.etiqueta],
    )
    return rows[0] as Estado
  } catch (error) {
    throw errorDuplicado(error)
  }
}

export async function editarEstado(ambito: Ambito, codigo: string, datos: EditarEstadoInput, usuario: UsuarioJwt) {
  const { tabla } = AMBITOS[ambito]
  const { rows: actuales } = await pool.query(`SELECT sistema FROM ${tabla} WHERE codigo = $1`, [codigo])
  if (!actuales[0]) throw new ErrorHttp(404, 'no_encontrado', 'Estado no encontrado')

  if (datos.activo === false && actuales[0].sistema) {
    throw new ErrorHttp(409, 'estado_del_sistema', 'Este estado lo usa el sistema: puedes cambiarle el nombre, pero no desactivarlo')
  }

  const sets: string[] = []
  const valores: unknown[] = []
  for (const [campo, valor] of Object.entries(datos)) {
    valores.push(valor)
    sets.push(`${campo} = $${valores.length}`)
  }
  valores.push(codigo)

  try {
    await pool.query(`UPDATE ${tabla} SET ${sets.join(', ')} WHERE codigo = $${valores.length}`, valores)
  } catch (error) {
    throw errorDuplicado(error)
  }
  const lista = await listarAmbito(ambito, usuario.cuentaId)
  return lista.find((estado) => estado.codigo === codigo)!
}

/** 422 si el estado no existe o está desactivado (un estado inactivo ya no se asigna a registros). */
export async function validarEstadoActivo(ambito: Ambito, codigo: string) {
  const { tabla } = AMBITOS[ambito]
  const { rows } = await pool.query(`SELECT activo FROM ${tabla} WHERE codigo = $1`, [codigo])
  if (!rows[0]?.activo) {
    const mensaje = rows[0] ? 'Ese estado está desactivado: elige otro de la lista' : 'El estado elegido no existe'
    throw new ErrorHttp(422, 'estado_invalido', mensaje, { estado: mensaje })
  }
}
