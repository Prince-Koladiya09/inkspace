const path = require('path');
require('dotenv').config({ 
  path: path.resolve(__dirname, '../../.env'),
});


const { Pool } = require('pg');
const logger = require('../utils/logger');

console.log('Connection config:');
console.log(`DB_HOST: ${process.env.DB_HOST}`);
console.log(`DB_PORT: ${process.env.DB_PORT}`);
console.log(`DB_NAME: ${process.env.DB_NAME}`);
console.log(`DB_USER: ${process.env.DB_USER}`);
console.log(`DB_PASSWORD: ${process.env.DB_PASSWORD ? ' Set' : ' Not set'}`);

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5434,
  database: process.env.DB_NAME || 'inkspace_comments',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'inkspace_secret',
  max: 20, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000,
});
pool.on('error', (err) => logger.error('PostgreSQL pool error:', err));
async function testConnection() {
  const client = await pool.connect();
  try { await client.query('SELECT NOW()'); logger.info('Comment DB connected'); }
  finally { client.release(); }
}
async function query(text, params) { return pool.query(text, params); }
module.exports = { pool, query, testConnection };
