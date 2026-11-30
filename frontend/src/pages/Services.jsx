import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

const MODULES = [
  { title: 'Citizen Identity Registration', text: 'Register and manage your identity record (CNIC, name, date of birth, address) for verification.', to: '/identity', cta: 'Open identity' },
  { title: 'Family Records', text: 'Maintain the members of your family; used for the family registration certificate.', to: '/family', cta: 'Manage family' },
  { title: 'Citizen Profile', text: 'Keep your contact details up to date.', to: '/profile', cta: 'Open profile' },
  { title: 'Application Tracking', text: 'Check the status of any application or verify a certificate number.', to: '/track', cta: 'Track / verify' },
  { title: 'Submit a Complaint', text: 'Report an issue in one of twelve public-service categories, with supporting documents.', to: '/complaints/new', cta: 'File complaint' },
];

export default function Services() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/citizen/services', { auth: false }).then((d) => setItems(d.items)).catch((e) => setError(e.message));
  }, []);

  const groups = items ? items.reduce((acc, s) => { (acc[s.category] = acc[s.category] || []).push(s); return acc; }, {}) : {};

  return (
    <>
      <h2>Services</h2>
      <p className="muted">You will be asked to sign in or register before you can submit or manage any citizen information.</p>

      <h3 className="section-title">Records &amp; tracking</h3>
      <div className="grid-cards">
        {MODULES.map((m) => (
          <div className="card service-card" key={m.title}>
            <h3>{m.title}</h3><p className="muted">{m.text}</p>
            <Link className="btn small" to={m.to}>{m.cta}</Link>
          </div>
        ))}
      </div>

      {error && <div className="alert error">{error}</div>}
      {!items && !error && <p className="muted">Loading services...</p>}
      {Object.entries(groups).map(([category, list]) => (
        <section key={category}>
          <h3 className="section-title">{category}</h3>
          <div className="grid-cards">
            {list.map((s) => (
              <div className="card service-card" key={s.type}>
                <h3>{s.title}</h3>
                <p className="muted">{s.description}</p>
                <p className="small-text muted">{s.requires === 'verified' ? 'Requires a verified identity' : 'Requires a registered identity'}</p>
                <Link className="btn small" to={`/services/${s.type}`}>Apply</Link>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
