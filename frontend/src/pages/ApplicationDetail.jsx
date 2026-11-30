import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Timeline from '../components/Timeline.jsx';
import AttachmentList from '../components/AttachmentList.jsx';
import FileUpload from '../components/FileUpload.jsx';

const ADMIN_STATUS = [['under_review', 'Under review'], ['info_required', 'Information required'], ['approved', 'Approve'], ['rejected', 'Reject']];

export default function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState({ status: 'under_review', remarks: '' });
  const [reply, setReply] = useState({ message: '' });
  const [docs, setDocs] = useState([]);
  const [refresh, setRefresh] = useState(0);

  const load = () => api(`/api/citizen/applications/${id}`).then((d) => setA(d.application)).catch((e) => setError(e.message));
  useEffect(() => { setA(null); setError(''); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !a) return <div className="alert error">{error}</div>;
  if (!a) return <p className="muted">Loading...</p>;

  const final = a.status === 'approved' || a.status === 'rejected';

  const decide = async (e) => {
    e.preventDefault();
    setError(''); setMsg(''); setBusy(true);
    try {
      await api(`/api/citizen/applications/${id}/status`, { method: 'PATCH', body: decision });
      setMsg('Decision saved and the applicant has been notified.'); setDecision({ status: 'under_review', remarks: '' }); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const respond = async (e) => {
    e.preventDefault();
    setError(''); setMsg(''); setBusy(true);
    try {
      await api(`/api/citizen/applications/${id}/respond`, { method: 'POST', body: { message: reply.message, attachmentIds: docs.map((x) => x.id) } });
      setMsg('Your response was sent. The application is back under review.'); setReply({ message: '' }); setDocs([]); setRefresh(refresh + 1); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <>
      <p><Link to={isAdmin ? '/admin/applications' : '/applications'}>&larr; Back</Link></p>
      <div className="card">
        <div className="row between"><h2>{a.serviceTitle}</h2><StatusBadge status={a.status} /></div>
        <p className="muted">
          Reference {a.referenceNo} &middot; submitted {fmtDate(a.createdAt)}
          {isAdmin && <> by {a.applicantName} ({a.applicantEmail})</>}
        </p>
        {a.status === 'info_required' && !isAdmin && <div className="alert info">More information is required: {a.remarks}</div>}
        {a.status === 'rejected' && a.remarks && <div className="alert error">Rejected: {a.remarks}</div>}
        {a.certificateNo && (
          <div className="alert ok">Certificate issued: <b>{a.certificateNo}</b>{' '}
            <Link to={`/applications/${a.id}/certificate`}>View / print certificate</Link></div>
        )}
        <dl className="details">
          {a.details.map((r) => (<div key={r.label} className="detail-row"><dt>{r.label}</dt><dd>{r.value}</dd></div>))}
        </dl>
        {a.members && a.members.length > 0 && (
          <>
            <h4>Family members included</h4>
            <ul className="plain">{a.members.map((m, i) => <li key={i}>{m.fullName} &mdash; {m.relation}</li>)}</ul>
          </>
        )}
      </div>

      <AttachmentList ownerType="application" ownerId={a.id} refreshKey={refresh} />
      <div className="card"><h3>Progress</h3><Timeline events={a.events} /></div>

      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert ok">{msg}</div>}

      {!isAdmin && a.status === 'info_required' && (
        <form className="card" onSubmit={respond}>
          <h3>Respond to the request</h3>
          <label>Your response<textarea required minLength={5} maxLength={500} rows={3} value={reply.message} onChange={(e) => setReply({ message: e.target.value })} /></label>
          <FileUpload docs={docs} onChange={setDocs} />
          <button className="btn" disabled={busy}>{busy ? 'Sending...' : 'Send response'}</button>
        </form>
      )}

      {isAdmin && !final && (
        <form className="card" onSubmit={decide}>
          <h3>Decision</h3>
          <label>Status
            <select value={decision.status} onChange={(e) => setDecision({ ...decision, status: e.target.value })}>
              {ADMIN_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Remarks {['rejected', 'info_required'].includes(decision.status) ? '(required)' : '(optional)'}
            <textarea rows={3} maxLength={500} value={decision.remarks} onChange={(e) => setDecision({ ...decision, remarks: e.target.value })} />
          </label>
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save decision'}</button>
        </form>
      )}
      {isAdmin && final && <p className="muted">This application is {a.status} and can no longer be changed.</p>}
    </>
  );
}
