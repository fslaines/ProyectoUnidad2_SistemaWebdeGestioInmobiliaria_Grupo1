import express from 'express'
import { pool } from './db.js'
import { manejadorErrores, noEncontrado } from './middlewares/errores.js'
import { requireAuth } from './middlewares/auth.js'
import { requireCuenta } from './middlewares/permiso.js'
import { rutasAdministradores } from './modules/administradores/routes.js'
import { rutasAuth } from './modules/auth/routes.js'
import { rutasCatalogos } from './modules/catalogos/routes.js'
import { rutasCuentas } from './modules/cuentas/routes.js'
import { rutasCierre } from './modules/cierre/routes.js'
import { rutasEstados } from './modules/estados/routes.js'
import { rutasAlertas, rutasContratos } from './modules/contratos/routes.js'
import { rutasInformes } from './modules/informes/routes.js'
import { rutasInventario } from './modules/inventario/routes.js'
import { rutasMovimientos } from './modules/movimientos/routes.js'
import { rutasNovedades } from './modules/novedades/routes.js'
import { rutasPropiedades } from './modules/propiedades/routes.js'
import { rutasReportes } from './modules/reportes/routes.js'
import { rutasRoles } from './modules/roles/routes.js'
import { rutasUsuarios } from './modules/usuarios/routes.js'

export const app = express()

app.use(express.json())

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
})

app.get('/api/salud', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true, db: 'conectada' })
  } catch {
    res.status(503).json({ ok: false, db: 'desconectada' })
  }
})

app.use('/api/auth', rutasAuth)
app.use(
  [
    '/api/propiedades',
    '/api/administradores',
    '/api/contratos',
    '/api/alertas',
    '/api/inventario',
    '/api/movimientos',
    '/api/informes',
    '/api/novedades',
    '/api/reportes',
    '/api/cierre',
  ],
  requireAuth,
  requireCuenta(),
)
app.use('/api/cuentas', rutasCuentas)
app.use('/api/usuarios', rutasUsuarios)
app.use('/api/roles', rutasRoles)
app.use('/api/catalogos', rutasCatalogos)
app.use('/api/estados', rutasEstados)
app.use('/api/propiedades', rutasPropiedades)
app.use('/api/contratos', rutasContratos)
app.use('/api/administradores', rutasAdministradores)
app.use('/api/inventario', rutasInventario)
app.use('/api/movimientos', rutasMovimientos)
app.use('/api/informes', rutasInformes)
app.use('/api/novedades', rutasNovedades)
app.use('/api/reportes', rutasReportes)
app.use('/api/cierre', rutasCierre)
app.use('/api/alertas', rutasAlertas)

app.use('/api', noEncontrado)
app.use(manejadorErrores)
