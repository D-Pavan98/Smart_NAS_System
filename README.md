# Smart_NAS_System
Full-stack NAS system built with Next.js, Node.js &amp; PostgreSQL — runs on any laptop, supports LAN multi-user file sharing, JWT auth, real-time analytics, storage prediction via linear regression, and auto-tiering (HSM). Zero hardware cost vs ₹80,000 commercial alternatives.
# Smart Adaptive NAS System

A production-level full-stack Network Attached Storage system with adaptive intelligence capabilities.

## Architecture

This project follows a clean modular architecture with clear separation of concerns:

### Backend (Node.js + Express)
- **Controllers**: Handle HTTP requests and responses
- **Services**: Business logic and data processing
- **Routes**: API endpoint definitions
- **Middleware**: Authentication, validation, error handling
- **Models**: Database schema and data models
- **Storage**: File system and storage management
- **Analytics**: Usage metrics and performance monitoring
- **Backup**: Automated backup and recovery systems

### Frontend (Next.js + React)
- **Components**: Reusable UI components
- **Dashboard**: Main dashboard interface
- **FileManager**: File management interface
- **Charts**: Data visualization components

### Database
- PostgreSQL for relational data storage
- Migration system for schema management

## Tech Stack

- **Backend**: Node.js, Express.js
- **Frontend**: Next.js, React
- **Styling**: Tailwind CSS
- **Database**: PostgreSQL
- **Real-time**: WebSockets
- **Security**: JWT, bcrypt

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Set up environment variables (see `.env.example`)
4. Set up the database:
   ```bash
   cd database
   npm run setup
   ```
5. Run the development server:
   ```bash
   npm run dev
   ```

## Project Structure

```
smart-adaptive-nas/
├── backend/
│   ├── controllers/
│   ├── services/
│   ├── routes/
│   ├── middleware/
│   ├── models/
│   ├── storage/
│   ├── analytics/
│   └── backup/
├── frontend/
│   ├── components/
│   ├── dashboard/
│   ├── filemanager/
│   └── charts/
├── database/
└── docs/
```

## Scripts

- `npm run dev` - Start both backend and frontend in development mode
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run test` - Run all tests
- `npm run install:all` - Install all dependencies

## License

MIT
