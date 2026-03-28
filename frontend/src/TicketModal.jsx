import React, { useState, useEffect } from 'react';

const TicketModal = ({ ticket, onClose, onUpdate, onDelete }) => {
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const [lane, setLane] = useState(ticket.lane);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTitle(ticket.title);
    setDescription(ticket.description);
    setLane(ticket.lane);
    setIsEditing(false);
    setError('');
  }, [ticket]);

  const handleSave = async () => {
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    try {
      await onUpdate(ticket.id, { title: title.trim(), description: description.trim(), lane });
      setIsEditing(false);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!ticket) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>

        {isEditing ? (
          <div className="modal-content">
            <div className="form-group">
              <label>Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ticket title"
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details..."
                rows={4}
              />
            </div>
            <div className="form-group">
              <label>Lane</label>
              <select value={lane} onChange={(e) => setLane(e.target.value)}>
                <option value="TODO">TODO</option>
                <option value="IN PROGRESS">IN PROGRESS</option>
                <option value="DONE">DONE</option>
              </select>
            </div>
            {error && <div className="error">{error}</div>}
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={handleSave}>Save</button>
              <button className="btn btn-secondary" onClick={() => setIsEditing(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="modal-content">
            <div className="modal-header">
              <h2>Ticket #{ticket.id.slice(0, 8)}</h2>
              <span className={`lane-badge lane-${ticket.lane.replace(' ', '-')}`}>{ticket.lane}</span>
            </div>

            <div className="form-group">
              <label>Title</label>
              <div className="readonly-field">{ticket.title}</div>
            </div>

            <div className="form-group">
              <label>Description</label>
              <div className="readonly-field description">{ticket.description || '(no description)'}</div>
            </div>

            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setIsEditing(true)}>
                Edit
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  if (window.confirm('Delete this ticket?')) {
                    onDelete(ticket.id);
                    onClose();
                  }
                }}
              >
                Delete
              </button>
              <button className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TicketModal;