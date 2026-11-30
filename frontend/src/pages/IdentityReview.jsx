import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate, fmtDay } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function IdentityReview() {
  const { id } = useParams();
  const [i, setI] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api(`/api/citizen/admin/identities/${id}`).then((d) => setI(d.identity)).catch((e) => setError(e.message));
  useEffect(() => { setI(null); setError(''); setMsg(''); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !i) return <div className="alert error">{error} <Link to="/admin/identities">Back to the list</Link></div>;
  if (!i) return <p className="muted">Loading...</p>;

  const decide = async (status) => {
    setError(''); setMsg(''); setBusy(true);
    try {
      const d = await api(`/api/citizen/admin/identities/${id}/status`, { method: 'PATCH', body: { status, remarks: note } });
      setI(d.identity); setNote('');
      setMsg(status === 'verified' ? 'Identity approved. The citizen has been notified and can now apply for certificates.' : 'Identity rejected. The citizen has been notified and can correct and resubmit.');
    } catch (err) { setError(err.message); await load(); } finally { setBusy(false); }
  };

  return (
    <>
      <p><Link to="/admin/identities">&larr; All identity requests</Link></p>
      {msg && <div className="alert ok">{msg}</div>}
      {error && <div className="alert error">{error}</div>}
      <div className="card">
        <div className="row between"><h2>{i.fullName}</h2><StatusBadge status={i.status} /></div>
        <p className="muted">Reference {i.referenceNo} &middot; submitted {fmtDate(i.createdAt)}</p>
        <dl className="details">
          <dt>CNIC</dt><dd>{i.cnic.replace(/^(\d{5})(\d{7})(\d)$/, '$1-$2-$3')}</dd>
          <dt>Father&apos;s name</dt><dd>{i.fatherName}</dd>
          <dt>Date of birth</dt><dd>{fmtDay(i.dateOfBirth)}</dd>
          <dt>Gender</dt><dd>{i.gender}</dd>
          <dt>Marital status</dt><dd>{i.maritalStatus}</dd>
          <dt>Address</dt><dd>{i.address}</dd>
          <dt>District</dt><dd>{i.district}</dd>
          <dt>Citizenship</dt><dd>{i.citizenshipStatus === 'verified' ? 'Verified' : 'Not yet registered'}</dd>
        </dl>
      </div>

      {i.status === 'pending' ? (
        <div className="card">
          <h3>Decision</h3>
          <label>Note to the citizen <span className="muted">(optional; shown if you reject)</span>
            <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the CNIC number does not match the date of birth." />
          </label>
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => decide('verified')}>{busy ? 'Saving...' : 'Approve'}</button>
            <button className="btn danger-btn" disabled={busy} onClick={() => decide('rejected')}>Reject</button>
          </div>
        </div>
      ) : (
        <div className="card">
          <h3>Decision</h3>
          <p>{i.status === 'verified' ? 'Approved' : 'Rejected'}{i.reviewerName ? ` by ${i.reviewerName}` : ''}{i.reviewedAt ? ` on ${fmtDate(i.reviewedAt)}` : ''}.</p>
          {i.remarks ? <p className="muted">Note: {i.remarks}</p> : <p className="muted">No note was recorded.</p>}
        </div>
      )}
    </>
  );
}
