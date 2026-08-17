import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const Matching = () => {
  const [journeys, setJourneys] = useState<any[]>([]);
  const [selectedJourney, setSelectedJourney] = useState<string>('');
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [matchLoading, setMatchLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchJourneysAndMatches = async () => {
    setLoading(true);
    try {
      const [jRes, mRes] = await Promise.all([
        apiClient.get('/journeys'),
        apiClient.get('/matches')
      ]);
      setJourneys(jRes.data);
      if (jRes.data.length > 0) {
        setSelectedJourney(jRes.data[0].id);
      }
      setMatches(mRes.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFindMatches = async () => {
    if (!selectedJourney) return;
    setMatchLoading(true);
    try {
      await apiClient.post('/matches/find', { journey_id: selectedJourney });
      // Fetch matches again to get the updated list
      const mRes = await apiClient.get('/matches');
      setMatches(mRes.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setMatchLoading(false);
    }
  };

  const handleCreateTestJourney = async () => {
    setLoading(true);
    try {
      await apiClient.post('/journeys', {
        source: 'Thakur College',
        destination: 'Virar',
        departure_time: '19:00',
        segments: [{ from: 'Thakur College', to: 'Virar', transport: 'Train' }]
      });
      await fetchJourneysAndMatches();
    } catch (err: any) {
      setError('Failed to create test journey: ' + (err.response?.data?.detail || err.message));
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJourneysAndMatches();
  }, []);

  return (
    <div>
      <h1 className="panel-title">Companion Matching</h1>
      
      {error && <div className="panel text-error">{error}</div>}

      <div className="grid grid-2">
        <div className="panel">
          <h3>Find Matches</h3>
          <p className="text-muted" style={{ marginBottom: 15, fontSize: '0.9rem' }}>
            Select one of your active journeys to find compatible companions. The matching algorithm runs on the backend and compares route, time, and transport.
          </p>
          
          <div className="form-group">
            <label className="form-label">Select Journey</label>
            <select 
              className="form-control" 
              value={selectedJourney} 
              onChange={e => setSelectedJourney(e.target.value)}
              disabled={loading || journeys.length === 0}
            >
              {journeys.length === 0 && <option>No active journeys found...</option>}
              {journeys.map(j => (
                <option key={j.id} value={j.id}>
                  {j.source} → {j.destination} ({j.departure_time})
                </option>
              ))}
            </select>
          </div>
          
          
          <button 
            className="btn btn-primary" 
            onClick={handleFindMatches} 
            disabled={!selectedJourney || matchLoading}
            style={{ width: '100%', marginBottom: 10 }}
          >
            {matchLoading ? 'RUNNING ALGORITHM...' : 'FIND COMPANION MATCHES'}
          </button>

          {journeys.length === 0 && (
            <button 
              className="btn" 
              onClick={handleCreateTestJourney}
              style={{ width: '100%', backgroundColor: 'var(--bg-color)', color: 'var(--accent)', border: '1px dashed var(--accent)' }}
            >
              + Create Test Journey Automatically
            </button>
          )}
        </div>

        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <h3>My Matches</h3>
            <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }} onClick={fetchJourneysAndMatches}>
              Refresh
            </button>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {matches.map(m => (
              <div key={m.id} className="panel" style={{ backgroundColor: 'var(--bg-color)', margin: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: 10, marginBottom: 10 }}>
                  <div>
                    <strong className="text-accent" style={{ fontSize: '1.1rem' }}>{m.user_2_name || m.user_2_id}</strong>
                    <div className="text-muted" style={{ fontSize: '0.85rem' }}>Status: {m.status}</div>
                  </div>
                  <div style={{ textAlign: 'right', minWidth: '150px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
                      <div style={{ flex: 1, backgroundColor: 'var(--border-color)', height: '8px', borderRadius: '4px', overflow: 'hidden', minWidth: '80px' }}>
                        <div style={{ 
                          width: `${m.compatibility_score}%`, 
                          backgroundColor: m.compatibility_score > 80 ? 'var(--success)' : m.compatibility_score > 50 ? 'var(--warning)' : 'var(--error)', 
                          height: '100%' 
                        }}></div>
                      </div>
                      <div className="text-success" style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{m.compatibility_score}%</div>
                    </div>
                    <div className="text-warning" style={{ fontSize: '0.85rem', marginTop: '5px' }}>★ {m.user_2_rating} / 5.0</div>
                  </div>
                </div>
                
                <div className="mono text-muted" style={{ fontSize: '0.85rem' }}>
                  <div style={{ marginBottom: 8, color: 'var(--text-main)' }}>VALUE RETURNED BY BACKEND</div>
                  <div>Shared Source: {m.shared_source ? 'Yes' : 'No'}</div>
                  <div>Shared Dest: {m.shared_destination ? 'Yes' : 'No'}</div>
                  <div>Time Diff: {m.time_difference_minutes} mins</div>
                  <div>Modes: {m.matched_transport_modes?.join(', ') || 'None'}</div>
                </div>
              </div>
            ))}
            {!loading && matches.length === 0 && <div className="text-muted">No matches found yet. Try finding some!</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Matching;
