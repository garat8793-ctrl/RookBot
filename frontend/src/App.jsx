import React, { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { io } from 'socket.io-client';
import TicketModal from './TicketModal';

const API_BASE = 'http://localhost:8000';
const WS_URL = 'http://localhost:8000';

const LANE_ORDER = ['TODO', 'IN PROGRESS', 'DONE'];

const App = () => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [showNewTicketForm, setShowNewTicketForm] = useState(false);

  // New ticket form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newLane, setNewLane] = useState('TODO');
  const [formError, setFormError] = useState('');

  // Modal state
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');

  // REST calls
  const fetchTickets = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/tickets`);
      if (!res.ok) throw new Error('Failed to fetch tickets');
      const data = await res.json();
      setTickets(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createTicket = async (title, description, lane) => {
    try {
      const res = await fetch(`${API_BASE}/api/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, lane }),
      });
      if (!res.ok) throw new Error('Failed to create ticket');
      return await res.json();
    } catch (err) {
      setFormError(err.message);
      throw err;
    }
  };

  const updateTicket = async (id, updates) => {
    try {
      const res = await fetch(`${API_BASE}/api/tickets/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error('Failed to update ticket');
      return await res.json();
    } catch (err) {
      setModalError(err.message);
      throw err;
    }
  };

  const deleteTicket = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/tickets/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete ticket');
    } catch (err) {
      setModalError(err.message);
      throw err;
    }
  };

  // Modal handlers
  const openTicket = (ticket) => {
    setSelectedTicket(ticket);
    setIsModalOpen(true);
    setModalError('');
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedTicket(null);
    setModalError('');
  };

  const handleModalUpdate = async (id, updates) => {
    await updateTicket(id, updates);
    closeModal();
  };

  const handleModalDelete = async (id) => {
    await deleteTicket(id);
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!newTitle.trim()) {
      setFormError('Title is required');
      return;
    }
    try {
      await createTicket(newTitle.trim(), newDescription.trim(), newLane);
      setNewTitle('');
      setNewDescription('');
      setNewLane('TODO');
      setShowNewTicketForm(false);
    } catch (err) {
      // Error handled in createTicket
    }
  };

  // WebSocket connection using Socket.io
  useEffect(() => {
    let socket;

    const connectSocket = () => {
      socket = io(WS_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

      socket.on('connect', () => {
        console.log('Socket.io connected');
        setWsConnected(true);
        setError(null);
      });

      socket.on('initial_state', (data) => {
        setTickets(data.tickets);
        if (loading) setLoading(false);
      });

      socket.on('ticket_created', (data) => {
        setTickets((prev) => {
          if (!prev.find((t) => t.id === data.ticket.id)) {
            return [...prev, data.ticket];
          }
          return prev;
        });
      });

      socket.on('ticket_updated', (data) => {
        setTickets((prev) =>
          prev.map((t) => (t.id === data.ticket.id ? data.ticket : t))
        );
      });

      socket.on('ticket_deleted', (data) => {
        setTickets((prev) => prev.filter((t) => t.id !== data.ticket_id));
      });

      socket.on('disconnect', () => {
        console.log('Socket.io disconnected');
        setWsConnected(false);
      });

      socket.on('connect_error', (err) => {
        console.error('Socket.io connection error:', err);
        setWsConnected(false);
      });
    };

    connectSocket();

    return () => {
      if (socket) socket.disconnect();
    };
  }, [loading]);

  // Initial fetch (fallback)
  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  // Group tickets by lane
  const getTicketsByLane = () => {
    const lanes = {};
    LANE_ORDER.forEach((lane) => {
      lanes[lane] = tickets.filter((ticket) => ticket.lane === lane);
    });
    return lanes;
  };

  const lanes = getTicketsByLane();

  // Drag and drop handler
  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) {
      return;
    }

    const newLane = destination.droppableId;
    const oldLane = source.droppableId;

    // Optimistic update
    setTickets((prev) => {
      const ticketsCopy = [...prev];
      const ticketIndex = ticketsCopy.findIndex((t) => t.id === draggableId);
      if (ticketIndex === -1) return prev;

      const ticket = ticketsCopy.splice(ticketIndex, 1)[0];
      ticket.lane = newLane;
      ticketsCopy.splice(destination.index, 0, ticket);
      return ticketsCopy;
    });

    try {
      await updateTicket(draggableId, { lane: newLane });
    } catch (err) {
      // Revert on error
      setTickets((prev) => {
        const ticketsCopy = [...prev];
        const ticketIndex = ticketsCopy.findIndex((t) => t.id === draggableId);
        if (ticketIndex === -1) return prev;

        const ticket = ticketsCopy.splice(ticketIndex, 1)[0];
        ticket.lane = oldLane;
        ticketsCopy.splice(source.index, 0, ticket);
        return ticketsCopy;
      });
      setError('Failed to move ticket');
    }
  };

  if (loading) {
    return <div className="loading">Loading Kanban board...</div>;
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>📋 Kanban Board</h1>
        <p>Real-time collaborative task tracking</p>
        <div className={`connection-status ${wsConnected ? 'connected' : 'disconnected'}`}>
          {wsConnected ? '● Connected' : '○ Reconnecting...'}
        </div>
      </header>

      {error && <div className="error">Error: {error}</div>}

      <div className="new-ticket-form">
        <h3>{showNewTicketForm ? 'Create New Ticket' : '+ New Ticket'}</h3>
        {showNewTicketForm ? (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Title *</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Enter ticket title"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Enter ticket description (optional)"
              />
            </div>
            <div className="form-group">
              <label>Lane</label>
              <select value={newLane} onChange={(e) => setNewLane(e.target.value)}>
                {LANE_ORDER.map((lane) => (
                  <option key={lane} value={lane}>
                    {lane}
                  </option>
                ))}
              </select>
            </div>
            {formError && <div className="error">{formError}</div>}
            <div className="form-buttons">
              <button type="submit" className="btn btn-primary">
                Create Ticket
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowNewTicketForm(false);
                  setNewTitle('');
                  setNewDescription('');
                  setNewLane('TODO');
                  setFormError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button className="btn btn-primary" onClick={() => setShowNewTicketForm(true)}>
            + Add Ticket
          </button>
        )}
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {LANE_ORDER.map((lane) => (
            <div key={lane} className="column">
              <div className="column-header">
                <h2>{lane}</h2>
                <span className="ticket-count">{lanes[lane]?.length || 0}</span>
              </div>
              <Droppable droppableId={lane}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    className={`tickets-container ${snapshot.isDraggingOver ? 'droppable drag-over' : 'droppable'}`}
                  >
                    {lanes[lane]?.map((ticket, index) => (
                      <Draggable key={ticket.id} draggableId={ticket.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`ticket ${snapshot.isDragging ? 'dragging' : ''}`}
                            style={{
                              ...provided.draggableProps.style,
                            }}
                            onClick={() => openTicket(ticket)}
                          >
                            <div className="ticket-title">{ticket.title}</div>
                            {ticket.description && (
                              <div className="ticket-description">{ticket.description}</div>
                            )}
                            <div className="ticket-id">#{ticket.id.slice(0, 8)}</div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {isModalOpen && selectedTicket && (
        <TicketModal
          ticket={selectedTicket}
          onClose={closeModal}
          onUpdate={handleModalUpdate}
          onDelete={handleModalDelete}
        />
      )}
    </div>
  );
};

export default App;