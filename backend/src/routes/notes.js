const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const { pool } = require('../db');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const configuredUploadDir = process.env.UPLOAD_DIR || 'uploads';
const uploadDir = path.isAbsolute(configuredUploadDir)
  ? configuredUploadDir
  : path.resolve(__dirname, '..', '..', configuredUploadDir);
let cloudinary = null;
try {
  cloudinary = require('cloudinary').v2;
} catch (_e) {}

const hasCloudinary = Boolean(
  cloudinary && (
    (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) ||
    process.env.CLOUDINARY_URL
  )
);

if (hasCloudinary) {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config();
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
  }
  console.log('☁️ Persistent cloud storage enabled with Cloudinary.');
}

async function uploadToCloudinaryIfConfigured(localFilePath, originalFilename) {
  if (!hasCloudinary) return localFilePath;
  try {
    const result = await cloudinary.uploader.upload(localFilePath, {
      resource_type: 'auto',
      folder: 'studyshare_notes',
      use_filename: true,
      unique_filename: true
    });
    // Remove local temp copy after successful cloud upload
    try { fs.unlinkSync(localFilePath); } catch (_e) {}
    return result.secure_url;
  } catch (err) {
    console.warn('Cloudinary upload error, keeping local file:', err.message);
    return localFilePath;
  }
}

const allowedExtensions = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx']);
const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedExtensions.has(path.extname(file.originalname).toLowerCase())) {
      return callback(new Error('Only PDF, DOC, DOCX, PPT, and PPTX files are allowed.'));
    }
    return callback(null, true);
  }
});

function noteDto(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    description: row.description || '',
    semester: row.semester,
    fileName: row.file_name,
    fileType: row.file_type,
    fileSize: row.file_size,
    uploadedBy: row.email,
    uploadedByName: row.uploader_name,
    studentId: row.student_id,
    uploadedAt: row.uploaded_at,
    downloads: row.downloads,
    status: row.status
  };
}

const noteSelect = `SELECT n.*, s.email, s.name AS uploader_name, s.student_id
  FROM notes n JOIN students s ON s.id = n.uploaded_by`;

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { search = '', subject = '', semester = '', mine = 'false', email = '' } = req.query;
    const conditions = [];
    const values = [];

    if (mine === 'true') {
      if (req.user) {
        conditions.push('(n.uploaded_by = ? OR LOWER(s.email) = LOWER(?))');
        values.push(req.user.id, req.user.email);
      } else if (email.trim()) {
        conditions.push('LOWER(s.email) = LOWER(?)');
        values.push(email.trim());
      } else {
        return res.status(401).json({ message: 'Authentication is required.' });
      }
    } else {
      conditions.push("n.status = 'approved'");
    }

    if (email.trim() && mine !== 'true') {
      conditions.push('LOWER(s.email) = LOWER(?)');
      values.push(email.trim());
    }

    if (search.trim()) {
      conditions.push('(n.title LIKE ? OR n.subject LIKE ? OR n.description LIKE ? OR s.name LIKE ? OR s.student_id LIKE ? OR n.file_name LIKE ?)');
      const term = `%${search.trim()}%`;
      values.push(term, term, term, term, term, term);
    }
    if (subject) { conditions.push('n.subject = ?'); values.push(subject); }
    if (semester) { conditions.push('n.semester = ?'); values.push(semester); }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(`${noteSelect} ${whereClause} ORDER BY n.uploaded_at DESC`, values);
    return res.json({ notes: rows.map(noteDto) });
  } catch (error) { return next(error); }
});

router.post('/', requireAuth, requireRole('student'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'A note file is required.' });
    const { title, subject, semester, description = '' } = req.body;
    if (!title || !subject || !semester) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Title, subject, and semester are required.' });
    }

    const savedFilePath = await uploadToCloudinaryIfConfigured(req.file.path, req.file.originalname);

    const [result] = await pool.query(
      `INSERT INTO notes (title, subject, description, semester, file_name, file_type, file_size, file_path, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title.trim(), subject.trim(), description.trim(), semester.trim(), req.file.originalname, req.file.mimetype, req.file.size, savedFilePath, req.user.id]
    );
    await pool.query(
      'INSERT INTO activities (user_name, role, action, description) SELECT name, \'student\', \'Note upload\', ? FROM students WHERE id = ?',
      [`Uploaded note: ${title.trim()}`, req.user.id]
    );
    return res.status(201).json({ id: result.insertId, message: 'Note uploaded successfully.', filePath: savedFilePath });
  } catch (error) { return next(error); }
});

router.get('/:id/download', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`${noteSelect} WHERE n.id = ? AND n.status = 'approved'`, [req.params.id]);
    const note = rows[0];
    if (!note) return res.status(404).json({ message: 'Note was not found.' });

    await pool.query('UPDATE notes SET downloads = downloads + 1 WHERE id = ?', [req.params.id]);

    // If file is stored in Cloudinary or remote storage, redirect to CDN URL
    if (note.file_path && (note.file_path.startsWith('http://') || note.file_path.startsWith('https://'))) {
      return res.redirect(note.file_path);
    }

    // Local file fallback
    if (!fs.existsSync(note.file_path)) {
      return res.status(404).json({ message: 'Note file was not found on server.' });
    }
    return res.download(note.file_path, note.file_name);
  } catch (error) { return next(error); }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query(`${noteSelect} WHERE n.id = ? LIMIT 1`, [req.params.id]);
    const note = rows[0];
    if (!note) return res.status(404).json({ message: 'Note was not found.' });
    return res.json({ note: noteDto(note) });
  } catch (error) { return next(error); }
});

router.put('/:id', requireAuth, requireRole('student', 'admin'), upload.single('file'), async (req, res, next) => {
  try {
    const condition = req.user.role === 'admin' ? 'id = ?' : 'id = ? AND uploaded_by = ?';
    const checkParams = req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id];
    
    const [existing] = await pool.query(`SELECT * FROM notes WHERE ${condition} LIMIT 1`, checkParams);
    if (!existing || !existing[0]) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: 'Note was not found or access denied.' });
    }

    const currentNote = existing[0];
    const title = (req.body.title && req.body.title.trim()) ? req.body.title.trim() : currentNote.title;
    const subject = (req.body.subject && req.body.subject.trim()) ? req.body.subject.trim() : currentNote.subject;
    const semester = (req.body.semester && req.body.semester.trim()) ? req.body.semester.trim() : currentNote.semester;
    const description = (req.body.description !== undefined) ? req.body.description.trim() : (currentNote.description || '');

    let fileName = currentNote.file_name;
    let fileType = currentNote.file_type;
    let fileSize = currentNote.file_size;
    let filePath = currentNote.file_path;

    if (req.file) {
      if (currentNote.file_path && !currentNote.file_path.startsWith('http') && fs.existsSync(currentNote.file_path) && currentNote.file_path !== req.file.path) {
        try { fs.unlinkSync(currentNote.file_path); } catch(e){}
      }
      fileName = req.file.originalname;
      fileType = req.file.mimetype;
      fileSize = req.file.size;
      filePath = await uploadToCloudinaryIfConfigured(req.file.path, req.file.originalname);
    }

    const updateParams = req.user.role === 'admin'
      ? [title, subject, semester, description, fileName, fileType, fileSize, filePath, req.params.id]
      : [title, subject, semester, description, fileName, fileType, fileSize, filePath, req.params.id, req.user.id];

    await pool.query(
      `UPDATE notes SET title = ?, subject = ?, semester = ?, description = ?, file_name = ?, file_type = ?, file_size = ?, file_path = ? WHERE ${condition}`,
      updateParams
    );

    await pool.query(
      'INSERT INTO activities (user_name, role, action, description) VALUES (?, ?, \'Note Edit\', ?)',
      [req.user.email, req.user.role, `Updated note: ${title}`]
    );

    return res.json({ message: 'Note updated successfully.' });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return next(error);
  }
});

router.delete('/:id', requireAuth, requireRole('student', 'admin'), async (req, res, next) => {
  try {
    const condition = req.user.role === 'admin' ? 'id = ?' : 'id = ? AND uploaded_by = ?';
    const params = req.user.role === 'admin' ? [req.params.id] : [req.params.id, req.user.id];
    const [rows] = await pool.query(`SELECT file_path FROM notes WHERE ${condition}`, params);
    if (!rows[0]) return res.status(404).json({ message: 'Note was not found.' });
    await pool.query(`DELETE FROM notes WHERE ${condition}`, params);
    if (fs.existsSync(rows[0].file_path)) fs.unlinkSync(rows[0].file_path);
    return res.json({ message: 'Note deleted successfully.' });
  } catch (error) { return next(error); }
});

module.exports = { router, uploadDir };
