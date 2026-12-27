import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API_BASE from '../api';
import '../style/global.css';

function CreateAccount() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submitRegistration = async (event) => {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Unable to create your account.');
      }
      if (!result.token) {
        throw new Error('Registration succeeded but the server did not return an authentication token.');
      }

      localStorage.setItem('kurshaToken', result.token);
      localStorage.setItem('kurshaRole', result.user?.role || 'user');
      window.dispatchEvent(new Event('kursha-auth-change'));
      navigate('/');
    } catch (registrationError) {
      setError(registrationError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-card__brand" aria-hidden="true">S</div>
        <p className="auth-card__eyebrow">Join the KURSHA community</p>
        <h1>Create your account</h1>
        <p className="auth-card__description">Create an account to get started.</p>
        <form className="auth-form" onSubmit={submitRegistration}>
          <label>
            Full name
            <input
              autoComplete="name"
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
              required
              value={name}
            />
          </label>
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
            <input
              autoComplete="new-password"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Create a password"
              required
              type="password"
              value={password}
            />
          </label>
          <label>
            Confirm password
            <input
              autoComplete="new-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Enter your password again"
              required
              type="password"
              value={confirmPassword}
            />
          </label>
          {error && <p className="auth-form__error" role="alert">{error}</p>}
          <button className="auth-form__submit" disabled={loading} type="submit">
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="auth-card__footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}

export default CreateAccount;