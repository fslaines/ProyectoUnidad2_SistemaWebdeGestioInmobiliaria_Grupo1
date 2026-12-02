import { app } from './app.js'
import { env } from './config/env.js'
import { asegurarCarpetaPdfs } from './utils/archivosPdf.js'

await asegurarCarpetaPdfs()

app.listen(env.PORT, () => {
  console.log(`API escuchando en http://localhost:${env.PORT}`)
})
