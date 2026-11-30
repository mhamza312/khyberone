import { Link } from 'react-router-dom';
import { fmtDate } from '../api.js';
import StatusBadge from './StatusBadge.jsx';

export default function ComplaintTable({ items, showUser }) {
  if (!items.length) return <p className="muted">No complaints found.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tracking ID</th><th>Title</th><th>Category</th>{showUser && <th>Citizen</th>}
            <th>Status</th><th>Submitted</th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id}>
              <td><Link to={`/complaints/${c.id}`}>{c.trackingId}</Link></td>
              <td>{c.title}</td>
              <td>{c.category}</td>
              {showUser && <td>{c.userName}</td>}
              <td><StatusBadge status={c.status} /></td>
              <td>{fmtDate(c.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
