import { useRef, useState } from 'react';
import { api, fmtSize, MAX_FILE_BYTES, MAX_FILES, uploadFile } from '../api.js';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

// Uploads files to the document service immediately; the parent receives the list and submits the ids with its form.
export default function FileUpload({ docs, onChange, hint }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setError('');
    if (docs.length + files.length > MAX_FILES) { setError(`You can attach at most ${MAX_FILES} files.`); return; }
    for (const f of files) {
      if (!TYPES.includes(f.type)) { setError(`"${f.name}" is not allowed. Use PDF, JPG or PNG.`); return; }
      if (f.size > MAX_FILE_BYTES) { setError(`"${f.name}" is larger than ${fmtSize(MAX_FILE_BYTES)}.`); return; }
    }
    setBusy(true);
    let next = docs;
    try {
      for (const f of files) { const d = await uploadFile(f); next = [...next, d]; onChange(next); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const remove = async (d) => {
    setError('');
    try { await api(`/api/documents/${d.id}`, { method: 'DELETE' }); onChange(docs.filter((x) => x.id !== d.id)); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="upload">
      <div className="label-text">Supporting documents <span className="muted">(optional)</span></div>
      {hint && <p className="muted small-text">{hint}</p>}
      {error && <div className="alert error">{error}</div>}
      <ul className="files">
        {docs.map((d) => (
          <li key={d.id}><span>{d.filename} <span className="muted small-text">({fmtSize(d.size)})</span></span>
            <button type="button" className="link-btn" onClick={() => remove(d)}>Remove</button></li>
        ))}
      </ul>
      <input ref={input} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={pick} />
      <button type="button" className="btn secondary small" disabled={busy || docs.length >= MAX_FILES} onClick={() => input.current.click()}>
        {busy ? 'Uploading...' : 'Attach files'}
      </button>
      <span className="muted small-text"> PDF, JPG or PNG, up to {fmtSize(MAX_FILE_BYTES)} each, max {MAX_FILES} files.</span>
    </div>
  );
}
