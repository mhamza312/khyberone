import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function Applications() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/api/citizen/applications?limit=100').then(setData).catch((e) => setError(e.message)); }, []);

  return (
    <>
      <div className="row between"><h2>My applications</h2><Link className="btn" to="/services">New application</Link></div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && data.items.length === 0 && <p className="muted">You have not submitted any applications yet. <Link to="/services">Browse services</Link></p>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Service</th><th>Status</th><th>Submitted</th><th>Certificate</th></tr></thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td><Link to={`/applications/${a.id}`}>{a.referenceNo}</Link></td><td>{a.serviceTitle}</td>
                  <td><StatusBadge status={a.status} /></td><td>{fmtDate(a.createdAt)}</td>
                  <td>{a.certificateNo ? <Link to={`/applications/${a.id}/certificate`}>{a.certificateNo}</Link> : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
