import React, { useState, useEffect, useRef } from 'react';
import { apiClient } from '../api/client';

const Chat = () => {
  const [companionId, setCompanionId] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchHistory = async (targetId: string) => {
    if (!targetId) return;
    setLoading(true);
    try {
      const res = await apiClient.get(`/chat/history/${targetId}`);
      setMessages(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCompanionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase();
    setCompanionId(val);
  };

  const loadChat = (e: React.FormEvent) => {
    e.preventDefault();
    fetchHistory(companionId);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !companionId) return;
    
    try {
      await apiClient.post('/chat/send', {
        receiver_id: companionId,
        content: newMessage
      });
      setNewMessage('');
      setSendError('');
      // Refresh chat
      await fetchHistory(companionId);
    } catch (err: any) {
      setSendError(err.response?.data?.detail || err.message);
    }
  };

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Optional: Auto refresh every 5 seconds if a companion is selected
  useEffect(() => {
    if (!companionId) return;
    const interval = setInterval(() => fetchHistory(companionId), 5000);
    return () => clearInterval(interval);
  }, [companionId]);

  return (
    <div>
      <h1 className="panel-title">Chat & Messaging</h1>
      
      <div className="grid grid-2">
        <div className="panel">
          <h3>Select Companion</h3>
          <p className="text-muted" style={{ marginBottom: 15, fontSize: '0.9rem' }}>
            Enter the User ID of the verified companion you matched with (e.g., TCET002).
          </p>
          <form onSubmit={loadChat}>
            <div className="form-group" style={{ display: 'flex', gap: '10px' }}>
              <input 
                className="form-control" 
                placeholder="Companion ID (e.g. TCET002)" 
                value={companionId} 
                onChange={handleCompanionChange} 
              />
              <button className="btn btn-primary" type="submit">LOAD CHAT</button>
            </div>
          </form>
          {error && <div className="text-error" style={{ marginTop: 10 }}>{error}</div>}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', height: '500px' }}>
          <h3 style={{ marginBottom: 10 }}>Conversation with {companionId || '...'}</h3>
          
          <div style={{ 
            flex: 1, 
            backgroundColor: 'var(--bg-color)', 
            border: '1px solid var(--border-color)', 
            borderRadius: '4px',
            padding: '15px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            {loading && messages.length === 0 && <div className="text-muted">Loading...</div>}
            {!loading && messages.length === 0 && companionId && <div className="text-muted">No message history found.</div>}
            
            {messages.map((m, i) => {
              const isMine = m.sender_id !== companionId;
              return (
                <div key={i} style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  backgroundColor: isMine ? 'var(--accent)' : 'var(--panel-bg)',
                  border: isMine ? 'none' : '1px solid var(--border-color)',
                  color: isMine ? 'white' : 'var(--text-main)',
                  padding: '10px 15px',
                  borderRadius: '15px',
                  maxWidth: '75%',
                  borderBottomRightRadius: isMine ? '2px' : '15px',
                  borderBottomLeftRadius: isMine ? '15px' : '2px'
                }}>
                  <div style={{ fontSize: '0.75rem', color: isMine ? 'rgba(255,255,255,0.7)' : 'var(--text-muted)', marginBottom: '5px' }}>
                    {isMine ? 'You' : m.sender_id} • {new Date(m.timestamp).toLocaleTimeString()}
                  </div>
                  <div>{m.content}</div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {sendError && <div className="text-error" style={{ margin: '10px 0 0' }}>{sendError}</div>}

          <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
            <input 
              className="form-control" 
              placeholder="Type a message..." 
              value={newMessage} 
              onChange={e => setNewMessage(e.target.value)}
              disabled={!companionId}
            />
            <button className="btn btn-primary" type="submit" disabled={!companionId || !newMessage.trim()}>
              SEND
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Chat;
