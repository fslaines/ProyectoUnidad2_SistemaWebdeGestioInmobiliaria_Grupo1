import bcrypt from 'bcrypt'
import { env } from '../config/env.js'
import { pool } from '../db.js'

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

  await pool.query(
    `INSERT INTO usuario (nombre, email, password_hash, rol, activo)
     VALUES ($1, $2, $3, 'administrador', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    ['Administrador', env.ADMIN_EMAIL, hash],
  )

  console.log(`Administrador creado: ${env.ADMIN_EMAIL}`)
  await pool.end()
}

crearAdmin().catch((error) => {
  console.error('No se pudo crear el administrador:', error)
  process.exit(1)
})
