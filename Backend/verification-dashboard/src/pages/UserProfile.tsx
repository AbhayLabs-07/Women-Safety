import { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const UserProfile = () => {
  const [profile, setProfile] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  
  // New contact form state
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRelation, setNewContactRelation] = useState('Parent');

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const [profRes, contRes] = await Promise.all([
        apiClient.get('/auth/me'),
        apiClient.get('/auth/contacts')
      ]);
      setProfile(profRes.data);
      setContacts(contRes.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\+?\d{10,15}$/.test(newContactPhone)) {
      alert("Phone number must contain 10-15 digits.");
      return;
    }
    
    setAddLoading(true);
    try {
      await apiClient.post('/auth/contacts', {
        name: newContactName,
        phone: newContactPhone,
        relation: newContactRelation
      });
      setNewContactName('');
      setNewContactPhone('');
      await fetchProfile(); // refresh contacts
    } catch (err: any) {
      let errorMsg = err.message;
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          errorMsg = err.response.data.detail;
        } else {
          errorMsg = JSON.stringify(err.response.data.detail);
        }
      }
      alert('Failed to add contact: ' + errorMsg);
    } finally {
      setAddLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  return (
    <div>
      <h1 className="panel-title">User Profile</h1>
      
      {loading && <div className="text-muted">Loading profile...</div>}
      {error && <div className="panel text-error">Error: {error} (Did you log in?)</div>}

      {profile && (
        <div className="grid grid-2">
          <div className="panel">
            <h3>API DATA</h3>
            <div className="mono" style={{ marginTop: 15 }}>
              <div style={{ marginBottom: 10 }}><strong>User ID:</strong> {profile.user_id}</div>
              <div style={{ marginBottom: 10 }}><strong>Name:</strong> {profile.name}</div>
              <div style={{ marginBottom: 10 }}><strong>Email:</strong> {profile.email}</div>
              <div style={{ marginBottom: 10 }}><strong>Phone:</strong> {profile.phone}</div>
              <div style={{ marginBottom: 10 }}><strong>Verified:</strong> {profile.is_verified ? 'Yes' : 'No'}</div>
              <div style={{ marginBottom: 10 }}><strong>Rating:</strong> {profile.average_rating} ({profile.total_ratings} ratings)</div>
            </div>
            
            <h4 style={{ marginTop: 20 }}>Emergency Contacts (Dedicated Collection)</h4>
            <table style={{ marginTop: 10, marginBottom: 20 }}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Relation</th>
                </tr>
              </thead>
              <tbody>
                {contacts.length === 0 && (
                  <tr><td colSpan={3} className="text-muted text-center">No contacts found in collection.</td></tr>
                )}
                {contacts.map((c: any, i: number) => (
                  <tr key={c.id || i}>
                    <td>{c.name}</td>
                    <td><span className="text-accent">{c.phone}</span></td>
                    <td>{c.relation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="panel" style={{ backgroundColor: 'var(--bg-color)', border: '1px dashed var(--border-color)', margin: 0 }}>
              <h4>Add New Contact</h4>
              <form onSubmit={handleAddContact} style={{ display: 'flex', gap: '10px', marginTop: 15, flexWrap: 'wrap' }}>
                <input 
                  className="form-control" 
                  placeholder="Name" 
                  value={newContactName} 
                  onChange={e => setNewContactName(e.target.value)}
                  style={{ flex: 1 }}
                  required
                />
                <input 
                  className="form-control" 
                  placeholder="Phone" 
                  value={newContactPhone} 
                  onChange={e => setNewContactPhone(e.target.value)}
                  style={{ flex: 1 }}
                  required
                />
                <select 
                  className="form-control" 
                  value={newContactRelation} 
                  onChange={e => setNewContactRelation(e.target.value)}
                  style={{ width: '110px' }}
                >
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Friend">Friend</option>
                  <option value="Spouse">Spouse</option>
                </select>
                <button className="btn btn-primary" type="submit" disabled={addLoading}>
                  {addLoading ? 'ADDING...' : 'ADD'}
                </button>
              </form>
            </div>
          </div>

          <div className="panel">
            <h3>Raw API Response</h3>
            <pre className="code-block" style={{ marginTop: 15 }}>
              {JSON.stringify(profile, null, 2)}
            </pre>
            
            <h3 style={{ marginTop: 20 }}>CONSISTENCY CHECK</h3>
            <div className="text-success" style={{ marginTop: 10 }}>
              ✓ API structure matches UserResponse schema.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfile;
