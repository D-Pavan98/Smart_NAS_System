const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

class DatabaseSeeder {
  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'smart_nas'
    });
  }

  async seedUsers() {
    console.log('Seeding users...');
    
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const users = [
      {
        username: 'admin',
        email: 'admin@smartnas.local',
        password: hashedPassword,
        storage_quota: 53687091200 // 50GB
      },
      {
        username: 'user1',
        email: 'user1@smartnas.local',
        password: hashedPassword,
        storage_quota: 10737418240 // 10GB
      },
      {
        username: 'user2',
        email: 'user2@smartnas.local',
        password: hashedPassword,
        storage_quota: 21474836480 // 20GB
      }
    ];

    for (const user of users) {
      await this.pool.query(`
        INSERT INTO users (username, email, password, storage_quota, email_verified)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (email) DO NOTHING
      `, [user.username, user.email, user.password, user.storage_quota, true]);
    }

    console.log('✓ Users seeded successfully');
  }

  async seedFolders() {
    console.log('Seeding folders...');
    
    const users = await this.pool.query('SELECT id, username FROM users');
    
    for (const user of users.rows) {
      const folders = [
        { name: 'Documents', path: `/home/${user.username}/Documents` },
        { name: 'Images', path: `/home/${user.username}/Images` },
        { name: 'Videos', path: `/home/${user.username}/Videos` },
        { name: 'Downloads', path: `/home/${user.username}/Downloads` },
        { name: 'Projects', path: `/home/${user.username}/Projects` }
      ];

      for (const folder of folders) {
        await this.pool.query(`
          INSERT INTO folders (name, path, user_id)
          VALUES ($1, $2, $3)
          ON CONFLICT (path) DO NOTHING
        `, [folder.name, folder.path, user.id]);
      }
    }

    console.log('✓ Folders seeded successfully');
  }

  async seedFiles() {
    console.log('Seeding sample files...');
    
    const users = await this.pool.query('SELECT id, username FROM users');
    const folders = await this.pool.query('SELECT id, name, user_id FROM folders WHERE name IN ($1, $2)', ['Documents', 'Images']);
    
    const sampleFiles = [
      { name: 'README.md', filename: 'readme.md', size: 2048, mime_type: 'text/markdown' },
      { name: 'Project Plan.pdf', filename: 'project-plan.pdf', size: 1048576, mime_type: 'application/pdf' },
      { name: 'Meeting Notes.docx', filename: 'meeting-notes.docx', size: 524288, mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
      { name: 'Budget.xlsx', filename: 'budget.xlsx', size: 262144, mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      { name: 'Presentation.pptx', filename: 'presentation.pptx', size: 2097152, mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
      { name: 'Profile Picture.jpg', filename: 'profile-pic.jpg', size: 102400, mime_type: 'image/jpeg' },
      { name: 'Screenshot.png', filename: 'screenshot.png', size: 204800, mime_type: 'image/png' },
      { name: 'Logo.svg', filename: 'logo.svg', size: 5120, mime_type: 'image/svg+xml' }
    ];

    for (const user of users.rows) {
      const userFolders = folders.rows.filter(folder => folder.user_id === user.id);
      
      for (const folder of userFolders) {
        const folderFiles = folder.name === 'Documents' 
          ? sampleFiles.filter(f => f.mime_type.startsWith('text/') || f.mime_type.includes('document') || f.mime_type.includes('spreadsheet') || f.mime_type.includes('presentation'))
          : sampleFiles.filter(f => f.mime_type.startsWith('image/'));

        for (const file of folderFiles) {
          await this.pool.query(`
            INSERT INTO files (name, filename, path, size, mime_type, user_id, folder_id, hash)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT DO NOTHING
          `, [
            file.name,
            file.filename,
            `/home/${user.username}/${folder.name}/${file.filename}`,
            file.size,
            file.mime_type,
            user.id,
            folder.id,
            `hash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
          ]);
        }
      }
    }

    console.log('✓ Sample files seeded successfully');
  }

  async seedAnalytics() {
    console.log('Seeding analytics data...');
    
    const events = ['upload', 'download', 'login', 'view', 'delete'];
    const users = await this.pool.query('SELECT id FROM users');
    
    for (const user of users.rows) {
      for (let i = 0; i < 50; i++) {
        const eventType = events[Math.floor(Math.random() * events.length)];
        const timestamp = new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000); // Random time in last 30 days
        
        await this.pool.query(`
          INSERT INTO analytics (event_type, user_id, metadata, created_at)
          VALUES ($1, $2, $3, $4)
        `, [
          eventType,
          user.id,
          JSON.stringify({
            ip: `192.168.1.${Math.floor(Math.random() * 255)}`,
            userAgent: 'Mozilla/5.0 (Sample User Agent)',
            size: Math.floor(Math.random() * 10000000)
          }),
          timestamp
        ]);
      }
    }

    console.log('✓ Analytics data seeded successfully');
  }

  async seed() {
    try {
      await this.seedUsers();
      await this.seedFolders();
      await this.seedFiles();
      await this.seedAnalytics();
      
      console.log('\n🎉 Database seeding completed successfully!');
    } catch (error) {
      console.error('❌ Database seeding failed:', error);
      throw error;
    }
  }

  async close() {
    await this.pool.end();
  }
}

async function main() {
  const seeder = new DatabaseSeeder();
  
  try {
    await seeder.seed();
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exit(1);
  } finally {
    await seeder.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = DatabaseSeeder;
