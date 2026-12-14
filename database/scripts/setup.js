const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

class DatabaseSetup {
  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'smart_nas'
    });
  }

  async runMigrations() {
    try {
      console.log('Starting database migrations...');
      
      const migrationsDir = path.join(__dirname, '..', 'migrations');
      const migrationFiles = fs.readdirSync(migrationsDir)
        .filter(file => file.endsWith('.sql'))
        .sort();

      // Create migrations table if it doesn't exist
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS migrations (
          id SERIAL PRIMARY KEY,
          filename VARCHAR(255) UNIQUE NOT NULL,
          executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Get executed migrations
      const executedResult = await this.pool.query('SELECT filename FROM migrations');
      const executedMigrations = new Set(executedResult.rows.map(row => row.filename));

      // Run pending migrations
      for (const file of migrationFiles) {
        if (!executedMigrations.has(file)) {
          console.log(`Running migration: ${file}`);
          
          const migrationSQL = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
          
          await this.pool.query('BEGIN');
          try {
            await this.pool.query(migrationSQL);
            await this.pool.query('INSERT INTO migrations (filename) VALUES ($1)', [file]);
            await this.pool.query('COMMIT');
            console.log(`✓ Migration ${file} completed successfully`);
          } catch (error) {
            await this.pool.query('ROLLBACK');
            console.error(`✗ Migration ${file} failed:`, error.message);
            throw error;
          }
        } else {
          console.log(`- Migration ${file} already executed`);
        }
      }

      console.log('All migrations completed successfully!');
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  async close() {
    await this.pool.end();
  }
}

async function main() {
  const setup = new DatabaseSetup();
  
  try {
    await setup.runMigrations();
    console.log('\n🎉 Database setup completed successfully!');
  } catch (error) {
    console.error('\n❌ Database setup failed:', error.message);
    process.exit(1);
  } finally {
    await setup.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = DatabaseSetup;
