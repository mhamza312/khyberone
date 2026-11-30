import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { PORTAL_REGION } from '../constants.js';

const HIGHLIGHTS = [
  { title: 'Identity & Citizenship', text: 'Register your citizen identity, verify your citizenship and request corrections.', to: '/services' },
  { title: 'Birth, Death & Family', text: 'Register births, deaths and marriages and maintain your family records.', to: '/services' },
  { title: 'Certificates', text: 'Apply for domicile, residency, character and income certificates online.', to: '/services' },
  { title: 'Complaints', text: 'Report problems in twelve public-service categories and follow each one to resolution.', to: '/complaints/new' },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ref, setRef] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (ref.trim()) navigate(`/track/${encodeURIComponent(ref.trim())}`);
  };

  return (
    <>
      <section className="hero">
        <h1>Citizen services for {PORTAL_REGION}, in one place.</h1>
        <p className="lead">
          Register your identity, apply for certificates and civil registrations, submit complaints and follow every request
          from submission to decision.
        </p>
        <div className="row center-row">
          {user
            ? <Link className="btn" to={user.role === 'admin' ? '/admin' : '/dashboard'}>{user.role === 'admin' ? 'Open admin console' : 'Go to my dashboard'}</Link>
            : <><Link className="btn" to="/register">Create an account</Link><Link className="btn secondary" to="/login">Sign in</Link></>}
          <Link className="btn secondary" to="/services">Browse services</Link>
        </div>
      </section>

      <section className="grid-cards">
        {HIGHLIGHTS.map((h) => (
          <Link key={h.title} to={h.to} className="card service-card plain-link">
            <h3>{h.title}</h3>
            <p className="muted">{h.text}</p>
          </Link>
        ))}
      </section>

      <form className="card track-box" onSubmit={submit}>
        <label htmlFor="ref">Track an application, certificate or complaint</label>
        <div className="row">
          <input id="ref" placeholder="e.g. APP-2026-123456, CERT-2026-123456 or KP-2026-123456" value={ref} onChange={(e) => setRef(e.target.value)} />
          <button className="btn" type="submit">Track</button>
        </div>
      </form>
    </>
  );
}
