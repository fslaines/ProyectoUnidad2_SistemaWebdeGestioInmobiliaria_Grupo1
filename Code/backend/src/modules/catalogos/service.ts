import { pool } from '../../db.js'

export async function obtenerCatalogos() {
  const [clasificacion, tipoRenta, tipoContrato, estadoBien, categoriaMovimiento, tipoNovedad, estadoPropiedad] = await Promise.all([
    pool.query('SELECT codigo, etiqueta FROM catalogo_clasificacion ORDER BY orden'),
    pool.query('SELECT codigo, etiqueta FROM catalogo_tipo_renta ORDER BY orden'),
    pool.query('SELECT codigo, etiqueta FROM catalogo_tipo_contrato ORDER BY orden'),
    // Los estados traen «activo»: los formularios solo ofrecen los activos (más el valor actual al editar).
    pool.query('SELECT codigo, etiqueta, activo FROM catalogo_estado_bien ORDER BY orden'),
    pool.query('SELECT codigo, etiqueta, tipo, es_alquiler FROM catalogo_categoria_movimiento ORDER BY orden'),
    pool.query('SELECT codigo, etiqueta FROM catalogo_tipo_novedad ORDER BY orden'),
    pool.query('SELECT codigo, etiqueta, activo FROM catalogo_estado_propiedad ORDER BY orden'),
  ])

  return {
    clasificacion: clasificacion.rows,
    tipoRenta: tipoRenta.rows,
    tipoContrato: tipoContrato.rows,
    estadoBien: estadoBien.rows,
    categoriaMovimiento: categoriaMovimiento.rows,
    tipoNovedad: tipoNovedad.rows,
    estadoPropiedad: estadoPropiedad.rows,
  }
}
