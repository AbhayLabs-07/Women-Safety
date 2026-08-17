import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const AdminVerification = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Add User Form State
  const [newUserId, setNewUserId] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin/users');
      setUsers(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleVerification = async (userId: string, currentStatus: boolean) => {
    try {
      await apiClient.put(`/admin/users/${userId}/verify?is_verified=${!currentStatus}`);
      await fetchUsers();
    } catch (err: any) {
      alert('Failed to update verification status: ' + (err.response?.data?.detail || err.message));
    }
  };

  const deleteUser = async (userId: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete user ${userId}?`)) return;
    try {
      await apiClient.delete(`/admin/users/${userId}`);
      await fetchUsers();
    } catch (err: any) {
      alert('Failed to delete user: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    try {
      await apiClient.post('/admin/users', {
        user_id: newUserId,
        name: newName,
        email: newEmail,
        phone: newPhone,
        password: newPassword
      });
      alert(`Successfully created user ${newUserId}!`);
      // Reset form
      setNewUserId('');
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      await fetchUsers();
    } catch (err: any) {
      alert('Failed to add user: ' + (err.response?.data?.detail || err.message));
    } finally {
      setAddLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <div>
      <h1 className="panel-title">Admin Verification Dashboard</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Review registered users and toggle their verification status. Unverified users will not be matched for safe travel companions.
      </p>

      {error && <div className="panel text-error">{error}</div>}

      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <h3>Registered Users ({users.length})</h3>
          <button className="btn" style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }} onClick={fetchUsers}>
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="text-muted text-center" style={{ padding: '20px' }}>Loading users...</div>
        ) : (
          <table style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>User ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.user_id}>
                  <td className="mono">{user.user_id}</td>
                  <td>{user.name}</td>
                  <td className="text-muted">{user.email}</td>
                  <td>
                    {user.is_verified ? (
                      <span style={{ backgroundColor: 'var(--success)', color: 'black', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                        VERIFIED
                      </span>
                    ) : (
                      <span style={{ backgroundColor: 'var(--error)', color: 'white', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                        UNVERIFIED
                      </span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button 
                      className="btn" 
                      style={{ 
                        padding: '4px 12px', 
                        fontSize: '0.85rem',
                        backgroundColor: user.is_verified ? 'var(--error)' : 'var(--success)',
                        color: user.is_verified ? 'white' : 'black',
                        border: 'none'
                      }}
                      onClick={() => toggleVerification(user.user_id, user.is_verified)}
                    >
                      {user.is_verified ? 'REVOKE' : 'VERIFY'}
                    </button>
                    <button 
                      className="btn" 
                      style={{ 
                        padding: '4px 12px', 
                        fontSize: '0.85rem',
                        backgroundColor: 'transparent',
                        color: 'var(--error)',
                        border: '1px solid var(--error)'
                      }}
                      onClick={() => deleteUser(user.user_id)}
                    >
                      DELETE
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted" style={{ padding: '20px' }}>No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h3>Create New User</h3>
        <p className="text-muted" style={{ marginBottom: 15 }}>
          Manually register a new test user to the database. Their password will be securely hashed with bcrypt.
        </p>
        <form onSubmit={handleAddUser} className="grid grid-2" style={{ gap: '15px' }}>
          <div className="form-group">
            <label className="form-label">User ID (e.g. TCET099)</label>
            <input className="form-control" value={newUserId} onChange={e => setNewUserId(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-control" value={newName} onChange={e => setNewName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-control" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-control" value={newPhone} onChange={e => setNewPhone(e.target.value)} required />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Password</label>
            <input className="form-control" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary" type="submit" disabled={addLoading} style={{ gridColumn: '1 / -1' }}>
            {addLoading ? 'CREATING...' : 'ADD USER'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminVerification;
