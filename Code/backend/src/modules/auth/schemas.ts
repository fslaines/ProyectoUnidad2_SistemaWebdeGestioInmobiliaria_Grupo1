import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('El correo no es válido'),
  clave: z.string().min(1, 'La clave es obligatoria'),
  captcha: z.string().min(1, 'Completa el captcha'),
})

export type LoginInput = z.infer<typeof loginSchema>
