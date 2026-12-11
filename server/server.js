const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const { initDatabase } = require('./database');
const { startBackupScheduler } = require('./services/backupService');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads and backups directories exist
const uploadsDir = path.join(__dirname, 'uploads');
const backupsDir = path.join(__dirname, 'backups');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

async function startServer() {
  await initDatabase();
  startBackupScheduler();
  console.log('Database initialized and automated backup scheduler active.');

  // Routes — Core & Phase 2
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/cases', require('./routes/cases'));
  app.use('/api/evidence', require('./routes/evidence'));
  app.use('/api/custody', require('./routes/custody'));
  app.use('/api/audit', require('./routes/audit'));
  app.use('/api/dashboard', require('./routes/dashboard'));
  app.use('/api/reports', require('./routes/reports'));
  app.use('/api/timeline', require('./routes/timeline'));
  app.use('/api/relationships', require('./routes/relationships'));
  app.use('/api/analysis', require('./routes/analysis'));

  // Routes — Phase 3 MCA Major Project Features
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/search', require('./routes/search'));
  app.use('/api/backup', require('./routes/backup'));

  // Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'Forensic Vault API', version: '3.0.0', timestamp: new Date().toISOString() });
  });

  // 404
  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large. Maximum size exceeded.' });
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.listen(PORT, () => {
    console.log(`\n╔══════════════════════════════════════════════╗`);
    console.log(`║   Forensic Vault API Server v3.0             ║`);
    console.log(`║   Running on http://localhost:${PORT}            ║`);
    console.log(`╚══════════════════════════════════════════════╝\n`);
  });
}

startServer().catch(err => { console.error('Failed to start server:', err); process.exit(1); });

module.exports = app;
