import bcrypt from 'bcrypt'
import { env } from '../config/env.js'
import { pool, withTransaction } from '../db.js'

async function crearAdmin() {
  const { rows } = await pool.query(
    `SELECT 1 FROM usuario WHERE rol = 'administrador' AND activo = TRUE LIMIT 1`,
  )

  if (rows.length > 0) {
    console.log('Ya existe un administrador activo: no se crea otro.')
    await pool.end()
    return
  }

  const hash = await bcrypt.hash(env.ADMIN_PASSWORD, 10)

  const administrador = await withTransaction(async (cliente) => {
    const { rows: usuarios } = await cliente.query(
      `INSERT INTO usuario (nombre, email, password_hash, rol, activo)
       VALUES ($1, $2, $3, 'administrador', TRUE)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, nombre`,
      ['Administrador', env.ADMIN_EMAIL, hash],
    )
    if (!usuarios[0]) {
      throw new Error('El correo configurado ya pertenece a un usuario; no se creó el administrador')
    }

    const { rows: cuentas } = await cliente.query(
      `INSERT INTO cuenta (nombre, propietario_id)
       VALUES ($1, $2)
       RETURNING id`,
      [`Cartera de plataforma - ${usuarios[0].nombre}`.slice(0, 120), usuarios[0].id],
    )
    await cliente.query(
      'INSERT INTO usuario_cuenta (usuario_id, cuenta_id) VALUES ($1, $2)',
      [usuarios[0].id, cuentas[0].id],
    )
    return usuarios[0]
  })

  console.log(`Administrador y cartera de plataforma creados: ${env.ADMIN_EMAIL}`)
  await pool.end()
}

crearAdmin().catch((error) => {
  console.error('No se pudo crear el administrador:', error)
  process.exit(1)
})
