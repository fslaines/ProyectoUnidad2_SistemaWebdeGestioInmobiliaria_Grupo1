interface ImportMetaEnv {
  // Clave de sitio pública de reCAPTCHA para el entorno que se compila (no es un secreto).
  readonly VITE_RECAPTCHA_SITE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
