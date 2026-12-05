import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.'
    };
  }

  componentDidCatch(error, info) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.href = '/';
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#0a0b10',
          color: '#f8f9fa',
          fontFamily: 'var(--font-sans, system-ui, sans-serif)'
        }}
      >
        <div
          style={{
            maxWidth: '380px',
            width: '100%',
            padding: '32px 24px',
            borderRadius: '22px',
            background: 'linear-gradient(150deg, rgba(22, 24, 38, 0.96), rgba(10, 11, 18, 0.99))',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
            textAlign: 'center'
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              margin: '0 auto 16px',
              borderRadius: '50%',
              background: 'rgba(255, 0, 127, 0.12)',
              border: '1px solid rgba(255, 0, 127, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ff007f'
            }}
          >
            <AlertTriangle size={26} />
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: '800' }}>
            Something went wrong
          </h2>
          <p style={{ margin: '0 0 22px', fontSize: '13px', color: '#9ea5c0', lineHeight: 1.5 }}>
            {this.state.errorMessage}
          </p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={this.handleGoHome}
              style={{
                flex: 1,
                padding: '11px 14px',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <Home size={15} />
              Home
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                flex: 1,
                padding: '11px 14px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #ff007f, #9d4edd)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <RotateCcw size={15} />
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
