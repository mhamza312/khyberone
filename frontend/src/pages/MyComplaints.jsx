import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ComplaintTable from '../components/ComplaintTable.jsx';

export default function MyComplaints() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/api/complaints?limit=100').then(setData).catch((e) => setError(e.message)); }, []);
  return (
    <>
      <div className="row between"><h2>My complaints</h2><Link className="btn" to="/complaints/new">New complaint</Link></div>
      {error && <div className="alert error">{error}</div>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data && <ComplaintTable items={data.items} />}
    </>
  );
}
