import 'dotenv/config'
import { z } from 'zod'

const esquemaEnv = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatorio'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  JWT_EXPIRA_EN: z.string().default('8h'),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD debe tener al menos 8 caracteres'),
  PDFS_DIR: z.string().default('./data/pdfs'),
  // Clave de prueba pública de Google (siempre válida); reemplázala por la tuya antes
  // de publicar el proyecto: https://www.google.com/recaptcha/admin/create
  RECAPTCHA_SECRET_KEY: z.string().default('6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe'),
})

const resultado = esquemaEnv.safeParse(process.env)

if (!resultado.success) {
  console.error('Variables de entorno inválidas:', resultado.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = resultado.data
