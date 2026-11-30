import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { CATEGORIES, DISTRICTS } from '../constants.js';
import FileUpload from '../components/FileUpload.jsx';

export default function NewComplaint() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', category: '', district: '', description: '' });
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const d = await api('/api/complaints', { method: 'POST', body: { ...form, attachmentIds: docs.map((x) => x.id) } });
      window.dispatchEvent(new Event('notifications:changed'));
      setTimeout(() => window.dispatchEvent(new Event('notifications:changed')), 1500);
      navigate(`/complaints/${d.complaint.id}`);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form className="card narrow wide" onSubmit={submit}>
      <h2>Submit a complaint</h2>
      {error && <div className="alert error">{error}</div>}
      <label>Title<input required minLength={5} maxLength={150} value={form.title} onChange={set('title')} placeholder="Short summary of the problem" /></label>
      <div className="row">
        <label className="grow">Category
          <select required value={form.category} onChange={set('category')}>
            <option value="">Select category</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="grow">District
          <select required value={form.district} onChange={set('district')}>
            <option value="">Select district</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      </div>
      <label>Description
        <textarea required rows={6} minLength={10} maxLength={2000} value={form.description} onChange={set('description')} placeholder="Describe what happened, where, and when." />
      </label>
      <FileUpload docs={docs} onChange={setDocs} hint="Photos, letters or other evidence that support your complaint." />
      <button className="btn" disabled={busy}>{busy ? 'Submitting...' : 'Submit complaint'}</button>
    </form>
  );
}
