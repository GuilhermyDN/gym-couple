import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '0 24px', flexDirection: 'column', gap: 16, textAlign: 'center',
      }}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%',
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24,
        }}>⚡</div>
        <div>
          <p style={{ fontFamily: 'Orbitron, sans-serif', color: '#f87171', fontSize: '0.9rem', fontWeight: 700, marginBottom: 8 }}>
            ALGO DEU ERRADO
          </p>
          <p style={{ color: '#6b7280', fontSize: '0.78rem', lineHeight: 1.5 }}>
            {this.state.error?.message || 'Erro inesperado. Tente recarregar.'}
          </p>
        </div>
        <button
          onClick={() => { this.setState({ error: null }); window.location.reload() }}
          style={{
            padding: '10px 24px', borderRadius: 12, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
            color: '#fff', fontFamily: 'Orbitron, sans-serif', fontSize: '0.78rem', fontWeight: 700,
          }}>
          RECARREGAR
        </button>
      </div>
    )
  }
}
