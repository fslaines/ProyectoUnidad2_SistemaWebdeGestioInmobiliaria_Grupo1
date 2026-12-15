import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/dm-sans'
import './index.css'
import './styles/tokens.css'
import './styles/app.css'
import './styles/maqueta.css'
import App from './App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'

// Si el navegador restaura la página desde su caché (botón atrás), se recarga
// para que la guardia de rutas vuelva a revisar la sesión (tarea 1.9).
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) {
    location.reload()
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
