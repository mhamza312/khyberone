import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate } from '../api.js';

export default function Certificate() {
  const { id } = useParams();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api(`/api/citizen/applications/${id}/certificate`).then((d) => setC(d.certificate)).catch((e) => setError(e.message)); }, [id]);

  if (error) return <div className="alert error">{error}</div>;
  if (!c) return <p className="muted">Loading...</p>;

  return (
    <>
      <div className="row between no-print">
        <Link to={`/applications/${id}`}>&larr; Back to application</Link>
        <button className="btn" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
      <article className="certificate">
        <p className="cert-region">Khyber Pakhtunkhwa</p>
        <h1>{c.title}</h1>
        <p className="cert-no">Certificate no. <b>{c.certificateNo}</b></p>
        <p>This is to certify that the following record has been verified and approved.</p>
        <dl className="details">
          <div className="detail-row"><dt>Issued to</dt><dd>{c.holder.fullName}</dd></div>
          {c.holder.fatherName && <div className="detail-row"><dt>Father&apos;s name</dt><dd>{c.holder.fatherName}</dd></div>}
          {c.holder.cnic && <div className="detail-row"><dt>CNIC</dt><dd>{c.holder.cnic}</dd></div>}
          {c.details.map((r) => (<div key={r.label} className="detail-row"><dt>{r.label}</dt><dd>{r.value}</dd></div>))}
        </dl>
        {c.members && c.members.length > 0 && (
          <>
            <h3>Registered family members</h3>
            <table><thead><tr><th>Name</th><th>Relation</th><th>Date of birth</th></tr></thead>
              <tbody>{c.members.map((m, i) => <tr key={i}><td>{m.fullName}</td><td>{m.relation}</td><td>{m.dateOfBirth}</td></tr>)}</tbody></table>
          </>
        )}
        <p className="cert-foot">Issued on {fmtDate(c.issuedAt)} &middot; Application {c.referenceNo}<br />
          Authenticity can be verified online by entering the certificate number under &ldquo;Track&rdquo;.</p>
      </article>
    </>
  );
}
