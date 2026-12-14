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
    log(colors.blue, `🔧 ${description}...`);
    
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

function copyEnvironmentFiles() {
  const envFiles = [
    { src: '.env.example', dest: '.env' },
    { src: 'backend/.env.example', dest: 'backend/.env' },
    { src: 'frontend/.env.example', dest: 'frontend/.env' },
    { src: 'database/.env.example', dest: 'database/.env' }
  ];

  for (const { src, dest } of envFiles) {
    const srcPath = path.join(__dirname, '..', src);
    const destPath = path.join(__dirname, '..', dest);
    
    if (!fs.existsSync(destPath)) {
      if (fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, destPath);
        log(colors.green, `✅ Created ${dest}`);
      } else {
        log(colors.yellow, `⚠️  Source file ${src} not found`);
      }
    } else {
      log(colors.cyan, `ℹ️  ${dest} already exists`);
    }
  }
}

function createDirectories() {
  const directories = [
    'uploads',
    'storage',
    'backups',
    'logs',
    'backend/uploads',
    'backend/storage',
    'backend/backups',
    'backend/logs'
  ];

  for (const dir of directories) {
    const dirPath = path.join(__dirname, '..', dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      log(colors.green, `✅ Created directory: ${dir}`);
    } else {
      log(colors.cyan, `ℹ️  Directory ${dir} already exists`);
    }
  }
}

async function installDependencies() {
  const directories = ['.', 'backend', 'frontend', 'database'];
  
  for (const dir of directories) {
    const dirPath = path.join(__dirname, '..', dir);
    const packagePath = path.join(dirPath, 'package.json');
    
    if (fs.existsSync(packagePath)) {
      await runCommand('npm install', dirPath, `Installing dependencies in ${dir || 'root'}`);
    } else {
      log(colors.yellow, `⚠️  No package.json found in ${dir}`);
    }
  }
}

async function setupDatabase() {
  try {
    await runCommand('npm run setup', path.join(__dirname, '..', 'database'), 'Setting up database');
  } catch (error) {
    log(colors.yellow, '⚠️  Database setup failed - you may need to configure PostgreSQL manually');
    log(colors.cyan, '💡 Make sure PostgreSQL is running and check your database configuration');
  }
}

function createGitIgnore() {
  const gitignorePath = path.join(__dirname, '..', '.gitignore');
  
  if (!fs.existsSync(gitignorePath)) {
    const gitignoreContent = `# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Build outputs
.next/
dist/
build/

# Logs
logs/
*.log

# Runtime data
pids/
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/

# Dependency directories
node_modules/
jspm_packages/

# Optional npm cache directory
.npm

# Optional REPL history
.node_repl_history

# Output of 'npm pack'
*.tgz

# Yarn Integrity file
.yarn-integrity

# dotenv environment variables file
.env

# parcel-bundler cache (https://parceljs.org/)
.cache
.parcel-cache

# next.js build output
.next

# nuxt.js build output
.nuxt

# vuepress build output
.vuepress/dist

# Serverless directories
.serverless

# FuseBox cache
.fusebox/

# DynamoDB Local files
.dynamodb/

# TernJS port file
.tern-port

# Application specific
uploads/
storage/
backups/
*.sqlite
*.db

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo
*~

# Temporary files
tmp/
temp/
`;
    
    fs.writeFileSync(gitignorePath, gitignoreContent);
    log(colors.green, '✅ Created .gitignore file');
  } else {
    log(colors.cyan, 'ℹ️  .gitignore already exists');
  }
}

function displayNextSteps() {
  log(colors.green, '\n🎉 Project setup completed successfully!');
  log(colors.cyan, '\n📋 Next steps:');
  log(colors.yellow, '1. Configure your database settings in the .env files');
  log(colors.yellow, '2. Make sure PostgreSQL is running');
  log(colors.yellow, '3. Run: npm run setup:db (to setup database)');
  log(colors.yellow, '4. Run: npm run dev (to start development servers)');
  
  log(colors.cyan, '\n📁 Project structure:');
  log(colors.cyan, '   ├── backend/     - Node.js/Express API server');
  log(colors.cyan, '   ├── frontend/    - Next.js React application');
  log(colors.cyan, '   ├── database/    - PostgreSQL migrations and seeds');
  log(colors.cyan, '   ├── scripts/     - Build and setup scripts');
  log(colors.cyan, '   └── uploads/     - File upload storage');
  
  log(colors.cyan, '\n🔗 Available commands:');
  log(colors.yellow, '   npm run dev          - Start development servers');
  log(colors.yellow, '   npm run build        - Build for production');
  log(colors.yellow, '   npm run setup:db     - Setup database');
  log(colors.yellow, '   npm run seed:db      - Seed database with sample data');
}

async function main() {
  log(colors.cyan, '🚀 Smart Adaptive NAS System - Project Setup');
  log(colors.cyan, '=' .repeat(50));

  try {
    // Setup steps
    copyEnvironmentFiles();
    createDirectories();
    createGitIgnore();
    await installDependencies();
    
    log(colors.green, '\n✅ Basic setup completed!');
    
    // Optional database setup
    log(colors.yellow, '\n📊 Would you like to setup the database now? (y/n)');
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    
    process.stdin.on('data', async (input) => {
      const answer = input.toString().trim().toLowerCase();
      
      if (answer === 'y' || answer === 'yes') {
        try {
          await setupDatabase();
          log(colors.green, '\n✅ Database setup completed!');
        } catch (error) {
          log(colors.red, '\n❌ Database setup failed');
          log(colors.yellow, 'You can run "npm run setup:db" manually after configuring PostgreSQL');
        }
      }
      
      displayNextSteps();
      process.exit(0);
    });
    
  } catch (error) {
    log(colors.red, `\n❌ Setup failed: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
