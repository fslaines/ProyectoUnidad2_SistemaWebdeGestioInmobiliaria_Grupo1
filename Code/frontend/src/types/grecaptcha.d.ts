export {}

interface GrecaptchaRenderOpciones {
  sitekey: string
  callback?: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
}

interface Grecaptcha {
  render: (contenedor: HTMLElement, opciones: GrecaptchaRenderOpciones) => number
  reset: (widgetId?: number) => void
  getResponse: (widgetId?: number) => string
  ready: (callback: () => void) => void
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha
  }
}
