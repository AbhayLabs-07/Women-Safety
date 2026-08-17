import { useState } from 'react';
import { apiClient } from '../api/client';

const TestRunner = () => {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState('');

  const runTests = async () => {
    setLoading(true);
    setResults(null);
    setError('');
    try {
      const res = await apiClient.post('/debug/run-tests');
      setResults(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to execute tests.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="panel-title">E2E Test Runner</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Trigger and inspect backend pytest suite results directly from the dashboard.
      </p>

      {error && <div className="panel text-error">{error}</div>}

      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <h3>Test Suite Status</h3>
          <button className="btn btn-primary" onClick={runTests} disabled={loading}>
            {loading ? 'Running Tests...' : 'RUN PYTEST'}
          </button>
        </div>

        {results && (
          <div>
            <div style={{ marginBottom: 15 }}>
              Status: <span style={{ fontWeight: 'bold', color: results.exit_code === 0 ? 'var(--success)' : 'var(--error)' }}>
                {results.exit_code === 0 ? 'ALL PASSED' : `FAILED (Exit Code: ${results.exit_code})`}
              </span>
            </div>
            {results.stdout && (
              <div>
                <h4>Standard Output (stdout)</h4>
                <pre className="code-block" style={{ maxHeight: '400px', overflowY: 'auto', background: '#1e1e1e', color: '#f8f8f2', padding: '15px', borderRadius: '8px' }}>
                  {results.stdout}
                </pre>
              </div>
            )}
            {results.stderr && (
              <div style={{ marginTop: 15 }}>
                <h4>Standard Error (stderr)</h4>
                <pre className="code-block text-error" style={{ maxHeight: '200px', overflowY: 'auto', background: '#1e1e1e', color: '#ff5555', padding: '15px', borderRadius: '8px' }}>
                  {results.stderr}
                </pre>
              </div>
            )}
          </div>
        )}

        {!results && !loading && (
          <div className="text-muted text-center" style={{ padding: '40px' }}>
            Click "RUN PYTEST" to execute the test suite.
          </div>
        )}
      </div>
    </div>
  );
};

export default TestRunner;
