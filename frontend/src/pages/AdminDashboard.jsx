import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { APP_STATUSES, STATUSES, STATUS_LABELS } from '../constants.js';

export default function AdminDashboard() {
  const [d, setD] = useState(null);
  const [pending, setPending] = useState(null);
  const [sys, setSys] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/admin/dashboard').then((x) => { setD(x); setError(''); }).catch((e) => setError(e.message));
    api('/api/citizen/admin/identities?status=pending&limit=8').then(setPending).catch(() => setPending({ items: [], total: 0 }));
  }, []);
  const loadSystem = () => api('/api/admin/system').then(setSys).catch((e) => setError(e.message));
  useEffect(() => { load(); loadSystem(); }, [load]);

  if (error && !d) return <div className="alert error">{error}</div>;
  if (!d) return <p className="muted">Loading...</p>;
  const idn = d.applications ? d.applications.identities : null;
  const max = Math.max(1, ...d.complaints.byCategory.map((c) => c.count));

  return (
    <>
      <div className="row between"><h2>Administration dashboard</h2><button className="btn secondary small" onClick={load}>Refresh</button></div>
      {error && <div className="alert error">{error}</div>}

      <h3 className="section-title">Citizen identities</h3>
      {idn ? (
        <div className="stats">
          <div className="stat"><b>{d.users.citizens}</b><span>Registered citizens</span></div>
          <div className="stat attention"><Link to="/admin/identities?status=pending"><b>{idn.pending}</b></Link><span>Pending verification</span></div>
          <div className="stat ok"><Link to="/admin/identities?status=verified"><b>{idn.verified}</b></Link><span>Approved identities</span></div>
          <div className="stat bad"><Link to="/admin/identities?status=rejected"><b>{idn.rejected}</b></Link><span>Rejected identities</span></div>
        </div>
      ) : <div className="alert error">Identity statistics are unavailable right now (citizen service not reachable).</div>}

      <div className="card">
        <div className="row between">
          <h3>Pending identity requests{pending ? ` (${pending.total})` : ''}</h3>
          <Link to="/admin/identities">All identity records</Link>
        </div>
        {!pending && <p className="muted">Loading...</p>}
        {pending && pending.items.length === 0 && <p className="muted">No identity requests are waiting for review.</p>}
        {pending && pending.items.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Name</th><th>CNIC</th><th>District</th><th>Submitted</th><th /></tr></thead>
              <tbody>
                {pending.items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.referenceNo}</td><td>{i.fullName}</td><td>{i.cnicMasked}</td><td>{i.district}</td><td>{fmtDate(i.submittedAt)}</td>
                    <td><Link className="btn small" to={`/admin/identities/${i.id}`}>Review</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <h3 className="section-title">Service requests &amp; complaints</h3>
      <div className="stats">
        {d.applications && <div className="stat"><Link to="/admin/applications"><b>{d.applications.byStatus.submitted + d.applications.byStatus.under_review}</b></Link><span>Applications awaiting decision</span></div>}
        {d.applications && <div className="stat"><b>{d.applications.total}</b><span>Total applications</span></div>}
        <div className="stat"><Link to="/admin/complaints"><b>{d.complaints.byStatus.submitted + d.complaints.byStatus.under_review}</b></Link><span>Complaints awaiting action</span></div>
        <div className="stat"><b>{d.complaints.total}</b><span>Total complaints ({d.complaints.resolutionRate}% resolved)</span></div>
      </div>

      <div className="grid2">
        {d.applications && (
          <div className="card">
            <h3>Applications by status</h3>
            {APP_STATUSES.map((s) => (<div className="bar-row" key={s}><span>{STATUS_LABELS[s]}</span><b>{d.applications.byStatus[s]}</b></div>))}
          </div>
        )}
        <div className="card">
          <h3>Complaints by status</h3>
          {STATUSES.map((s) => (<div className="bar-row" key={s}><span>{STATUS_LABELS[s]}</span><b>{d.complaints.byStatus[s]}</b></div>))}
        </div>
        <div className="card">
          <h3>Complaints by category</h3>
          {d.complaints.byCategory.length === 0 && <p className="muted">No data yet.</p>}
          {d.complaints.byCategory.map((c) => (
            <div key={c.category} className="bar-row"><span>{c.category}</span><div className="bar"><div style={{ width: `${(c.count / max) * 100}%` }} /></div><b>{c.count}</b></div>
          ))}
        </div>
        {d.applications && (
          <div className="card">
            <h3>Applications by service</h3>
            {d.applications.byType.length === 0 && <p className="muted">No data yet.</p>}
            {d.applications.byType.map((t) => (<div className="bar-row" key={t.type}><span className="wide-label">{t.title}</span><b>{t.count}</b></div>))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row between"><h3>Service health</h3><button className="btn secondary small" onClick={loadSystem}>Refresh</button></div>
        {!sys && <p className="muted">Checking...</p>}
        {sys && (
          <>
            <div className="table-wrap"><table>
              <thead><tr><th>Service</th><th>Status</th><th>Latency</th></tr></thead>
              <tbody>{sys.services.map((s) => (
                <tr key={s.service}><td>{s.service}</td><td><span className={`badge ${s.status === 'up' ? 'badge-resolved' : 'badge-rejected'}`}>{s.status}</span></td><td>{s.latencyMs === null ? '-' : `${s.latencyMs} ms`}</td></tr>
              ))}</tbody></table></div>
            <p className="muted small-text">Checked {fmtDate(sys.checkedAt)}</p>
          </>
        )}
      </div>
    </>
  );
}
