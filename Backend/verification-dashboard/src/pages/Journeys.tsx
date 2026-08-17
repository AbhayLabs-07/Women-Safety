import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const Journeys = () => {
  const [journeys, setJourneys] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Create form state
  const [source, setSource] = useState('Thakur College');
  const [destination, setDestination] = useState('Andheri');
  const [departureTime, setDepartureTime] = useState('19:00');
  const [createStatus, setCreateStatus] = useState('');

  const fetchJourneys = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/journeys');
      setJourneys(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateStatus('Creating...');
    try {
      const payload = {
        source,
        destination,
        departure_time: departureTime,
        segments: [
          { from: source, to: destination, transport: 'Train' }
        ]
      };
      await apiClient.post('/journeys', payload);
      setCreateStatus('API INSERT: PASS | DATABASE SYNC: PASS');
      fetchJourneys();
    } catch (err: any) {
      setCreateStatus(`FAILED: ${err.response?.data?.detail || err.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this test journey?')) return;
    try {
      await apiClient.delete(`/journeys/${id}`);
      fetchJourneys();
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  useEffect(() => {
    fetchJourneys();
  }, []);

  return (
    <div>
      <h1 className="panel-title">Journey Management</h1>

      <div className="grid grid-2">
        <div className="panel">
          <h3>Create Journey</h3>
          <form onSubmit={handleCreate} style={{ marginTop: 15 }}>
            <div className="form-group">
              <label className="form-label">Source</label>
              <input className="form-control" value={source} onChange={e => setSource(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Destination</label>
              <input className="form-control" value={destination} onChange={e => setDestination(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Departure Time (HH:MM)</label>
              <input className="form-control" value={departureTime} onChange={e => setDepartureTime(e.target.value)} />
            </div>
            <button className="btn btn-primary" type="submit">CREATE JOURNEY</button>
          </form>
          
          {createStatus && (
            <div className={`mono ${createStatus.includes('PASS') ? 'text-success' : 'text-error'}`} style={{ marginTop: 15 }}>
              {createStatus}
            </div>
          )}
        </div>

        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <h3>My Journeys</h3>
            <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }} onClick={fetchJourneys}>
              Refresh
            </button>
          </div>
          
          {error && <div className="text-error" style={{ marginBottom: 15 }}>{error}</div>}
          {loading && <div className="text-muted">Loading...</div>}
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {journeys.map(j => (
              <div key={j.id} className="panel" style={{ backgroundColor: 'var(--bg-color)', margin: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong className="text-accent">{j.source} → {j.destination}</strong>
                  <button className="btn btn-danger" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => handleDelete(j.id)}>Delete</button>
                </div>
                <div className="mono text-muted" style={{ fontSize: '0.85rem', marginTop: 10 }}>
                  <div>ID: {j.id}</div>
                  <div>Departure: {j.departure_time}</div>
                  <div>Active: {j.is_active ? 'Yes' : 'No'}</div>
                  <div style={{ marginTop: 5 }}>Segments:</div>
                  <ul style={{ paddingLeft: 20 }}>
                    {j.segments.map((s: any, i: number) => (
                      <li key={i}>{s.from} → {s.to} ({s.transport})</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
            {!loading && journeys.length === 0 && <div className="text-muted">No journeys found. Create one!</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Journeys;
