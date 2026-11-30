import { useEffect, useState } from 'react';
import { api, downloadDocument, fmtSize } from '../api.js';

export default function AttachmentList({ ownerType, ownerId, refreshKey }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/documents?ownerType=${ownerType}&ownerId=${ownerId}`).then((d) => setItems(d.items)).catch(() => setItems([]));
  }, [ownerType, ownerId, refreshKey]);

  if (!items || !items.length) return null;
  return (
    <div className="card">
      <h3>Attachments</h3>
      {error && <div className="alert error">{error}</div>}
      <ul className="files">
        {items.map((d) => (
          <li key={d.id}>
            <span>{d.filename} <span className="muted small-text">({fmtSize(d.size)})</span></span>
            <button className="link-btn" onClick={() => downloadDocument(d).catch((e) => setError(e.message))}>Download</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
