import { useState, useEffect } from 'react';
import axios from 'axios';

const SystemHealth = () => {
  const [fastApiHealth, setFastApiHealth] = useState<any>(null);
  const [mongoStatus, setMongoStatus] = useState<string>('UNKNOWN');
  const [lastSync, setLastSync] = useState<string>('');

  const checkHealth = async () => {
    // Check FastAPI
    try {
      const start = Date.now();
      const res = await axios.get('http://127.0.0.1:8000/health');
      const time = Date.now() - start;
      setFastApiHealth({ status: 'ONLINE', data: res.data, time, code: res.status });
      if (res.data.database === 'connected') {
        setMongoStatus('CONNECTED');
      } else {
        setMongoStatus('ERROR');
      }
    } catch (err: any) {
      setFastApiHealth({ status: 'OFFLINE', error: err.message, code: err.response?.status });
      setMongoStatus('ERROR');
    }



    setLastSync(new Date().toLocaleTimeString());
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 5000); // Live sync every 5 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <h1 className="panel-title">System Health</h1>
      
      <div className="grid grid-3">
        {/* FastAPI Status */}
        <div className="panel">
          <h3 className="text-muted">FastAPI</h3>
          <h2 className={fastApiHealth?.status === 'ONLINE' ? 'text-success' : 'text-error'}>
            ● {fastApiHealth?.status || 'CHECKING...'}
          </h2>
          {fastApiHealth?.status === 'ONLINE' && (
            <div className="mono" style={{ marginTop: 10 }}>
              <div>{fastApiHealth.code} OK</div>
              <div>{fastApiHealth.time} ms</div>
              <pre className="code-block" style={{ marginTop: 10 }}>
                {JSON.stringify(fastApiHealth.data, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* WhatsApp Notification Service */}
        <div className="panel">
          <h3 className="text-muted">WhatsApp Notification</h3>
          {fastApiHealth?.status === 'ONLINE' && fastApiHealth?.data?.notification_service ? (
            <div>
              <h2 className={
                fastApiHealth.data.notification_service.status === 'UNCONFIGURED' ? 'text-error' : 'text-success'
              }>
                ● {fastApiHealth.data.notification_service.status}
              </h2>
              <div className="mono text-muted" style={{ marginTop: 10, fontSize: '0.85rem' }}>
                <div>Provider: {fastApiHealth.data.notification_service.provider}</div>
              </div>
            </div>
          ) : (
            <h2 className="text-muted">● UNKNOWN</h2>
          )}
        </div>

        {/* MongoDB Status */}
        <div className="panel">
          <h3 className="text-muted">MongoDB</h3>
          <h2 className={mongoStatus === 'CONNECTED' ? 'text-success' : 'text-error'}>
            ● {mongoStatus}
          </h2>
          <div className="text-muted" style={{ marginTop: 20 }}>
            Last Sync: {lastSync}
          </div>
          <button className="btn btn-primary" onClick={checkHealth} style={{ marginTop: 15 }}>
            REFRESH NOW
          </button>
        </div>
      </div>
    </div>
  );
};

export default SystemHealth;
