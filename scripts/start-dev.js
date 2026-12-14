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

function checkEnvironment() {
  const requiredFiles = [
    '.env',
    'backend/.env',
    'frontend/.env',
    'database/.env'
  ];

  const missingFiles = requiredFiles.filter(file => {
    const filePath = path.join(__dirname, '..', file);
    return !fs.existsSync(filePath);
  });

  if (missingFiles.length > 0) {
    log(colors.red, '❌ Missing environment files:');
    missingFiles.forEach(file => {
      log(colors.yellow, `   - ${file}`);
      log(colors.cyan, `     (Copy from ${file}.example)`);
    });
    log(colors.cyan, '\n💡 To fix this, run:');
    log(colors.cyan, '   cp .env.example .env');
    log(colors.cyan, '   cp backend/.env.example backend/.env');
    log(colors.cyan, '   cp frontend/.env.example frontend/.env');
    log(colors.cyan, '   cp database/.env.example database/.env');
    process.exit(1);
  }

  log(colors.green, '✅ Environment files found');
}

function checkDependencies() {
  const directories = ['backend', 'frontend', 'database'];
  
  for (const dir of directories) {
    const packagePath = path.join(__dirname, '..', dir, 'package.json');
    const nodeModulesPath = path.join(__dirname, '..', dir, 'node_modules');
    
    if (!fs.existsSync(packagePath)) {
      log(colors.red, `❌ Missing package.json in ${dir}/`);
      process.exit(1);
    }
    
    if (!fs.existsSync(nodeModulesPath)) {
      log(colors.yellow, `⚠️  Dependencies not installed in ${dir}/`);
      log(colors.cyan, `   Run: npm install in ${dir}/`);
      return false;
    }
  }
  
  log(colors.green, '✅ Dependencies installed');
  return true;
}

function startDatabase() {
  return new Promise((resolve, reject) => {
    log(colors.blue, '🗄️  Setting up database...');
    
    const dbProcess = spawn('npm.cmd', ['run', 'setup'], {
  cwd: path.join(__dirname, '..', 'database'),
  stdio: 'pipe',
  shell: true
});

    let output = '';
    dbProcess.stdout.on('data', (data) => {
      output += data.toString();
      process.stdout.write(`${colors.cyan}[DB]${colors.reset} ${data}`);
    });

    dbProcess.stderr.on('data', (data) => {
      output += data.toString();
      process.stderr.write(`${colors.red}[DB ERROR]${colors.reset} ${data}`);
    });

    dbProcess.on('close', (code) => {
      if (code === 0) {
        log(colors.green, '✅ Database setup completed');
        resolve();
      } else {
        log(colors.red, '❌ Database setup failed');
        log(colors.yellow, '⚠️  Make sure PostgreSQL is running and configured correctly');
        reject(new Error('Database setup failed'));
      }
    });

    dbProcess.on('error', (error) => {
      log(colors.red, `❌ Database process error: ${error.message}`);
      reject(error);
    });
  });
}

function startBackend() {
  return new Promise((resolve, reject) => {
    log(colors.blue, '🚀 Starting backend server...');
    
    const backendProcess = spawn('npm.cmd', ['run', 'dev'], {
  cwd: path.join(__dirname, '..', 'backend'),
  stdio: 'pipe',
  shell: true
});

    backendProcess.stdout.on('data', (data) => {
      process.stdout.write(`${colors.green}[BACKEND]${colors.reset} ${data}`);
    });

    backendProcess.stderr.on('data', (data) => {
      process.stderr.write(`${colors.red}[BACKEND ERROR]${colors.reset} ${data}`);
    });

    backendProcess.on('close', (code) => {
      if (code !== 0) {
        log(colors.red, '❌ Backend server stopped unexpectedly');
        reject(new Error('Backend server stopped'));
      }
    });

    backendProcess.on('error', (error) => {
      log(colors.red, `❌ Backend process error: ${error.message}`);
      reject(error);
    });

    // Give backend time to start
    setTimeout(() => {
      log(colors.green, '✅ Backend server started');
      resolve(backendProcess);
    }, 3000);
  });
}

function startFrontend() {
  return new Promise((resolve, reject) => {
    log(colors.blue, '🎨 Starting frontend server...');
    
    const frontendProcess = spawn('npm.cmd', ['run', 'dev'], {
  cwd: path.join(__dirname, '..', 'frontend'),
  stdio: 'pipe',
  shell: true
});

    frontendProcess.stdout.on('data', (data) => {
      process.stdout.write(`${colors.magenta}[FRONTEND]${colors.reset} ${data}`);
    });

    frontendProcess.stderr.on('data', (data) => {
      process.stderr.write(`${colors.red}[FRONTEND ERROR]${colors.reset} ${data}`);
    });

    frontendProcess.on('close', (code) => {
      if (code !== 0) {
        log(colors.red, '❌ Frontend server stopped unexpectedly');
        reject(new Error('Frontend server stopped'));
      }
    });

    frontendProcess.on('error', (error) => {
      log(colors.red, `❌ Frontend process error: ${error.message}`);
      reject(error);
    });

    // Give frontend time to start
    setTimeout(() => {
      log(colors.green, '✅ Frontend server started');
      resolve(frontendProcess);
    }, 5000);
  });
}

async function main() {
  log(colors.cyan, '🎯 Smart Adaptive NAS System - Development Server');
  log(colors.cyan, '=' .repeat(50));

  try {
    // Check prerequisites
    checkEnvironment();
    const depsOk = checkDependencies();
    
    if (!depsOk) {
      log(colors.yellow, '\n⚠️  Please install dependencies first and try again');
      process.exit(1);
    }

    // Setup database
    await startDatabase();

    // Start servers
    const backendProcess = await startBackend();
    const frontendProcess = await startFrontend();

    // Success message
    log(colors.green, '\n🎉 All services started successfully!');
    log(colors.cyan, '\n📱 Application URLs:');
    log(colors.cyan, '   Frontend: http://localhost:3000');
    log(colors.cyan, '   Backend API: http://localhost:3001');
    log(colors.cyan, '   WebSocket: ws://localhost:3002');
    log(colors.yellow, '\n💡 Press Ctrl+C to stop all services');

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      log(colors.yellow, '\n🛑 Shutting down services...');
      
      if (backendProcess) backendProcess.kill('SIGINT');
      if (frontendProcess) frontendProcess.kill('SIGINT');
      
      setTimeout(() => {
        log(colors.green, '✅ All services stopped');
        process.exit(0);
      }, 2000);
    });

  } catch (error) {
    log(colors.red, `\n❌ Failed to start services: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
