import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { DISTRICTS } from '../constants.js';

export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => { setSaved(false); setForm({ ...form, [k]: e.target.value }); };

  useEffect(() => {
    api('/api/users/me').then((d) => {
      const p = d.profile;
      setForm({ fullName: p.fullName || user.fullName, phone: p.phone || '', district: p.district || '', address: p.address || '' });
    }).catch((e) => setError(e.message));
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSaved(false);
    try { await api('/api/users/me', { method: 'PUT', body: form }); setSaved(true); }
    catch (err) { setError(err.message); }
  };

  if (!form) return error ? <div className="alert error">{error}</div> : <p className="muted">Loading...</p>;
  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>My profile</h2>
      <p className="muted">{user.email} &middot; {user.role}</p>
      {user.role === 'citizen' && <p className="muted small-text">Identity details (CNIC, date of birth, address) are managed under <Link to="/identity">Citizen Identity</Link>.</p>}
      {error && <div className="alert error">{error}</div>}
      {saved && <div className="alert ok">Profile saved.</div>}
      <label>Full name<input required minLength={2} value={form.fullName} onChange={set('fullName')} /></label>
      <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
      <label>District
        <select value={form.district} onChange={set('district')}>
          <option value="">Select district</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label>Address<input value={form.address} onChange={set('address')} /></label>
      <button className="btn">Save changes</button>
    </form>
  );
}
