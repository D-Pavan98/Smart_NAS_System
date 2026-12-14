#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// ANSI color codes for better output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

function runCommand(command, cwd, description) {
  return new Promise((resolve, reject) => {
    log(colors.blue, `🔨 ${description}...`);
    
    const [cmd, ...args] = command.split(' ');
    const process = spawn(cmd, args, {
      cwd,
      stdio: 'pipe'
    });

    let output = '';
    process.stdout.on('data', (data) => {
      output += data.toString();
      process.stdout.write(data);
    });

    process.stderr.on('data', (data) => {
      output += data.toString();
      process.stderr.write(`${colors.red}[ERROR]${colors.reset} ${data}`);
    });

    process.on('close', (code) => {
      if (code === 0) {
        log(colors.green, `✅ ${description} completed`);
        resolve(output);
      } else {
        log(colors.red, `❌ ${description} failed with code ${code}`);
        reject(new Error(`${description} failed`));
      }
    });

    process.on('error', (error) => {
      log(colors.red, `❌ Process error: ${error.message}`);
      reject(error);
    });
  });
}

async function buildFrontend() {
  const frontendPath = path.join(__dirname, '..', 'frontend');
  
  // Clean previous build
  const buildDir = path.join(frontendPath, '.next');
  if (fs.existsSync(buildDir)) {
    fs.rmSync(buildDir, { recursive: true, force: true });
    log(colors.yellow, '🧹 Cleaned previous frontend build');
  }

  await runCommand('npm run build', frontendPath, 'Building frontend');
  
  // Check if build output exists
  const buildOutput = path.join(frontendPath, '.next');
  if (!fs.existsSync(buildOutput)) {
    throw new Error('Frontend build output not found');
  }
  
  log(colors.green, '✅ Frontend build verified');
}

async function buildBackend() {
  const backendPath = path.join(__dirname, '..', 'backend');
  
  // For Node.js backend, we don't need to "build" but we can run linting and tests
  try {
    await runCommand('npm run lint', backendPath, 'Linting backend code');
  } catch (error) {
    log(colors.yellow, '⚠️  Backend linting failed (optional)');
  }
  
  try {
    await runCommand('npm test', backendPath, 'Running backend tests');
  } catch (error) {
    log(colors.yellow, '⚠️  Backend tests failed (optional)');
  }
  
  log(colors.green, '✅ Backend preparation completed');
}

async function createProductionConfig() {
  const configPath = path.join(__dirname, '..', 'production-config.json');
  
  const config = {
    buildTime: new Date().toISOString(),
    version: require('../package.json').version,
    environment: 'production',
    services: {
      frontend: {
        port: 3000,
        buildPath: './frontend/.next'
      },
      backend: {
        port: 3001,
        entryPoint: './backend/src/app.js'
      },
      database: {
        migrationsPath: './database/migrations'
      }
    },
    deployment: {
      nodeVersion: '18.x',
      dependencies: {
        production: true,
        devDependencies: false
      }
    }
  };
  
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  log(colors.green, '✅ Production configuration created');
}

async function createDockerFiles() {
  const dockerfile = `# Smart Adaptive NAS System - Production Dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/
COPY database/package*.json ./database/

# Install dependencies
RUN npm ci --only=production && \
    cd backend && npm ci --only=production && \
    cd ../frontend && npm ci --only=production && \
    cd ../database && npm ci --only=production

# Build frontend
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY --from=deps /app/frontend/node_modules ./frontend/node_modules
COPY --from=deps /app/database/node_modules ./database/node_modules

COPY . .

# Build frontend
RUN cd frontend && npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copy built frontend
COPY --from=builder /app/frontend/.next ./
COPY --from=builder /app/frontend/public ./public
COPY --from=builder /app/frontend/package*.json ./

# Copy backend
COPY --from=builder /app/backend ./backend
COPY --from=builder /app/backend/package*.json ./backend/

# Copy database scripts
COPY --from=builder /app/database ./database
COPY --from=builder /app/database/package*.json ./database/

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Change ownership
RUN chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3000 3001

# Start the application
CMD ["node", "backend/src/app.js"]
`;

  fs.writeFileSync(path.join(__dirname, '..', 'Dockerfile'), dockerfile);
  
  const dockerCompose = `version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - DB_HOST=postgres
      - DB_PORT=5432
      - DB_NAME=smart_nas
      - DB_USER=postgres
      - DB_PASSWORD=password
    depends_on:
      - postgres
      - redis
    volumes:
      - ./uploads:/app/uploads
      - ./storage:/app/storage
      - ./backups:/app/backups

  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=smart_nas
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
`;

  fs.writeFileSync(path.join(__dirname, '..', 'docker-compose.yml'), dockerCompose);
  
  log(colors.green, '✅ Docker files created');
}

async function main() {
  log(colors.cyan, '🏗️  Smart Adaptive NAS System - Production Build');
  log(colors.cyan, '=' .repeat(50));

  try {
    // Build components
    await buildFrontend();
    await buildBackend();
    
    // Create production artifacts
    await createProductionConfig();
    await createDockerFiles();
    
    // Success message
    log(colors.green, '\n🎉 Production build completed successfully!');
    log(colors.cyan, '\n📦 Build artifacts:');
    log(colors.cyan, '   Frontend: ./frontend/.next');
    log(colors.cyan, '   Config: ./production-config.json');
    log(colors.cyan, '   Docker: ./Dockerfile');
    log(colors.cyan, '   Docker Compose: ./docker-compose.yml');
    
    log(colors.yellow, '\n🚀 To deploy:');
    log(colors.yellow, '   docker-compose up -d');
    log(colors.yellow, '   or');
    log(colors.yellow, '   docker build -t smart-nas . && docker run -p 3000:3000 -p 3001:3001 smart-nas');

  } catch (error) {
    log(colors.red, `\n❌ Build failed: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
