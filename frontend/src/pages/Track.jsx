import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Timeline from '../components/Timeline.jsx';

export default function Track() {
  const { ref } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(ref || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setResult(null); setError('');
    if (!ref) return;
    setInput(ref);
    const key = ref.trim().toUpperCase();
    let url;
    if (key.startsWith('KP-')) url = `/api/complaints/track/${encodeURIComponent(key)}`;
    else if (key.startsWith('APP-') || key.startsWith('CERT-')) url = `/api/citizen/track/${encodeURIComponent(key)}`;
    else { setError('Unrecognised number. Use a reference like APP-2026-123456, CERT-2026-123456 or KP-2026-123456.'); return; }
    api(url, { auth: false }).then((d) => setResult(d.complaint ? { kind: 'complaint', ...d.complaint } : { kind: 'application', ...d.application })).catch((e) => setError(e.message));
  }, [ref]);

  const submit = (e) => {
    e.preventDefault();
    if (input.trim()) navigate(`/track/${encodeURIComponent(input.trim())}`);
  };

  return (
    <>
      <form className="card narrow wide" onSubmit={submit}>
        <h2>Track or verify</h2>
        <p className="muted">Enter an application reference (APP-…), a certificate number (CERT-…) or a complaint tracking ID (KP-…). Personal details are never shown here.</p>
        <div className="row">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. APP-2026-123456" />
          <button className="btn">Check</button>
        </div>
      </form>
      {error && <div className="alert error">{error}</div>}
      {result && result.kind === 'complaint' && (
        <div className="card">
          <div className="row between"><h3>{result.title}</h3><StatusBadge status={result.status} /></div>
          <p className="muted">{result.trackingId} &middot; {result.category} &middot; {result.district} &middot; submitted {fmtDate(result.createdAt)}</p>
          <Timeline events={result.events} />
        </div>
      )}
      {result && result.kind === 'application' && (
        <div className="card">
          <div className="row between"><h3>{result.serviceTitle}</h3><StatusBadge status={result.status} /></div>
          <p className="muted">{result.referenceNo} &middot; applicant {result.holder} &middot; submitted {fmtDate(result.createdAt)}</p>
          {result.certificate && (
            <div className={`alert ${result.certificate.valid ? 'ok' : 'error'}`}>
              Certificate {result.certificate.certificateNo} issued {fmtDate(result.certificate.issuedAt)} &mdash; {result.certificate.valid ? 'valid' : 'not valid'}
            </div>
          )}
          <Timeline events={result.events} />
        </div>
      )}
    </>
  );
}
