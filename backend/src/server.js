const path = require('path');
const fs = require('fs');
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
const rootDir = path.resolve(__dirname, '..', '..');
ensureUploadDirectory(uploadDir);

const configuredFrontend = process.env.FRONTEND_URL || process.env.CORS_ORIGIN;
const allowedOrigins = configuredFrontend
  ? configuredFrontend.split(',').map(o => o.trim()).filter(Boolean)
  : null;

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (Postman, curl, server-to-server, health checks)
    if (!origin) return callback(null, true);

    // If FRONTEND_URL or CORS_ORIGIN is explicitly set
    if (allowedOrigins) {
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      // Support subdomains if wildcard pattern provided like *.vercel.app
      for (const pattern of allowedOrigins) {
        if (pattern.startsWith('*.') && origin.endsWith(pattern.slice(1))) {
          return callback(null, true);
        }
      }
    }

    // Always allow localhost in development or testing
    if (process.env.NODE_ENV !== 'production') {
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return callback(null, true);
      }
    }

    // In production, reject unauthorized origins if allowedOrigins was specified
    if (allowedOrigins) {
      return callback(new Error(`CORS blocked for origin: ${origin}. Add it to FRONTEND_URL in backend environment.`));
    }

    // Default: allow origin if no restrictive FRONTEND_URL was set
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));
app.options('*', cors());
app.use(express.json());
app.use(morgan('dev'));
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes.router);
app.use('/api/dashboard', dashboardRoutes);
app.get('/api', (_req, res) => {
  return res.json({
    status: 'ok',
    message: 'StudyShare API server is active',
    frontend: '/'
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await checkDatabase();
    const mode = await require('./db').getDbMode();
    return res.json({ server: 'ok', database: 'connected', engine: mode });
  } catch (err) {
    console.error('Health check database error:', err.message);
    return res.status(503).json({ server: 'ok', database: 'disconnected', error: err.message });
  }
});

// Explicit root route
app.get(['/', '/index.html', '/Index.html'], (_req, res) => {
  return res.sendFile(path.join(rootDir, 'Index.html'));
});

// Case-insensitive HTML file resolver (vital for Linux cloud deployments)
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const reqPath = decodeURI(req.path).replace(/^\//, '');
  if (!reqPath || reqPath.startsWith('api/') || reqPath.startsWith('uploads/')) return next();

  const directPath = path.join(rootDir, reqPath);
  if (fs.existsSync(directPath)) return next();

  try {
    const files = fs.readdirSync(rootDir);
    const match = files.find(f => f.toLowerCase() === reqPath.toLowerCase());
    if (match) {
      return res.sendFile(path.join(rootDir, match));
    }
  } catch (_err) {
    // continue to express.static
  }
  next();
});

app.use(express.static(rootDir));
app.use((error, _req, res, _next) => {
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'File exceeds the 50 MB limit.' });
  if (error.message && error.message.includes('Only PDF')) return res.status(400).json({ message: error.message });
  console.error(error);
  return res.status(500).json({ message: 'Internal server error.' });
});

checkDatabase()
  .then(() => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`StudyShare server running on port ${port}`);
      console.log(`➜ Home Page:          http://localhost:${port}/`);
      console.log(`➜ Student Dashboard:  http://localhost:${port}/student-dashboard.html`);
      console.log(`➜ Login Page:         http://localhost:${port}/Login.html`);
    });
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
