import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDay } from '../api.js';
import DynamicForm from '../components/DynamicForm.jsx';

export default function Family() {
  const [fields, setFields] = useState(null);
  const [identity, setIdentity] = useState(undefined);
  const [items, setItems] = useState([]);
  const [values, setValues] = useState({});
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/api/citizen/family').then((d) => setItems(d.items)), []);
  useEffect(() => {
    Promise.all([api('/api/citizen/services', { auth: false }), api('/api/citizen/identity'), load()])
      .then(([s, i]) => { setFields(s.familyFields); setIdentity(i.identity); }).catch((e) => setError(e.message));
  }, [load]);

  if (error && !fields) return <div className="alert error">{error}</div>;
  if (!fields || identity === undefined) return <p className="muted">Loading...</p>;
  if (!identity) {
    return <div className="alert info">Register your citizen identity before managing family records. <Link to="/identity">Register identity</Link></div>;
  }

  const reset = () => { setValues({}); setEditId(null); };
  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api(editId ? `/api/citizen/family/${editId}` : '/api/citizen/family', { method: editId ? 'PUT' : 'POST', body: values });
      reset(); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const edit = (m) => { setEditId(m.id); setValues({ fullName: m.fullName, relation: m.relation, dateOfBirth: m.dateOfBirth, gender: m.gender, cnic: m.cnic || '' }); window.scrollTo(0, 0); };
  const remove = async (m) => {
    if (!window.confirm(`Remove ${m.fullName} from your family records?`)) return;
    setError('');
    try { await api(`/api/citizen/family/${m.id}`, { method: 'DELETE' }); if (editId === m.id) reset(); await load(); }
    catch (err) { setError(err.message); }
  };

  return (
    <>
      <h2>Family records</h2>
      <p className="muted">Members listed here are included when you request a <Link to="/services/family_registration">Family Registration Certificate</Link>.</p>
      {error && <div className="alert error">{error}</div>}
      <form className="card" onSubmit={submit}>
        <h3>{editId ? 'Edit family member' : 'Add a family member'}</h3>
        <DynamicForm fields={fields} values={values} onChange={setValues} idPrefix="fam" />
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : editId ? 'Save changes' : 'Add member'}</button>
          {editId && <button type="button" className="btn secondary" onClick={reset}>Cancel</button>}
        </div>
      </form>
      {items.length === 0 ? <p className="muted">No family members recorded yet.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Relation</th><th>Date of birth</th><th>Gender</th><th /></tr></thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.id}>
                  <td>{m.fullName}</td><td>{m.relation}</td><td>{fmtDay(m.dateOfBirth)}</td><td>{m.gender}</td>
                  <td className="actions"><button className="link-btn" onClick={() => edit(m)}>Edit</button><button className="link-btn danger" onClick={() => remove(m)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
