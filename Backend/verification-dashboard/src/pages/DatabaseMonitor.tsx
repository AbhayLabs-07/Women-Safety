import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const DatabaseMonitor = () => {
  const [summary, setSummary] = useState<any>(null);
  const [selectedCollection, setSelectedCollection] = useState<string>('users');
  const [collectionData, setCollectionData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchSummary = async () => {
    try {
      const res = await apiClient.get('/debug/db-summary');
      setSummary(res.data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const fetchCollection = async (coll: string) => {
    setLoading(true);
    setSelectedCollection(coll);
    try {
      const res = await apiClient.get(`/debug/db/${coll}`);
      setCollectionData(res.data);
      setError('');
    } catch (err: any) {
      setError(err.message);
      setCollectionData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
    fetchCollection('users');
  }, []);

  return (
    <div>
      <h1 className="panel-title">Database Monitor (Debug)</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        This page uses a secure, development-only debug router to safely inspect MongoDB state without exposing credentials to the frontend.
      </p>

      {error && <div className="panel text-error">{error}</div>}

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        {summary && Object.entries(summary).map(([key, count]) => (
          <div key={key} className="panel" style={{ textAlign: 'center', cursor: 'pointer', borderColor: selectedCollection === key ? 'var(--accent)' : 'var(--border-color)' }} onClick={() => fetchCollection(key)}>
            <div className="text-muted" style={{ textTransform: 'capitalize' }}>{key}</div>
            <div style={{ fontSize: '2rem', fontWeight: 600 }}>{count as number}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <h3>{selectedCollection} ({collectionData?.count || 0})</h3>
          <button className="btn btn-primary" onClick={() => fetchCollection(selectedCollection)} disabled={loading}>
            {loading ? 'Refreshing...' : 'REFRESH NOW'}
          </button>
        </div>

        {collectionData && (
          <div style={{ overflowX: 'auto' }}>
            <pre className="code-block" style={{ maxHeight: '500px', overflowY: 'auto' }}>
              {JSON.stringify(collectionData.records, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default DatabaseMonitor;
