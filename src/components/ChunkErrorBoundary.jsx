import React from 'react';

export default class ChunkErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Handled gracefully in UI below without crashing the workspace
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container" style={{ padding: 28 }}>
          <div className="card stack" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center', gap: 12 }}>
            <h2 style={{ fontSize: '1.15rem' }}>Temporary Loading Hiccup</h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
              This section could not finish loading right now (often due to a brief network interruption or fresh app update). Your resume data is safe in your browser.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => this.setState({ hasError: false })}
              >
                Try Again
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
