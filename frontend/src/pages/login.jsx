import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API_BASE from '../api';
import '../style/global.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [recoveryNotice, setRecoveryNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submitLogin = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Unable to log in.');
      }
      if (!result.token) {
        throw new Error('Login succeeded but the server did not return an authentication token.');
      }

      localStorage.setItem('kurshaToken', result.token);
      localStorage.setItem('kurshaRole', result.user?.role || 'user');
      window.dispatchEvent(new Event('kursha-auth-change'));
      navigate(['admin', 'superadmin'].includes(result.user?.role) ? '/admin' : '/');
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-card__brand" aria-hidden="true">S</div>
        <p className="auth-card__eyebrow">Welcome back</p>
        <h1>Log in to KURSHA</h1>
        <p className="auth-card__description">Sign in to manage your KURSHA content.</p>
        <form className="auth-form" onSubmit={submitLogin}>
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <span className="auth-form__password">
              <input
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button onClick={() => setShowPassword((visible) => !visible)} type="button">
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>
          <div className="auth-form__recovery">
            <button
              className="auth-form__recovery-link"
              onClick={() => setRecoveryNotice('Password recovery is not available yet. Please contact the site administrator.')}
              type="button"
            >
              Forgot password?
            </button>
            {recoveryNotice && <p className="auth-form__recovery-note" role="status">{recoveryNotice}</p>}
          </div>
          {error && <p className="auth-form__error" role="alert">{error}</p>}
          <button className="auth-form__submit" disabled={loading} type="submit">
            {loading ? 'Signing in…' : 'Log in'}
          </button>
        </form>
        <p className="auth-card__footer">
          New to KURSHA? <Link to="/create-account">Create an account</Link>
        </p>
      </section>
    </main>
  );
};

export default Login;