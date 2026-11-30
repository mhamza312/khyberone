import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES, STATUSES, STATUS_LABELS } from '../constants.js';
import ComplaintTable from '../components/ComplaintTable.jsx';

const LIMIT = 20;

export default function AdminComplaints() {
  const [filters, setFilters] = useState({ status: '', category: '', q: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const p = new URLSearchParams({ page, limit: LIMIT });
    Object.entries(filters).forEach(([k, v]) => v && p.set(k, v));
    api(`/api/complaints?${p}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const change = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <h2>All complaints</h2>
      <div className="card row filters">
        <input className="grow" placeholder="Search title, description or tracking ID" value={filters.q} onChange={change('q')} />
        <select value={filters.status} onChange={change('status')}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select value={filters.category} onChange={change('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && (
        <>
          <ComplaintTable items={data.items} showUser />
          <div className="row between">
            <span className="muted">{data.total} complaint(s)</span>
            <div className="row">
              <button className="btn secondary small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="muted">Page {page} of {pages}</span>
              <button className="btn secondary small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
