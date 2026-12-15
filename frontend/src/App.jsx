import { useEffect, useState } from 'react';
import { fetchBackendHealth } from './services/api';
import './App.css';

function App() {
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    fetchBackendHealth(controller.signal)
      .then((data) => {
        setHealth(data);
        setErrorMessage('');
        setStatus('connected');
      })
      .catch((error) => {
        if (error.name === 'AbortError') {
          return;
        }
        setHealth(null);
        setErrorMessage(error.message || 'Failed to check backend health.');
        setStatus('error');
      });

    return () => controller.abort();
  }, []);

  async function handleRecheck() {
    setStatus('loading');
    setErrorMessage('');

    try {
      const data = await fetchBackendHealth();
      setHealth(data);
      setStatus('connected');
    } catch (error) {
      setHealth(null);
      setErrorMessage(error.message || 'Failed to check backend health.');
      setStatus('error');
    }
  }

  return (
    <main className="app-shell">
      <header className="hero-header">
        <span className="badge">Milestone 1 • Environment &amp; API Setup</span>
        <h1>ColdChain Guardian</h1>
        <p className="subtitle">
          Pharmaceutical cold-chain shipment monitoring platform — verifying
          React + Vite frontend and Express backend connectivity.
        </p>
      </header>

      <section className="status-card" aria-live="polite">
        <div className="status-row">
          <h2>Backend Health Check</h2>
          <span className={`pill pill-${status}`}>
            {status === 'loading' && 'Checking...'}
            {status === 'connected' && 'Connected'}
            {status === 'error' && 'Disconnected'}
          </span>
        </div>

        {status === 'error' && (
          <div className="error-box" role="alert">
            <strong>Connection Error:</strong> {errorMessage}
          </div>
        )}

        {status === 'connected' && health && (
          <dl className="health-grid">
            <div>
              <dt>Status</dt>
              <dd>{health.status}</dd>
            </div>
            <div>
              <dt>Service</dt>
              <dd>{health.service}</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>{health.environment}</dd>
            </div>
            <div>
              <dt>Uptime</dt>
              <dd>{health.uptimeSeconds}s</dd>
            </div>
            <div className="full-width">
              <dt>Timestamp</dt>
              <dd>{health.timestamp}</dd>
            </div>
          </dl>
        )}

        <div className="actions">
          <button
            type="button"
            className="refresh-button"
            onClick={handleRecheck}
            disabled={status === 'loading'}
          >
            {status === 'loading' ? 'Checking...' : 'Re-check GET /api/health'}
          </button>
        </div>
      </section>
    </main>
  );
}

export default App;
