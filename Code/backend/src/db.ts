import { Pool, type PoolClient } from 'pg'
import { env } from './config/env.js'

export const pool = new Pool({ connectionString: env.DATABASE_URL })

export async function withTransaction<T>(fn: (cliente: PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect()
  try {
    await cliente.query('BEGIN')
    const resultado = await fn(cliente)
    await cliente.query('COMMIT')
    return resultado
  } catch (error) {
    await cliente.query('ROLLBACK')
    throw error
  } finally {
    cliente.release()
  }
}
