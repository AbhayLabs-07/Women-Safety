import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const SOS = () => {
  const [activeAlerts, setActiveAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Form state
  const [locationAddress, setLocationAddress] = useState('Near Kandivali Station East, Mumbai');
  const [alertMessage, setAlertMessage] = useState('I feel unsafe near the train station');
  const [latitude, setLatitude] = useState(19.2056);
  const [longitude, setLongitude] = useState(72.8656);

  const fetchActiveAlerts = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/sos/active');
      setActiveAlerts(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerSOS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationAddress) return;
    
    setTriggerLoading(true);
    try {
      await apiClient.post('/sos/trigger', {
        latitude: Number(latitude),
        longitude: Number(longitude),
        location_address: locationAddress,
        alert_message: alertMessage || undefined
      });
      await fetchActiveAlerts();
    } catch (err: any) {
      setError('Failed to trigger SOS: ' + (err.response?.data?.detail || err.message));
    } finally {
      setTriggerLoading(false);
    }
  };

  const handleResolveSOS = async (sosId: string) => {
    try {
      await apiClient.put(`/sos/${sosId}/resolve`);
      await fetchActiveAlerts();
    } catch (err: any) {
      setError('Failed to resolve SOS: ' + (err.response?.data?.detail || err.message));
    }
  };

  useEffect(() => {
    fetchActiveAlerts();
  }, []);

  return (
    <div>
      <h1 className="panel-title" style={{ color: 'var(--error)' }}>SOS Emergency</h1>
      
      {error && <div className="panel text-error">{error}</div>}

      <div className="grid grid-2">
        <div className="panel" style={{ border: '1px solid var(--error)' }}>
          <h3 style={{ color: 'var(--error)' }}>Trigger SOS Alert</h3>
          <p className="text-muted" style={{ marginBottom: 15, fontSize: '0.9rem' }}>
            This simulates pressing the physical SOS button on the app. It records coordinates and sends emergency notifications to contacts.
          </p>
          
          <form onSubmit={handleTriggerSOS}>
            <div className="form-group">
              <label className="form-label">Location Address</label>
              <input 
                className="form-control" 
                value={locationAddress} 
                onChange={e => setLocationAddress(e.target.value)}
                required
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Alert Message (Optional)</label>
              <input 
                className="form-control" 
                value={alertMessage} 
                onChange={e => setAlertMessage(e.target.value)}
              />
            </div>
            
            <div style={{ display: 'flex', gap: '15px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Latitude</label>
                <input 
                  type="number"
                  step="0.0001"
                  className="form-control" 
                  value={latitude} 
                  onChange={e => setLatitude(parseFloat(e.target.value))}
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Longitude</label>
                <input 
                  type="number"
                  step="0.0001"
                  className="form-control" 
                  value={longitude} 
                  onChange={e => setLongitude(parseFloat(e.target.value))}
                />
              </div>
            </div>
            
            <button 
              className="btn btn-primary" 
              type="submit" 
              disabled={triggerLoading}
              style={{ width: '100%', backgroundColor: 'var(--error)', borderColor: 'var(--error)' }}
            >
              {triggerLoading ? 'TRIGGERING...' : '🚨 TRIGGER EMERGENCY SOS'}
            </button>
          </form>
        </div>

        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <h3>Active System Alerts</h3>
            <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }} onClick={fetchActiveAlerts}>
              Refresh
            </button>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {activeAlerts.map(alert => (
              <div key={alert.id} className="panel" style={{ backgroundColor: 'var(--bg-color)', margin: 0, borderLeft: '4px solid var(--error)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div>
                    <strong className="text-error" style={{ fontSize: '1.1rem' }}>User: {alert.user_id}</strong>
                    <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                      Triggered: {new Date(alert.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span style={{ backgroundColor: 'var(--error)', color: 'white', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                      {alert.status}
                    </span>
                  </div>
                </div>
                
                <div style={{ marginBottom: 10 }}>
                  <div style={{ color: 'var(--text-main)' }}><strong>Message:</strong> {alert.alert_message}</div>
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>📍 {alert.location_address}</div>
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>Coordinates: {alert.latitude}, {alert.longitude}</div>
                </div>
                
                <button 
                  className="btn" 
                  style={{ width: '100%', backgroundColor: 'var(--success)', color: 'black', border: 'none' }}
                  onClick={() => handleResolveSOS(alert.id)}
                >
                  MARK AS RESOLVED
                </button>
              </div>
            ))}
            
            {!loading && activeAlerts.length === 0 && (
              <div className="text-muted" style={{ textAlign: 'center', padding: '30px 0' }}>
                🟢 No active SOS alerts in the system.
              </div>
            )}
            {loading && <div className="text-muted">Loading active alerts...</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SOS;
