
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function resetDb() {
  const connection = await mysql.createConnection({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3307),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    multipleStatements: true
  });

  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');

  console.log('Re-creating database structure...');
  await connection.query('CREATE DATABASE IF NOT EXISTS studyshare CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');
  await connection.changeUser({ database: 'studyshare' });
  await connection.query('SET FOREIGN_KEY_CHECKS = 0;');
  await connection.query('DROP TABLE IF EXISTS activities;');
  await connection.query('DROP TABLE IF EXISTS notes;');
  await connection.query('DROP TABLE IF EXISTS students;');
  await connection.query('DROP TABLE IF EXISTS admins;');
  await connection.query('SET FOREIGN_KEY_CHECKS = 1;');

  await connection.query(schemaSql);
  console.log('Database reset completely fresh!');
  await connection.end();
}

resetDb().catch(err => {
  console.error('Reset failed:', err);
  process.exit(1);
});
