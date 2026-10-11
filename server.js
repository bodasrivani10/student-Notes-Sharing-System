const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { checkDatabase } = require('./db');
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const dashboardRoutes = require('./routes/dashboard');
const { ensureUploadDirectory } = require('./utils');
const { uploadDir } = require('./routes/notes');

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'studyshare_jwt_secret_8f92Kx72Lm41Qp93Zt65';
}

const app = express();
const port = Number(process.env.PORT || 3000);

ensureUploadDirectory(uploadDir);
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes.router);
app.use('/api/dashboard', dashboardRoutes);
app.get('/api/health', async (_req, res) => {
  try {
    await checkDatabase();
    return res.json({ status: 'ok', database: 'connected' });
  } catch {
    return res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.use(express.static(path.resolve(__dirname, '..', '..')));
app.use((error, _req, res, _next) => {
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'File exceeds the 50 MB limit.' });
  if (error.message && error.message.includes('Only PDF')) return res.status(400).json({ message: error.message });
  console.error(error);
  return res.status(500).json({ message: 'Internal server error.' });
});

checkDatabase()
  .then(() => {
    const server = app.listen(port, () => console.log(`StudyShare backend running at http://localhost:${port}`));
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. Stop the existing backend (Ctrl+C in its terminal) before starting another one.`);
      } else {
        console.error('Could not start backend:', error.message);
      }
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error('Could not connect to MySQL:', error.message);
    process.exit(1);
  });
