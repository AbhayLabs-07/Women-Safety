import React, { useState } from 'react';
import { apiClient } from '../api/client';

const predefinedTags = ["Punctual", "Safe Travel", "Friendly", "Rude", "Helpful", "Late"];

const Ratings = () => {
  const [companionId, setCompanionId] = useState('');
  const [journeyId, setJourneyId] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [review, setReview] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companionId) return;

    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      await apiClient.post('/ratings', {
        companion_id: companionId,
        journey_id: journeyId || undefined,
        rating: Number(rating),
        review: review || undefined,
        tags: selectedTags
      });
      setSuccess(true);
      // Reset form
      setCompanionId('');
      setJourneyId('');
      setRating(5);
      setReview('');
      setSelectedTags([]);
    } catch (err: any) {
      let errorMsg = err.message;
      if (err.response?.data?.detail) {
        errorMsg = typeof err.response.data.detail === 'string' 
          ? err.response.data.detail 
          : JSON.stringify(err.response.data.detail);
      }
      setError('Failed to submit rating: ' + errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="panel-title" style={{ color: 'var(--accent)' }}>Companion Ratings</h1>
      <p className="text-muted" style={{ marginBottom: 20 }}>
        Submit a rating for a companion. In a real scenario, this would be tied to a completed journey.
        <strong> Notice that you cannot fetch ratings FOR yourself here, ensuring privacy. You can only view your mathematical aggregate score on your User Profile.</strong>
      </p>

      {error && <div className="panel text-error">{error}</div>}
      {success && <div className="panel text-success">✓ Rating submitted successfully! The user's average score has been instantly updated.</div>}

      <div className="grid grid-2">
        <div className="panel">
          <h3>Submit a Rating</h3>
          <form onSubmit={handleSubmit} style={{ marginTop: 15 }}>
            <div className="form-group">
              <label className="form-label">Companion User ID</label>
              <input 
                className="form-control" 
                placeholder="e.g., TCET002" 
                value={companionId} 
                onChange={e => setCompanionId(e.target.value)}
                required
              />
              <small className="text-muted">The user you traveled with.</small>
            </div>

            <div className="form-group">
              <label className="form-label">Journey ID (Optional)</label>
              <input 
                className="form-control" 
                placeholder="Optional linked journey" 
                value={journeyId} 
                onChange={e => setJourneyId(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Star Rating (1-5)</label>
              <input 
                type="number"
                min="1"
                max="5"
                className="form-control" 
                value={rating} 
                onChange={e => setRating(Number(e.target.value))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Review / Feedback</label>
              <textarea 
                className="form-control" 
                rows={3}
                placeholder="How was the journey?"
                value={review} 
                onChange={e => setReview(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Tags</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {predefinedTags.map(tag => (
                  <div 
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '16px',
                      border: `1px solid ${selectedTags.includes(tag) ? 'var(--accent)' : 'var(--border-color)'}`,
                      backgroundColor: selectedTags.includes(tag) ? 'var(--accent)' : 'transparent',
                      color: selectedTags.includes(tag) ? 'black' : 'var(--text-main)',
                      cursor: 'pointer',
                      fontSize: '0.85rem'
                    }}
                  >
                    {tag}
                  </div>
                ))}
              </div>
            </div>

            <button 
              className="btn btn-primary" 
              type="submit" 
              disabled={loading}
              style={{ width: '100%', marginTop: 10 }}
            >
              {loading ? 'SUBMITTING...' : 'SUBMIT RATING'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Ratings;
