const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { publicStudent, publicAdmin } = require('../utils');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function tokenFor(user, role) {
  return jwt.sign({ id: user.id, role, email: user.email }, process.env.JWT_SECRET, { expiresIn: '2h' });
}

async function addActivity(userName, role, action, description) {
  await pool.query(
    'INSERT INTO activities (user_name, role, action, description) VALUES (?, ?, ?, ?)',
    [userName, role, action, description]
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, studentId, email, password, branch = '', year = '' } = req.body;
    const fullName = typeof name === 'string' ? name.trim() : '';
    if (!fullName || !studentId || !email || !password) {
      return res.status(400).json({ message: 'Name, student ID, email, and password are required.' });
    }
    if (!/^[\p{L} ]+$/u.test(fullName)) {
      return res.status(400).json({ message: 'Name can contain letters and spaces only.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must contain at least 6 characters.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      `INSERT INTO students (student_id, name, email, password_hash, branch, year)
       VALUES (?, ?, LOWER(?), ?, ?, ?)`,
      [studentId.trim(), fullName, email.trim(), passwordHash, branch, year]
    );
    await addActivity(fullName, 'student', 'Student registration', `Registered student account (${studentId.trim()})`);
    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    console.log(`\n🎉 [SQL INSERT] New student registered in database:`);
    console.log(`   Table: students | ID: ${studentId.trim()} | Name: ${fullName} | Email: ${email.trim()}\n`);
    return res.status(201).json({ student: publicStudent(rows[0]) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email or student ID is already registered.' });
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { role = 'student', identifier, email, password } = req.body;
    const loginIdentifier = (identifier || email || '').trim().toLowerCase();
    if (!loginIdentifier || !password || !['student', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Role, identifier, and password are required.' });
    }

    const table = role === 'student' ? 'students' : 'admins';
    const identityClause = role === 'student' ? '(email = ? OR LOWER(student_id) = ?)' : '(email = ? OR LOWER(admin_id) = ?)';
    const params = [loginIdentifier, loginIdentifier];
    const [rows] = await pool.query(`SELECT * FROM ${table} WHERE ${identityClause} LIMIT 1`, params);
    const user = rows[0];
    const passwordMatches = user && await bcrypt.compare(password, user.password_hash);

    if (!user || !passwordMatches) return res.status(401).json({ message: 'Invalid credentials.' });
    if (role === 'student' && user.status === 'inactive') return res.status(403).json({ message: 'This student account is inactive.' });

    const safeUser = role === 'student' ? publicStudent(user) : publicAdmin(user);
    await addActivity(user.name, role, `${role === 'admin' ? 'Admin' : 'Student'} login`, `${user.name} logged in.`);
    console.log(`\n🔑 [USER LOGIN] Role: ${role.toUpperCase()} | Name: ${user.name} | Email: ${user.email}\n`);
    return res.json({ token: tokenFor(user, role), user: { ...safeUser, role } });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const table = req.user.role === 'student' ? 'students' : 'admins';
    const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id = ? LIMIT 1`, [req.user.id]);
    if (!rows[0]) return res.status(404).json({ message: 'User account was not found.' });
    return res.json({ user: req.user.role === 'student' ? { ...publicStudent(rows[0]), role: 'student' } : publicAdmin(rows[0]) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
