import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { DISTRICTS } from '../constants.js';

export default function Register() {
  const { user, register } = useAuth();
  const location = useLocation();
  const from = location.state && location.state.from;
  const notice = location.state && location.state.notice;
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '', district: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (user) return <Navigate to={from || '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await register(form); }
    catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>Create your account</h2>
      {notice && <div className="alert info">{notice}</div>}
      {error && <div className="alert error">{error}</div>}
      <label>Full name<input required minLength={2} maxLength={100} value={form.fullName} onChange={set('fullName')} /></label>
      <label>Email<input type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></label>
      <label>Password<input type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />
        <small className="muted">At least 8 characters, with a letter and a number.</small></label>
      <label>Phone <span className="muted">(optional)</span><input type="tel" value={form.phone} onChange={set('phone')} placeholder="+92 300 1234567" /></label>
      <label>District
        <select value={form.district} onChange={set('district')}>
          <option value="">Select district</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <button className="btn" disabled={busy}>{busy ? 'Creating account...' : 'Register'}</button>
      <p className="muted">Already registered? <Link to="/login" state={location.state}>Sign in</Link></p>
    </form>
  );
}
