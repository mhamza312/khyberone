import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';

export default function Notifications() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/notifications').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const markAll = async () => {
    await api('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
    window.dispatchEvent(new Event('notifications:changed'));
    load();
  };
  const markOne = async (id) => {
    await api(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
    window.dispatchEvent(new Event('notifications:changed'));
    load();
  };

  return (
    <>
      <div className="row between">
        <h2>Notifications</h2>
        {data && data.unread > 0 && <button className="btn secondary" onClick={markAll}>Mark all as read</button>}
      </div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && data.items.length === 0 && <p className="muted">You have no notifications yet.</p>}
      {data && data.items.map((n) => (
        <div key={n.id} className={`card notif ${n.isRead ? '' : 'unread'}`}>
          <div className="row between">
            <b>{n.title}</b>
            <span className="muted small-text">{fmtDate(n.createdAt)}</span>
          </div>
          <p>{n.message}</p>
          <div className="row">
            {n.trackingId && <Link to={`/track/${n.trackingId}`}>View progress</Link>}
            {!n.isRead && <button className="link-btn" onClick={() => markOne(n.id)}>Mark as read</button>}
          </div>
        </div>
      ))}
    </>
  );
}
