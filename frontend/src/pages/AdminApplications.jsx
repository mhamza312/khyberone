import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { APP_STATUSES, STATUS_LABELS } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const LIMIT = 20;

export default function AdminApplications() {
  const [types, setTypes] = useState([]);
  const [filters, setFilters] = useState({ type: '', status: '', q: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/api/citizen/services', { auth: false }).then((d) => setTypes(d.items)).catch(() => {}); }, []);
  const load = useCallback(() => {
    const p = new URLSearchParams({ page, limit: LIMIT });
    Object.entries(filters).forEach(([k, v]) => v && p.set(k, v));
    api(`/api/citizen/applications?${p}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const change = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <h2>Applications</h2>
      <div className="card row filters">
        <input className="grow" placeholder="Search reference or applicant name" value={filters.q} onChange={change('q')} />
        <select value={filters.type} onChange={change('type')}>
          <option value="">All services</option>
          {types.map((s) => <option key={s.type} value={s.type}>{s.title}</option>)}
        </select>
        <select value={filters.status} onChange={change('status')}>
          <option value="">All statuses</option>
          {APP_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
      </div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && (data.items.length === 0 ? <p className="muted">No applications found.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Reference</th><th>Service</th><th>Applicant</th><th>Status</th><th>Submitted</th></tr></thead>
          <tbody>{data.items.map((a) => (
            <tr key={a.id}><td><Link to={`/applications/${a.id}`}>{a.referenceNo}</Link></td><td>{a.serviceTitle}</td><td>{a.applicantName}</td>
              <td><StatusBadge status={a.status} /></td><td>{fmtDate(a.createdAt)}</td></tr>
          ))}</tbody></table></div>
      ))}
      {data && (
        <div className="row between">
          <span className="muted">{data.total} application(s)</span>
          <div className="row">
            <button className="btn secondary small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted">Page {page} of {pages}</span>
            <button className="btn secondary small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}
    </>
  );
}
