import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtDay } from '../api.js';
import DynamicForm from '../components/DynamicForm.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const toForm = (i) => (i ? { cnic: i.cnic, fullName: i.fullName, fatherName: i.fatherName, dateOfBirth: i.dateOfBirth, gender: i.gender, maritalStatus: i.maritalStatus, address: i.address, district: i.district } : {});

export default function Identity() {
  const [fields, setFields] = useState(null);
  const [identity, setIdentity] = useState(undefined);
  const [citizenship, setCitizenship] = useState(null);
  const [values, setValues] = useState({});
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api('/api/citizen/services', { auth: false }), api('/api/citizen/identity')]).then(([s, i]) => {
      setFields(s.identityFields); setIdentity(i.identity); setCitizenship(i.citizenshipApplication); setValues(toForm(i.identity));
    }).catch((e) => setError(e.message));
  }, []);

  // While a request is pending, re-check the server every 10 s so the citizen sees an officer's decision without reloading.
  const pendingNow = Boolean(identity && identity.status === 'pending' && !editing);
  useEffect(() => {
    if (!pendingNow) return undefined;
    const timer = setInterval(() => {
      api('/api/citizen/identity').then((d) => {
        if (d.identity && d.identity.status !== 'pending') {
          setIdentity(d.identity); setCitizenship(d.citizenshipApplication);
          setSaved(d.identity.status === 'verified' ? 'Good news: an officer approved your identity.' : 'An officer reviewed your identity request. See the details below.');
          window.dispatchEvent(new Event('notifications:changed'));
        }
      }).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, [pendingNow]);

  const refresh = async () => {
    setError('');
    try {
      const d = await api('/api/citizen/identity');
      setIdentity(d.identity); setCitizenship(d.citizenshipApplication);
      setSaved(d.identity && d.identity.status !== 'pending' ? 'Status updated.' : 'Still awaiting review.');
    } catch (err) { setError(err.message); }
  };

  if (error && !fields) return <div className="alert error">{error}</div>;
  if (!fields || identity === undefined) return <p className="muted">Loading...</p>;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSaved(''); setBusy(true);
    try {
      const d = await api('/api/citizen/identity', { method: identity ? 'PUT' : 'POST', body: values });
      setIdentity(d.identity); setEditing(false);
      setSaved(identity ? 'Identity updated and resubmitted for verification.' : 'Identity registered. An officer will verify it shortly.');
      window.dispatchEvent(new Event('notifications:changed'));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (!identity || editing) {
    return (
      <form className="card narrow wide" onSubmit={submit}>
        <h2>{identity ? 'Edit identity details' : 'Register your citizen identity'}</h2>
        <p className="muted">These details are checked by an officer before you can apply for certificates. Only you and authorised officers can see them.</p>
        {error && <div className="alert error">{error}</div>}
        <DynamicForm fields={fields} values={values} onChange={setValues} idPrefix="idn" />
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : identity ? 'Save and resubmit' : 'Register identity'}</button>
          {identity && <button type="button" className="btn secondary" onClick={() => { setEditing(false); setValues(toForm(identity)); }}>Cancel</button>}
        </div>
      </form>
    );
  }

  return (
    <>
      <h2>My citizen identity</h2>
      {saved && <div className="alert ok">{saved}</div>}
      {error && <div className="alert error">{error}</div>}
      {identity.status === 'pending' && <div className="alert info">Awaiting verification by an officer. You can still edit your details until it is verified. This page updates automatically. <button type="button" className="link-btn" onClick={refresh}>Check now</button></div>}
      {identity.status === 'verified' && <div className="alert ok">Your identity has been verified{identity.reviewedAt ? ` on ${fmtDate(identity.reviewedAt)}` : ''}.{identity.remarks ? ` Officer note: ${identity.remarks}` : ''}</div>}
      {identity.status === 'rejected' && <div className="alert error">Your identity request was rejected. {identity.remarks ? `Reason: ${identity.remarks}.` : 'No reason was provided.'} Please correct your details and resubmit.</div>}
      <div className="card">
        <div className="row between"><h3>{identity.fullName}</h3><StatusBadge status={identity.status} /></div>
        <p className="muted">Reference {identity.referenceNo}</p>
        <dl className="details">
          <dt>CNIC</dt><dd>{identity.cnic.replace(/^(\d{5})(\d{7})(\d)$/, '$1-$2-$3')}</dd>
          <dt>Father&apos;s name</dt><dd>{identity.fatherName}</dd>
          <dt>Date of birth</dt><dd>{fmtDay(identity.dateOfBirth)}</dd>
          <dt>Gender</dt><dd>{identity.gender}</dd>
          <dt>Marital status</dt><dd>{identity.maritalStatus}</dd>
          <dt>Address</dt><dd>{identity.address}</dd>
          <dt>District</dt><dd>{identity.district}</dd>
          <dt>Citizenship</dt>
          <dd>
            {identity.citizenshipStatus === 'verified' ? <span className="badge badge-verified">Verified</span>
              : citizenship && ['submitted', 'under_review', 'info_required'].includes(citizenship.status)
                ? <Link to={`/applications/${citizenship.id}`}>Application in progress ({citizenship.referenceNo})</Link>
                : <span className="muted">Not yet registered</span>}
          </dd>
        </dl>
        <div className="row">
          {identity.status !== 'verified' && <button className="btn secondary" onClick={() => setEditing(true)}>Edit details</button>}
          {identity.status === 'verified' && <Link className="btn secondary" to="/services/identity_correction">Request a correction</Link>}
          {identity.status === 'verified' && identity.citizenshipStatus !== 'verified' && !citizenship && <Link className="btn" to="/services/citizenship_registration">Register citizenship</Link>}
          {identity.status === 'verified' && <Link className="btn" to="/services">Apply for services</Link>}
        </div>
      </div>
    </>
  );
}
