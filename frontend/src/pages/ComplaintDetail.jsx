import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { PRIORITIES, STATUSES, STATUS_LABELS } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Timeline from '../components/Timeline.jsx';
import AttachmentList from '../components/AttachmentList.jsx';

export default function ComplaintDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ status: 'under_review', note: '', priority: '' });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    setC(null); setError('');
    api(`/api/complaints/${id}`).then((d) => { setC(d.complaint); setForm((f) => ({ ...f, status: d.complaint.status })); })
      .catch((e) => setError(e.message));
  }, [id]);

  const update = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setSaved('');
    try {
      const d = await api(`/api/complaints/${id}/status`, { method: 'PATCH', body: form });
      setC(d.complaint);
      setForm({ ...form, note: '' });
      setSaved('Status updated and the citizen has been notified.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (error && !c) return <div className="alert error">{error}</div>;
  if (!c) return <p className="muted">Loading...</p>;

  return (
    <>
      <p><Link to={user.role === 'admin' ? '/admin/complaints' : '/dashboard'}>&larr; Back</Link></p>
      <div className="card">
        <div className="row between">
          <h2>{c.title}</h2>
          <StatusBadge status={c.status} />
        </div>
        <p className="muted">
          {c.trackingId} &middot; {c.category} &middot; {c.district} &middot; priority: {c.priority}<br />
          Submitted {fmtDate(c.createdAt)}{user.role === 'admin' && ` by ${c.userName} (${c.userEmail})`}
        </p>
        <p className="pre">{c.description}</p>
      </div>

      <AttachmentList ownerType="complaint" ownerId={c.id} />

      <div className="card">
        <h3>Progress</h3>
        <Timeline events={c.events} />
      </div>

      {user.role === 'admin' && (
        <form className="card" onSubmit={update}>
          <h3>Update status</h3>
          {error && <div className="alert error">{error}</div>}
          {saved && <div className="alert ok">{saved}</div>}
          <div className="row">
            <label className="grow">Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </label>
            <label className="grow">Priority
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="">Keep current ({c.priority})</option>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <label>Note to citizen (optional)
            <textarea rows={3} maxLength={500} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save update'}</button>
        </form>
      )}
    </>
  );
}
