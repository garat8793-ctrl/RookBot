# Real-Time Kanban Board

A fully dynamic, real-time collaborative Kanban board with drag-and-drop functionality.

## Features

- **Real-time updates** via WebSocket (Socket.io)
- **Drag-and-drop** between TODO, IN PROGRESS, DONE lanes
- **Persistent storage** (JSON file)
- **REST API** for CRUD operations
- **Live collaboration** — all connected clients see changes instantly

## Quick Start

### Option 1: Docker (Recommended)

```bash
docker-compose up -d
```

Backend runs at http://localhost:8000

Then start the frontend (see Frontend section below).

### Option 2: Local Development

```bash
# Install dependencies
npm install

# Run backend
npm run dev
# or: npm start

# Backend: http://localhost:8000
# WebSocket: ws://localhost:8000
```

### Frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tickets` | List all tickets |
| POST | `/api/tickets` | Create ticket (body: `{title, description, lane}`) |
| GET | `/api/tickets/:id` | Get ticket by ID |
| PUT | `/api/tickets/:id` | Update ticket (body: `{title?, description?, lane?}`) |
| DELETE | `/api/tickets/:id` | Delete ticket |
| GET | `/api/health` | Health check |

### WebSocket Events (Socket.io)

**Server → Client:**
- `initial_state` — `{ tickets: [...] }`
- `ticket_created` — `{ ticket: {...} }`
- `ticket_updated` — `{ ticket: {...} }`
- `ticket_deleted` — `{ ticket_id: string }`

**Client → Server:**
Currently client uses REST for mutations; WebSocket is server-push only.

## Project Structure

```
kanban_board_node/
├── server.js           # Express + Socket.io backend
├── package.json
├── Dockerfile
├── docker-compose.yml
├── data/               # (auto-created) tickets.json
├── frontend/           # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── TicketModal.jsx
│   │   └── index.css
│   └── package.json
└── README.md
```

## Environment Variables

- `PORT` — backend port (default: 8000)
- `NODE_ENV` — `development` or `production`

## Development

- Backend hot-reload: `npm run dev` (uses `node --watch`)
- Frontend hot-reload: `npm run dev` in `frontend/` (Vite)

## Production Build

```bash
# Build and run with Docker
docker-compose up -d --build

# Or manually
npm start
```

## License

MIT