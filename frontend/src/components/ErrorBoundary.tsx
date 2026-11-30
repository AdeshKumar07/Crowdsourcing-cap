import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Intentionally avoid exposing internal stack traces to end users.
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="gov-section">
          <div className="notice error">
            <strong>Something went wrong while rendering this view.</strong>
            <p className="muted">Please refresh or return to the main feed.</p>
            <button type="button" className="action-btn" onClick={() => this.setState({ hasError: false })}>
              Retry view
            </button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}
