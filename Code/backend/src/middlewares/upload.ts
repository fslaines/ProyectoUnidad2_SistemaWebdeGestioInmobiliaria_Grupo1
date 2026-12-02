import multer from 'multer'

// Valida extensión y MIME antes de recibir el archivo (RNF-09); el contenido
// (magic bytes %PDF) se valida después, en guardarPdf, con el buffer completo.
export const subirPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, archivo, cb) => {
    const extensionValida = archivo.originalname.toLowerCase().endsWith('.pdf')
    const mimeValido = archivo.mimetype === 'application/pdf'
    cb(null, extensionValida && mimeValido)
  },
})
