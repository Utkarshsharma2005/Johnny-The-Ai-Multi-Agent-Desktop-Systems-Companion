import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Johnny UI Error Caught by ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: 'fixed',
            inset: 20,
            zIndex: 99999,
            background: '#111113',
            border: '1px solid #FF453A',
            borderRadius: 12,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            color: '#F4F4F5',
            boxShadow: '0 8px 32px rgba(0,0,0,0.8)',
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'rgba(255, 69, 58, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={24} color="#FF453A" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px 0', color: '#F4F4F5' }}>
              Johnny Recovered From a UI Exception
            </h3>
            <p style={{ fontSize: 12, color: '#A1A1AA', margin: 0, maxWidth: 420 }}>
              The component tree caught an unexpected state without crashing the native window.
            </p>
            {this.state.error && (
              <pre
                style={{
                  marginTop: 12,
                  padding: 10,
                  borderRadius: 6,
                  background: '#0A0A0B',
                  border: '1px solid #26262A',
                  color: '#FF453A',
                  fontSize: 11,
                  fontFamily: 'monospace',
                  textAlign: 'left',
                  maxHeight: 120,
                  overflowY: 'auto',
                }}
              >
                {this.state.error.message}
              </pre>
            )}
          </div>
          <button
            onClick={this.handleReset}
            style={{
              padding: '8px 18px',
              borderRadius: 8,
              background: '#FFFFFF',
              color: '#0A0A0B',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={14} />
            <span>Reload Johnny Console</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
