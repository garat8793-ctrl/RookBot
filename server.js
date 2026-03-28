import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
  },
});

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json());

const DATA_FILE = join(process.cwd(), 'data', 'tickets.json');

async function loadTickets() {
  try {
    const raw = await readFile(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    // If file doesn't exist or is invalid, return empty array
    return [];
  }
}

async function saveTickets(tickets) {
  const dir = join(process.cwd(), 'data');
  await writeFile(DATA_FILE, JSON.stringify(tickets, null, 2), 'utf-8');
}

// REST endpoints
app.get('/api/tickets', async (req, res) => {
  const tickets = await loadTickets();
  res.json(tickets);
});

app.post('/api/tickets', async (req, res) => {
  const { title, description = '', lane } = req.body;
  if (!title || !lane) {
    return res.status(400).json({ error: 'Title and lane are required' });
  }
  const tickets = await loadTickets();
  const newTicket = {
    id: uuidv4(),
    title,
    description,
    lane, // Expecting: TODO, IN PROGRESS, or DONE
  };
  tickets.push(newTicket);
  await saveTickets(tickets);
  // Broadcast to all WebSocket clients
  io.emit('ticket_created', { ticket: newTicket });
  res.status(201).json(newTicket);
});

app.get('/api/tickets/:id', async (req, res) => {
  const tickets = await loadTickets();
  const ticket = tickets.find(t => t.id === req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  res.json(ticket);
});

app.put('/api/tickets/:id', async (req, res) => {
  const { title, description, lane } = req.body;
  const tickets = await loadTickets();
  const index = tickets.findIndex(t => t.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  const updated = {
    ...tickets[index],
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    ...(lane !== undefined && { lane }),
  };
  tickets[index] = updated;
  await saveTickets(tickets);
  io.emit('ticket_updated', { ticket: updated });
  res.json(updated);
});

app.delete('/api/tickets/:id', async (req, res) => {
  const tickets = await loadTickets();
  const filtered = tickets.filter(t => t.id !== req.params.id);
  if (filtered.length === tickets.length) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  await saveTickets(filtered);
  io.emit('ticket_deleted', { ticket_id: req.params.id });
  res.json({ message: 'Ticket deleted', ticket_id: req.params.id });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// WebSocket
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  // Send initial state
  loadTickets().then(tickets => {
    socket.emit('initial_state', { tickets });
  }).catch(err => {
    console.error('Failed to load tickets for WS init:', err);
    socket.emit('initial_state', { tickets: [] });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 8000;
server.listen(PORT, () => {
  console.log(`🚀 Kanban backend running on http://localhost:${PORT}`);
  console.log(`WebSocket ready on ws://localhost:${PORT}`);
});