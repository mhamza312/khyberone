import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import DynamicForm from '../components/DynamicForm.jsx';
import FileUpload from '../components/FileUpload.jsx';

export default function Apply() {
  const { type } = useParams();
  const navigate = useNavigate();
  const [svc, setSvc] = useState(null);
  const [identity, setIdentity] = useState(undefined);
  const [family, setFamily] = useState(null);
  const [values, setValues] = useState({});
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api('/api/citizen/services', { auth: false }), api('/api/citizen/identity')]).then(([s, i]) => {
      const found = s.items.find((x) => x.type === type);
      if (!found) { setError('This service does not exist.'); return; }
      setSvc(found); setIdentity(i.identity);
      if (type === 'family_registration') api('/api/citizen/family').then((f) => setFamily(f.items));
    }).catch((e) => setError(e.message));
  }, [type]);

  if (error && !svc) return <div className="alert error">{error}</div>;
  if (!svc || identity === undefined) return <p className="muted">Loading...</p>;

  let gate = null;
  if (!identity) gate = { text: 'Register your citizen identity before applying for this service.', to: '/identity', cta: 'Register identity' };
  else if (svc.requires === 'verified' && identity.status !== 'verified') {
    gate = { text: identity.status === 'rejected' ? 'Your identity registration was rejected. Please correct and resubmit it.' : 'Your identity registration is awaiting verification by an officer. You can apply once it is verified.', to: '/identity', cta: 'View identity' };
  } else if (svc.type === 'family_registration' && family && family.length === 0) {
    gate = { text: 'Add at least one family member before requesting a family registration certificate.', to: '/family', cta: 'Add family members' };
  }

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setProblem(null); setBusy(true);
    try {
      const d = await api('/api/citizen/applications', { method: 'POST', body: { type: svc.type, data: values, attachmentIds: docs.map((x) => x.id) } });
      window.dispatchEvent(new Event('notifications:changed'));
      setTimeout(() => window.dispatchEvent(new Event('notifications:changed')), 1500);
      navigate(`/applications/${d.application.id}`);
    } catch (err) {
      setError(err.message); setBusy(false);
      if (err.code) setProblem(err.code);
    }
  };

  return (
    <form className="card narrow wide" onSubmit={submit}>
      <p><Link to="/services">&larr; All services</Link></p>
      <h2>{svc.title}</h2>
      <p className="muted">{svc.description}</p>
      {svc.note && <div className="alert info">{svc.note}</div>}
      {gate && <div className="alert info">{gate.text} <Link to={gate.to}>{gate.cta}</Link></div>}
      {error && <div className="alert error">{error}</div>}
      {problem === 'IDENTITY_REQUIRED' && <p><Link to="/identity">Register your identity</Link></p>}
      <fieldset disabled={Boolean(gate)}>
        <DynamicForm fields={svc.fields} values={values} onChange={setValues} idPrefix={`a-${svc.type}`} />
        <FileUpload docs={docs} onChange={setDocs} hint={svc.documentsHint} />
        <button className="btn" disabled={busy || Boolean(gate)}>{busy ? 'Submitting...' : 'Submit application'}</button>
      </fieldset>
    </form>
  );
}
