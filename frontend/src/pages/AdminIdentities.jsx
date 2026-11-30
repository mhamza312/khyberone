import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';

const LIMIT = 20;

export default function AdminIdentities() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ status: params.get('status') || 'pending', q: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const p = new URLSearchParams({ page, limit: LIMIT });
    Object.entries(filters).forEach(([k, v]) => v && p.set(k, v));
    api(`/api/citizen/admin/identities?${p}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const change = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <h2>Identity verification</h2>
      <p className="muted">Open a request to see the full submitted details and to approve or reject it.</p>
      <div className="card row filters">
        <input className="grow" placeholder="Search name, CNIC or reference" value={filters.q} onChange={change('q')} />
        <select value={filters.status} onChange={change('status')}>
          <option value="">All requests</option><option value="pending">Pending</option><option value="verified">Approved</option><option value="rejected">Rejected</option>
        </select>
      </div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && data.items.length === 0 && <p className="muted">No identity records match.</p>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Name</th><th>CNIC</th><th>District</th><th>Status</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.referenceNo}</td><td>{i.fullName}</td><td>{i.cnicMasked}</td><td>{i.district}</td>
                  <td><StatusBadge status={i.status} /></td><td>{fmtDate(i.submittedAt)}</td>
                  <td><Link className={i.status === 'pending' ? 'btn small' : 'btn secondary small'} to={`/admin/identities/${i.id}`}>{i.status === 'pending' ? 'Review' : 'View'}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (
        <div className="row between">
          <span className="muted">{data.total} record(s)</span>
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
