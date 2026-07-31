const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Seeding database...');

    const adminPassword = await bcrypt.hash('Admin@123456', 12);
    await client.query(`
      INSERT INTO users (email, username, password, role, full_name, is_verified)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (email) DO NOTHING
    `, ['admin@inkspace.com', 'admin', adminPassword, 'admin', 'InkSpace Admin', true]);

    const editorPassword = await bcrypt.hash('Editor@123456', 12);
    await client.query(`
      INSERT INTO users (email, username, password, role, full_name, is_verified)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (email) DO NOTHING
    `, ['editor@inkspace.com', 'editor', editorPassword, 'editor', 'Sample Editor', true]);

    console.log('Seed completed.');
    console.log('Admin:  admin@inkspace.com  / Admin@123456');
    console.log('Editor: editor@inkspace.com / Editor@123456');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
