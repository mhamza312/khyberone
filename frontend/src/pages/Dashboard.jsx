import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ComplaintTable from '../components/ComplaintTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState(null);
  const [apps, setApps] = useState(null);
  const [idn, setIdn] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/complaints?limit=5').then(setComplaints).catch((e) => setError(e.message));
    api('/api/citizen/applications?limit=5').then(setApps).catch((e) => setError(e.message));
    const loadIdentity = () => api('/api/citizen/identity').then((d) => setIdn(d.identity)).catch((e) => setError(e.message));
    loadIdentity();
    const timer = setInterval(loadIdentity, 15000); // pick up an officer's decision without a reload
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <h2>Welcome, {user.fullName}</h2>
      {error && <div className="alert error">{error}</div>}

      <div className="grid-cards">
        <div className="card">
          <h3>Citizen identity</h3>
          {idn === undefined && <p className="muted">Loading...</p>}
          {idn === null && <><p className="muted">You have not registered your identity yet. This is required for most services.</p><Link className="btn small" to="/identity">Register identity</Link></>}
          {idn && <><p><StatusBadge status={idn.status} /> {idn.fullName}</p><p className="muted small-text">CNIC {idn.cnic.slice(0, 5)}-*******-{idn.cnic.slice(12)}</p><Link className="btn small secondary" to="/identity">Manage</Link></>}
        </div>
        <div className="card">
          <h3>Quick actions</h3>
          <div className="stack">
            <Link to="/services">Apply for a service</Link>
            <Link to="/complaints/new">File a complaint</Link>
            <Link to="/family">Family records</Link>
            <Link to="/track">Track or verify a number</Link>
          </div>
        </div>
      </div>

      <div className="row between"><h3>Recent applications</h3><Link to="/applications">View all{apps ? ` (${apps.total})` : ''}</Link></div>
      {!apps && !error && <p className="muted">Loading...</p>}
      {apps && apps.items.length === 0 && <p className="muted">No applications yet.</p>}
      {apps && apps.items.length > 0 && (
        <div className="table-wrap"><table>
          <thead><tr><th>Reference</th><th>Service</th><th>Status</th><th>Submitted</th></tr></thead>
          <tbody>{apps.items.map((a) => (
            <tr key={a.id}><td><Link to={`/applications/${a.id}`}>{a.referenceNo}</Link></td><td>{a.serviceTitle}</td><td><StatusBadge status={a.status} /></td><td>{fmtDate(a.createdAt)}</td></tr>
          ))}</tbody></table></div>
      )}

      <div className="row between"><h3>Recent complaints</h3><Link to="/complaints">View all{complaints ? ` (${complaints.total})` : ''}</Link></div>
      {!complaints && !error && <p className="muted">Loading...</p>}
      {complaints && <ComplaintTable items={complaints.items} />}
    </>
  );
}
