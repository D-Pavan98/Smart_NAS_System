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

## Key Features

### 1. Intelligent File Management
- Upload, download, and organize files.
- Multi-user file sharing over a local network.
- Centralized file management.
- File metadata tracking.

### 2. Adaptive Storage Management (HSM)
- Automatic file classification based on access patterns.
- Intelligent storage tier allocation.
- Frequently accessed files receive higher storage priority.
- Less frequently accessed files can be moved to lower-priority tiers.
- Storage optimization based on usage behavior.

### 3. Predictive Storage Analytics
- Storage consumption tracking.
- Linear regression-based storage forecasting.
- Historical usage analysis.
- Future storage requirement estimation.
- Capacity monitoring and alerts.

### 4. Real-time Monitoring
- Live storage utilization dashboard.
- Active user monitoring.
- Upload and download statistics.
- File activity tracking.
- Real-time updates using WebSockets.

### 5. Authentication and Security
- JWT-based authentication.
- Password hashing using bcrypt.
- Protected API endpoints.
- Role-based access control (if implemented).
- Secure file access permissions.

## System Architecture

The application follows a modular client-server architecture.

- **Presentation Layer:** Next.js and React provide the user interface.
- **API Layer:** Express.js handles client requests and business logic.
- **Authentication Layer:** JWT and bcrypt manage user authentication.
- **Storage Layer:** Local file system manages uploaded files.
- **Database Layer:** PostgreSQL stores user information, file metadata, and analytics.
- **Intelligence Layer:** Linear regression analyzes historical storage usage and predicts future requirements.
- **HSM Layer:** Adaptive storage management classifies files and manages storage tier allocation.

## How Adaptive Storage Management Works

The HSM module analyzes file access patterns and classifies files according to their usage frequency.

Example storage tiers:

| Tier | Classification | Access Pattern |
|---|---|---|
| Hot | Frequently accessed | High frequency |
| Warm | Occasionally accessed | Medium frequency |
| Cold | Rarely accessed | Low frequency |

The system uses access metadata to determine when files should be migrated between storage tiers.

## Storage Prediction

The predictive analytics module uses linear regression to estimate future storage consumption.

The model analyzes historical storage utilization and identifies usage trends to estimate future capacity requirements.

This helps administrators:
- Monitor storage growth.
- Estimate future capacity requirements.
- Identify potential storage shortages.
- Plan storage allocation.

## Future Enhancements

- Docker-based deployment.
- Cloud backup integration.
- Advanced role-based access control.
- File versioning and recovery.
- Encryption at rest.
- Advanced anomaly detection.
- Mobile-friendly administration dashboard.
- Distributed storage support.

## Use Cases

- Personal cloud storage.
- Small office file-sharing systems.
- College and university laboratory storage.
- Local network file management.
- Small business data management.

## License

This project is licensed under the MIT License.

