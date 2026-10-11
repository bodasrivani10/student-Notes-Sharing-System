const mysql = require('mysql2/promise');

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

let dbMode = null; // 'mysql' or 'sqlite'
let mysqlPool = null;
let sqliteDb = null;

const sqlitePath = path.resolve(__dirname, '..', 'studyshare.db');

function initSqliteDb() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(sqlitePath, (err) => {
      if (err) return reject(err);

      db.serialize(() => {
        db.run(`
          CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            admin_id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          )
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            branch TEXT NOT NULL DEFAULT '',
            year TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'active',
            registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          )
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            subject TEXT NOT NULL,
            description TEXT,
            semester TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            file_path TEXT NOT NULL,
            uploaded_by INTEGER NOT NULL,
            downloads INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'approved',
            uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (uploaded_by) REFERENCES students(id) ON DELETE CASCADE
          )
        `);

        db.run(`
          CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_name TEXT NOT NULL,
            role TEXT NOT NULL,
            action TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          )
        `);

        db.get(`SELECT id FROM admins WHERE email = ?`, ['admin@demo.com'], (err, row) => {
          if (!row) {
            db.run(
              `INSERT INTO admins (admin_id, name, email, password_hash) VALUES (?, ?, ?, ?)`,
              ['ADM001', 'System Administrator', 'admin@demo.com', '$2a$12$IBOdiDujgnhpq3Bon0ELceRQXH2B6Co8ITRADY1iCueLKVwp2mEz6']
            );
          }
        });

        db.get(`SELECT id FROM students WHERE email = ?`, ['student@demo.com'], (err, studentRow) => {
          let studentId = 1;
          if (!studentRow) {
            db.run(
              `INSERT INTO students (student_id, name, email, password_hash, branch, year, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              ['STU001', 'Alex Rivers', 'student@demo.com', '$2a$10$9O7M7.o5FMcQg3nuu4qvpetgjH6.bW5DpCzofml6aHudiBMLhSpR.', 'Computer Science', '3rd Year', 'active'],
              function () {
                studentId = this.lastID || 1;
                seedDemoNotes(db, studentId);
              }
            );
          } else {
            studentId = studentRow.id;
            seedDemoNotes(db, studentId);
          }
          resolve(db);
        });
      });
    });
  });
}

function seedDemoNotes(db, studentId) {
  db.get(`SELECT COUNT(*) AS count FROM notes`, [], (err, row) => {
    if (row && row.count > 0) return;

    const uploadsDir = path.resolve(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const samplePdfPath = path.join(uploadsDir, 'demo_sample_note.pdf');
    if (!fs.existsSync(samplePdfPath)) {
      const pdfContent = '%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R >>endobj\n4 0 obj<< /Length 54 >>stream\nBT /F1 18 Tf 72 720 Td (StudyShare Sample PDF Document) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000223 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n327\n%%EOF';
      fs.writeFileSync(samplePdfPath, pdfContent, 'utf8');
    }

    const demoNotes = [
      ['Data Structures Unit 3 Trees & Graphs Notes', 'Data Structures', 'Comprehensive notes covering Binary Search Trees, AVL Trees, B-Trees, Graph Traversals (BFS, DFS), and Dijkstra Algorithm.', 'Semester 3', 'Data_Structures_Unit3_Notes.pdf', 'application/pdf', 4200000, samplePdfPath, studentId, 14, 'approved'],
      ['Database Management Systems SQL & Normalization', 'Database Management', 'Complete guide on Relational Algebra, ER Diagrams, 1NF to 3NF/BCNF Normalization rules with solved examples.', 'Semester 4', 'DBMS_SQL_Normalization_Guide.pdf', 'application/pdf', 3100000, samplePdfPath, studentId, 28, 'approved'],
      ['Operating Systems Process Scheduling & Memory Management', 'Operating Systems', 'Lecture summary on Process Sync, Semaphores, Deadlock Avoidance (Banker Algorithm), Paging and Virtual Memory.', 'Semester 4', 'OS_Process_Scheduling_Summary.pdf', 'application/pdf', 2800000, samplePdfPath, studentId, 19, 'approved'],
      ['Machine Learning Supervised Learning Algorithms Presentation', 'Machine Learning', 'Slide deck covering Linear Regression, Logistic Regression, Decision Trees, SVM, and Model Evaluation Metrics.', 'Semester 6', 'ML_Supervised_Learning_Deck.pdf', 'application/pdf', 6500000, samplePdfPath, studentId, 35, 'approved']
    ];

    demoNotes.forEach(note => {
      db.run(
        `INSERT INTO notes (title, subject, description, semester, file_name, file_type, file_size, file_path, uploaded_by, downloads, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        note
      );
    });
  });
}

async function initMysqlTables(tempPool) {
  try {
    await tempPool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        admin_id VARCHAR(30) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await tempPool.query(`
      CREATE TABLE IF NOT EXISTS students (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        student_id VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        branch VARCHAR(100) NOT NULL DEFAULT '',
        year VARCHAR(30) NOT NULL DEFAULT '',
        status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
        registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await tempPool.query(`
      CREATE TABLE IF NOT EXISTS notes (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        subject VARCHAR(120) NOT NULL,
        description TEXT,
        semester VARCHAR(50) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_type VARCHAR(120) NOT NULL,
        file_size BIGINT UNSIGNED NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        uploaded_by INT UNSIGNED NOT NULL,
        downloads INT UNSIGNED NOT NULL DEFAULT 0,
        status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved',
        uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_notes_student FOREIGN KEY (uploaded_by) REFERENCES students(id) ON DELETE CASCADE,
        INDEX idx_notes_subject (subject),
        INDEX idx_notes_uploaded_by (uploaded_by)
      )
    `);

    await tempPool.query(`
      CREATE TABLE IF NOT EXISTS activities (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_name VARCHAR(120) NOT NULL,
        role ENUM('student', 'admin', 'system') NOT NULL,
        action VARCHAR(120) NOT NULL,
        description VARCHAR(500) NOT NULL DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_activities_created_at (created_at)
      )
    `);

    await tempPool.query(`
      INSERT INTO admins (admin_id, name, email, password_hash)
      SELECT 'ADM001', 'System Administrator', 'admin@demo.com', '$2a$12$IBOdiDujgnhpq3Bon0ELceRQXH2B6Co8ITRADY1iCueLKVwp2mEz6'
      WHERE NOT EXISTS (SELECT 1 FROM admins WHERE email = 'admin@demo.com')
    `);

    await tempPool.query(`
      INSERT INTO students (student_id, name, email, password_hash, branch, year, status)
      SELECT 'STU001', 'Alex Rivers', 'student@demo.com', '$2a$10$9O7M7.o5FMcQg3nuu4qvpetgjH6.bW5DpCzofml6aHudiBMLhSpR.', 'Computer Science', '3rd Year', 'active'
      WHERE NOT EXISTS (SELECT 1 FROM students WHERE email = 'student@demo.com')
    `);
  } catch (err) {
    console.error('MySQL table initialization warning:', err.message);
  }
}

let sqlite3 = null;
try {
  sqlite3 = require('sqlite3');
} catch (_e) {
  // sqlite3 is optional if MySQL is active
}

async function getDbMode() {
  if (dbMode) return dbMode;

  if (process.env.DB_MODE === 'sqlite') {
    sqliteDb = await initSqliteDb();
    dbMode = 'sqlite';
    console.log(`Using explicitly configured SQLite database at: ${sqlitePath}`);
    return 'sqlite';
  }

  // Parse Aiven Service URI or individual environment variables
  const connUri = process.env.MYSQL_URL || process.env.DATABASE_URL;
  let host = process.env.MYSQL_HOST || '127.0.0.1';
  let targetPort = Number(process.env.MYSQL_PORT || 3307);
  let user = process.env.MYSQL_USER || 'root';
  let password = process.env.MYSQL_PASSWORD || 'Passw#2024';
  let database = process.env.MYSQL_DATABASE || 'studyshare';
  let requireSsl = process.env.MYSQL_SSL === 'true' || process.env.MYSQL_SSL_MODE === 'REQUIRED';

  if (connUri) {
    try {
      const parsed = new URL(connUri);
      host = parsed.hostname;
      targetPort = parsed.port ? Number(parsed.port) : 3306;
      user = decodeURIComponent(parsed.username || user);
      password = decodeURIComponent(parsed.password || password);
      const pathname = parsed.pathname.replace(/^\//, '');
      if (pathname) database = pathname;
      if (parsed.searchParams.get('ssl-mode') || connUri.includes('ssl-mode=REQUIRED')) {
        requireSsl = true;
      }
    } catch (urlErr) {
      console.warn('Could not parse MYSQL_URL / DATABASE_URL as URL, using default env vars:', urlErr.message);
    }
  }

  const isAiven = host.includes('aivencloud.com') || requireSsl;
  let sslOptions = undefined;

  if (isAiven) {
    sslOptions = {
      rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true'
    };
    if (process.env.MYSQL_CA_CERT) {
      sslOptions.ca = process.env.MYSQL_CA_CERT;
    }
  }

  try {
    // Attempt database creation if permission allows (skipped safely if already exists or permission denied on Aiven)
    try {
      const initConnConfig = {
        host,
        port: targetPort,
        user,
        password,
        connectTimeout: 4000
      };
      if (sslOptions) initConnConfig.ssl = sslOptions;
      const initConn = await mysql.createConnection(initConnConfig);
      await initConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).catch(() => {});
      await initConn.end().catch(() => {});
    } catch (_ignore) {
      // Managed databases like Aiven restrict server-level CREATE DATABASE; proceeding to pool
    }

    const poolConfig = {
      host,
      port: targetPort,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      connectTimeout: 8000
    };
    if (sslOptions) poolConfig.ssl = sslOptions;

    const tempPool = mysql.createPool(poolConfig);
    const conn = await tempPool.getConnection();
    await conn.query('SELECT 1');
    conn.release();

    await initMysqlTables(tempPool);
    mysqlPool = tempPool;
    dbMode = 'mysql';
    console.log(`✅ Connected to MySQL database at ${host}:${targetPort} (database: ${database}${isAiven ? ', SSL enabled' : ''}).`);
    return 'mysql';
  } catch (mysqlErr) {
    if (process.env.NODE_ENV === 'production' || process.env.ALLOW_SQLITE_FALLBACK === 'true') {
      console.warn(`MySQL connection failed (${mysqlErr.message}). Automatically falling back to SQLite database for hosting.`);
      sqliteDb = await initSqliteDb();
      dbMode = 'sqlite';
      return 'sqlite';
    }
    throw new Error(`Could not connect to MySQL at ${host}:${targetPort}; refusing to switch databases because that can hide registered accounts. (${mysqlErr.message})`);
  }
}

async function query(sql, params = []) {
  const mode = await getDbMode();
  if (mode === 'mysql') {
    return mysqlPool.query(sql, params);
  }

  // SQLite execution wrapper
  return new Promise((resolve, reject) => {
    let cleanSql = sql.trim();
    // Normalize MySQL-specific syntax for SQLite compatibility
    cleanSql = cleanSql.replace(/FULLTEXT INDEX [^\n,)]+/gi, '');

    const isSelect = cleanSql.toUpperCase().startsWith('SELECT');

    if (isSelect) {
      sqliteDb.all(cleanSql, params, (err, rows) => {
        if (err) return reject(err);
        return resolve([rows, []]);
      });
    } else {
      sqliteDb.run(cleanSql, params, function (err) {
        if (err) return reject(err);
        const resultInfo = {
          insertId: this.lastID,
          affectedRows: this.changes
        };
        return resolve([resultInfo, []]);
      });
    }
  });
}

async function checkDatabase() {
  await getDbMode();
  return true;
}

const pool = {
  query
};

module.exports = { pool, checkDatabase, getDbMode };

