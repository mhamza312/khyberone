import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// Separate staff sign-in. The server only accepts accounts that hold the administrator role.
export default function AdminLogin() {
  const { user, adminLogin, logout } = useAuth();
  const location = useLocation();
  const from = location.state && location.state.from;
  const notice = location.state && location.state.notice;
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user && user.role === 'admin') return <Navigate to={from && from.startsWith('/admin') ? from : '/admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await adminLogin(form.email, form.password); } // the redirect above runs once the admin is set
    catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>Staff sign in</h2>
      <p className="muted">For authorised administrators and officers only.</p>
      {user && <div className="alert info">You are signed in as a citizen ({user.email}). <button type="button" className="link-btn" onClick={logout}>Sign out</button> to use a staff account.</div>}
      {notice && !user && <div className="alert info">{notice}</div>}
      {error && <div className="alert error">{error}</div>}
      <label>Administrator email<input type="email" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password<input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      <button className="btn" disabled={busy}>{busy ? 'Signing in...' : 'Sign in as staff'}</button>
      <p className="muted small-text">Citizen? <Link to="/login">Use the citizen sign in</Link>.</p>
    </form>
  );
}
