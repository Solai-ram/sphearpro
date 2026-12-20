import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Check, Copy, Home, RotateCcw } from 'lucide-react';

type Props = { children: ReactNode };
type State = { error: Error | null; copied: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, copied: false };

  static getDerivedStateFromError(error: Error): State {
    return { error, copied: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SPHEAR render error', error, info.componentStack);
  }

  handleCopy = () => {
    const text = `${this.state.error?.name || 'Error'}: ${this.state.error?.message || ''}`;
    navigator.clipboard?.writeText(text).then(() => {
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 2000);
    }).catch(() => undefined);
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ background: 'var(--app-bg)', color: 'var(--text)' }}
      >
        <div
          className="max-w-md w-full rounded-2xl border p-6 space-y-4 ui-scale-in"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div className="flex items-start gap-3">
            <span
              className="h-10 w-10 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Something unexpected happened
              </h1>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                This screen hit an error. Your saved clinic records are safe. Try reloading this page or return to the dashboard.
              </p>
            </div>
          </div>

          <div
            className="rounded-lg border px-3 py-2 text-xs font-mono break-words"
            style={{
              background: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--danger-text)',
            }}
          >
            {this.state.error.message || 'Unknown rendering error'}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleCopy}
              className="btn-ghost text-xs px-2.5"
            >
              {this.state.copied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
              {this.state.copied ? 'Copied' : 'Copy error'}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => {
                  this.setState({ error: null, copied: false });
                  window.location.assign('/dashboard');
                }}
              >
                <Home className="w-4 h-4 mr-1.5" />
                Dashboard
              </button>
              <button
                type="button"
                className="btn-primary text-sm"
                onClick={() => {
                  this.setState({ error: null, copied: false });
                  window.location.reload();
                }}
              >
                <RotateCcw className="w-4 h-4 mr-1.5" />
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
