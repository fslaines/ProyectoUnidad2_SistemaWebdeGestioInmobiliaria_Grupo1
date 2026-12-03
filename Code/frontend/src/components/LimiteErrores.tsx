import { Component, type ReactNode } from 'react'

interface Estado {
  error: Error | null
}

// Si una pantalla falla al renderizar, el menú sigue disponible y se ofrece reintentar.
export class LimiteErrores extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { error: null }

  static getDerivedStateFromError(error: Error): Estado {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('Error al mostrar la pantalla:', error)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="estado estado--error" role="alert">
        <strong>Esta pantalla no se pudo mostrar</strong>
        <p>Ocurrió un error inesperado con los datos recibidos. Puedes reintentar o elegir otro módulo del menú.</p>
        <button type="button" onClick={() => this.setState({ error: null })}>
          Reintentar
        </button>
      </div>
    )
  }
}
