const express = require('express');
const { pool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { publicStudent } = require('../utils');

const router = express.Router();

router.get('/stats', async (_req, res, next) => {
  try {
    const [[{ totalNotes }]] = await pool.query("SELECT COUNT(*) AS totalNotes FROM notes WHERE status = 'approved'");
    const [[{ totalStudents }]] = await pool.query("SELECT COUNT(*) AS totalStudents FROM students WHERE status = 'active'");
    const [[{ totalSubjects }]] = await pool.query("SELECT COUNT(DISTINCT subject) AS totalSubjects FROM notes WHERE status = 'approved'");
    return res.json({ totalNotes, totalStudents, totalSubjects });
  } catch (error) { return next(error); }
});

router.get('/activities', requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 300);
    const [rows] = await pool.query('SELECT * FROM activities ORDER BY created_at DESC LIMIT ?', [limit]);
    return res.json({ activities: rows });
  } catch (error) { return next(error); }
});

router.get('/students', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM students ORDER BY registered_at DESC');
    return res.json({ students: rows.map(publicStudent) });
  } catch (error) { return next(error); }
});

router.patch('/students/:id/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['active', 'inactive'].includes(status)) return res.status(400).json({ message: 'Status must be active or inactive.' });
    const [rows] = await pool.query('SELECT name FROM students WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows || !rows[0]) return res.status(404).json({ message: 'Student account was not found.' });
    const student = rows[0];
    await pool.query('UPDATE students SET status = ? WHERE id = ?', [status, req.params.id]);
    const action = status === 'inactive' ? 'Student Deactivation' : 'Student Activation';
    const desc = `${status === 'inactive' ? 'Deactivated' : 'Activated'} account for student ${student.name}`;
    await pool.query('INSERT INTO activities (user_name, role, action, description) VALUES (?, \'admin\', ?, ?)', [req.user.email || 'Admin', action, desc]);
    return res.json({ message: 'Student status updated.' });
  } catch (error) { return next(error); }
});

router.delete('/students/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT name FROM students WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows || !rows[0]) return res.status(404).json({ message: 'Student account was not found.' });
    const student = rows[0];
    await pool.query('DELETE FROM students WHERE id = ?', [req.params.id]);
    const desc = `Deleted student account for ${student.name}`;
    await pool.query('INSERT INTO activities (user_name, role, action, description) VALUES (?, \'admin\', \'Student Account Deletion\', ?)', [req.user.email || 'Admin', desc]);
    return res.json({ message: 'Student account deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
