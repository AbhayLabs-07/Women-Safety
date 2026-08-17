import React, { useState } from 'react';
import { apiClient } from '../api/client';

const Authentication = () => {
  // Login State
  const [userId, setUserId] = useState('TCET001');
  const [password, setPassword] = useState('password123');
  const [status, setStatus] = useState<any>(null);
  const [tests, setTests] = useState<any[]>([]);

  // Register State
  const [regUserId, setRegUserId] = useState('TCET099');
  const [regName, setRegName] = useState('Riya Yadav');
  const [regEmail, setRegEmail] = useState('riya.yadav@example.com');
  const [regPhone, setRegPhone] = useState('+919876543299');
  const [regPassword, setRegPassword] = useState('password123');
  const [regStatus, setRegStatus] = useState<any>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/auth/login', { user_id: userId, password });
      setStatus({ success: true, data: res.data });
      localStorage.setItem('access_token', res.data.access_token);
    } catch (err: any) {
      setStatus({ success: false, error: err.response?.data || err.message });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/auth/register', {
        user_id: regUserId,
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
      });
      setRegStatus({ success: true, data: res.data });
      // Pre-fill login panel with newly created user
      setUserId(regUserId);
      setPassword(regPassword);
    } catch (err: any) {
      setRegStatus({ success: false, error: err.response?.data || err.message });
    }
  };

  const runNegativeTest = async (testName: string, testUserId: string, testPass: string, expectedStatus: number) => {
    try {
      const res = await apiClient.post('/auth/login', { user_id: testUserId, password: testPass });
      setTests(prev => [{ name: testName, pass: false, expected: expectedStatus, actual: res.status }, ...prev]);
    } catch (err: any) {
      const actualStatus = err.response?.status || 500;
      const passed = actualStatus === expectedStatus;
      setTests(prev => [{ name: testName, pass: passed, expected: expectedStatus, actual: actualStatus }, ...prev]);
    }
  };

  return (
    <div>
      <h1 className="panel-title">Authentication & User Management</h1>
      
      <div className="grid grid-2">
        {/* Register Panel */}
        <div className="panel">
          <h3>Create & Save User in MongoDB</h3>
          <form onSubmit={handleRegister} style={{ marginTop: 15 }}>
            <div className="form-group">
              <label className="form-label">User ID</label>
              <input className="form-control" value={regUserId} onChange={e => setRegUserId(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-control" value={regName} onChange={e => setRegName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="form-control" value={regEmail} onChange={e => setRegEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input className="form-control" value={regPhone} onChange={e => setRegPhone(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input type="password" className="form-control" value={regPassword} onChange={e => setRegPassword(e.target.value)} required />
            </div>
            <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>
              SAVE USER TO MONGODB
            </button>
          </form>

          {regStatus && (
            <div className="panel" style={{ marginTop: 20, backgroundColor: 'var(--bg-color)' }}>
              <div className="mono">
                Save Status: <span className={regStatus.success ? 'text-success' : 'text-error'}>{regStatus.success ? 'SUCCESS - SAVED IN MONGODB' : 'FAILED'}</span>
              </div>
              {regStatus.success ? (
                <div className="mono" style={{ marginTop: 10, fontSize: '0.85rem' }}>
                  <div>User ID: {regStatus.data.user_id}</div>
                  <div>Name: {regStatus.data.name}</div>
                  <div>Email: {regStatus.data.email}</div>
                  <div>Phone: {regStatus.data.phone}</div>
                  <div>Verified: {String(regStatus.data.is_verified)}</div>
                </div>
              ) : (
                <pre className="code-block" style={{ marginTop: 10 }}>
                  {JSON.stringify(regStatus.error, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Login & Testing Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="panel">
            <h3>Login Panel</h3>
            <form onSubmit={handleLogin} style={{ marginTop: 15 }}>
              <div className="form-group">
                <label className="form-label">User ID</label>
                <input className="form-control" value={userId} onChange={e => setUserId(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} />
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>LOGIN</button>
            </form>

            {status && (
              <div className="panel" style={{ marginTop: 20, backgroundColor: 'var(--bg-color)' }}>
                <div className="mono">
                  Login Status: <span className={status.success ? 'text-success' : 'text-error'}>{status.success ? 'SUCCESS' : 'FAILED'}</span>
                </div>
                {status.success ? (
                  <div className="mono" style={{ marginTop: 10 }}>
                    <div>Token: RECEIVED</div>
                    <div>Authenticated User: {status.data.user_id}</div>
                  </div>
                ) : (
                  <pre className="code-block" style={{ marginTop: 10 }}>
                    {JSON.stringify(status.error, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="panel">
            <h3>Negative Tests</h3>
            <div className="grid" style={{ marginTop: 15 }}>
              <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }} 
                onClick={() => runNegativeTest('Invalid Password', 'TCET001', 'wrongpass', 401)}>
                Test Invalid Password
              </button>
              <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }}
                onClick={() => runNegativeTest('Invalid User ID', 'INVALID001', 'password123', 401)}>
                Test Invalid User ID
              </button>
            </div>

            {tests.length > 0 && (
              <div style={{ marginTop: 20 }}>
                {tests.map((t, i) => (
                  <div key={i} className="panel" style={{ backgroundColor: 'var(--bg-color)', padding: 10, marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{t.name}</strong>
                      <span className={t.pass ? 'text-success' : 'text-error'}>{t.pass ? 'PASS' : 'FAIL'}</span>
                    </div>
                    <div className="mono text-muted" style={{ fontSize: '0.85rem', marginTop: 5 }}>
                      Expected: {t.expected} | Actual: {t.actual}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Authentication;
