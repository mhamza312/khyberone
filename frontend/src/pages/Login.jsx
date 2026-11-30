import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const from = location.state && location.state.from;
  const notice = location.state && location.state.notice;
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from || (user.role === 'admin' ? '/admin' : '/dashboard')} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await login(form.email, form.password); } // the redirect above runs once the user is set
    catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>Sign in</h2>
      {notice && <div className="alert info">{notice}</div>}
      {error && <div className="alert error">{error}</div>}
      <label>Email<input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password<input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      <button className="btn" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      <p className="muted">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
    </form>
  );
}
