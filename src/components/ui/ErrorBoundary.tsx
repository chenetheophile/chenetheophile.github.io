import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary — capture les exceptions React non gérées et affiche
 * un message lisible au lieu d'un écran blanc.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div
          role="alert"
          style={{
            padding: '24px 16px',
            margin: '16px',
            background: '#fff0f0',
            border: '1px solid #e5484d',
            borderRadius: '12px',
            color: '#2d2a32',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <strong style={{ display: 'block', marginBottom: '8px' }}>
            Une erreur est survenue
          </strong>
          <code style={{ fontSize: '0.8rem', color: '#8a8494', wordBreak: 'break-word' }}>
            {this.state.error?.message ?? 'Erreur inconnue'}
          </code>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              marginTop: '16px',
              display: 'block',
              padding: '8px 16px',
              background: '#e5484d',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            Réessayer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
