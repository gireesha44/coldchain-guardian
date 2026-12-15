import { useState } from 'react';

export function AuthScreen({
  healthStatus,
  healthDetail,
  notice,
  onLogin,
  onRegister,
}) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  function switchMode(nextMode) {
    setMode(nextMode);
    setErrorMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Email and password are required.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setErrorMessage('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin({ email: trimmedEmail, password });
      } else {
        await onRegister({ name: name.trim(), email: trimmedEmail, password });
      }
    } catch (error) {
      setErrorMessage(error.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-badge">CC</div>
          <div>
            <h1>ColdChain Guardian</h1>
            <p className="topbar-subtitle">
              Pharmaceutical Cold-Chain Monitoring &amp; Excursion Operations
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <div className={`health-pill health-${healthStatus}`}>
            <span className="health-dot" />
            <span>
              {healthStatus === 'loading' && 'API Checking...'}
              {healthStatus === 'connected' &&
                `API Connected${healthDetail?.environment ? ` (${healthDetail.environment})` : ''}`}
              {healthStatus === 'error' && 'API Disconnected'}
            </span>
          </div>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-heading">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'auth-tab-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'auth-tab-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Create Account
            </button>
          </div>

          <h2 id="auth-heading" className="auth-title">
            {mode === 'login'
              ? 'Sign in to Operations Dashboard'
              : 'Register New ColdChain Account'}
          </h2>
          <p className="auth-subtitle">
            {mode === 'login'
              ? 'Authenticate with your assigned credentials to access shipment telemetry and alerts.'
              : 'New public accounts are assigned read-only VIEWER access. An administrator can assign OPERATOR or ADMIN roles.'}
          </p>

          {notice && (
            <div className="banner-warning" role="status">
              {notice}
            </div>
          )}

          {errorMessage && (
            <div className="banner-error" role="alert">
              {errorMessage}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="auth-field">
                <span>Full Name</span>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Dr. Ananya Rao"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}

            <label className="auth-field">
              <span>Work Email</span>
              <input
                type="email"
                autoComplete="email"
                placeholder="operator@coldchain.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                placeholder={
                  mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary auth-submit"
              disabled={submitting}
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Viewer Account'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
