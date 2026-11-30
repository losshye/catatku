import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error state is rendered via the fallback UI below
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4 text-[var(--text)]">
          <div
            role="alert"
            className="card-elevated w-full max-w-sm space-y-4 rounded-2xl p-5 text-center"
          >
            <div className="space-y-1">
              <h1 className="text-base font-semibold">Tampilan mengalami kendala</h1>
              <p className="text-xs text-[var(--text-muted)]">
                Data lokal kamu tetap aman. Coba buka ulang atau muat ulang aplikasi.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="pressable card-surface min-h-[44px] w-full rounded-xl px-4 text-sm font-medium text-[var(--text)]"
              >
                Muat Ulang Aplikasi
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
