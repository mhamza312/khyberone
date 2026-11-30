import { useEffect, useState } from 'react';
import { api, fmtDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/api/admin/users').then((d) => setItems(d.items)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const setRole = async (u, role) => {
    setError('');
    try { await api(`/api/admin/users/${u.id}/role`, { method: 'PATCH', body: { role } }); load(); }
    catch (e) { setError(e.message); }
  };

  return (
    <>
      <h2>Users</h2>
      {error && <div className="alert error">{error}</div>}
      {!items && !error && <p className="muted">Loading...</p>}
      {items && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>District</th><th>Role</th><th>Joined</th><th /></tr></thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id}>
                  <td>{u.fullName}</td>
                  <td>{u.email}</td>
                  <td>{u.district || '-'}</td>
                  <td><span className={`badge ${u.role === 'admin' ? 'badge-in_progress' : 'badge-submitted'}`}>{u.role}</span></td>
                  <td>{fmtDate(u.createdAt)}</td>
                  <td>
                    {u.id !== me.id && (u.role === 'citizen'
                      ? <button className="link-btn" onClick={() => setRole(u, 'admin')}>Make admin</button>
                      : <button className="link-btn" onClick={() => setRole(u, 'citizen')}>Make citizen</button>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
