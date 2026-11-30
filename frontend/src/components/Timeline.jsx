import { fmtDate } from '../api.js';
import StatusBadge from './StatusBadge.jsx';

export default function Timeline({ events }) {
  if (!events || !events.length) return <p className="muted">No updates yet.</p>;
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={e.id || i}>
          <StatusBadge status={e.status} />
          <span className="muted small-text"> {fmtDate(e.createdAt)}{e.actorName ? ` - ${e.actorName}` : ''}</span>
          {e.note && <p>{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}
