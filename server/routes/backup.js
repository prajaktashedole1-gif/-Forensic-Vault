const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { reloadDatabase, getOne, getAll, runInsert, runStmt, createAuditLog, createNotification, getSetting, setSetting } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { BACKUPS_DIR, decryptBackupPayload, validateAndRestoreBundle, createBackupSnapshot } = require('../services/backupService');
const { dispatchEmailAlert } = require('../services/emailService');

const router = express.Router();
router.use(authenticateToken);
router.use(requireRole('admin'));

const uploadBackup = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// GET /api/backup — List all backups + schedule settings
router.get('/', (req, res) => {
  try {
    const backups = getAll(
      `SELECT b.*, u.full_name as created_by_name
       FROM backups b LEFT JOIN users u ON b.created_by = u.id
       ORDER BY b.created_at DESC`
    );
    const schedule = {
      auto_backup_enabled: getSetting('auto_backup_enabled', 'true') === 'true',
      auto_backup_interval_hours: parseInt(getSetting('auto_backup_interval_hours', '24'), 10) || 24,
      email_alerts_enabled: getSetting('email_alerts_enabled', 'true') === 'true',
    };
    res.json({ backups, schedule });
  } catch (err) {
    console.error('List backups error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/backup/schedule — Update automated backup & email alert policy
router.put('/schedule', (req, res) => {
  try {
    const { auto_backup_enabled, auto_backup_interval_hours, email_alerts_enabled } = req.body;
    if (auto_backup_enabled !== undefined) {
      setSetting('auto_backup_enabled', Boolean(auto_backup_enabled));
    }
    if (auto_backup_interval_hours !== undefined) {
      const hours = Math.min(168, Math.max(1, parseInt(auto_backup_interval_hours, 10) || 24));
      setSetting('auto_backup_interval_hours', hours);
    }
    if (email_alerts_enabled !== undefined) {
      setSetting('email_alerts_enabled', Boolean(email_alerts_enabled));
    }
    createAuditLog(req.user.id, 'UPDATE', 'system', null, 'Updated automated backup & alert settings', req.ip, req.headers['user-agent']);
    res.json({
      schedule: {
        auto_backup_enabled: getSetting('auto_backup_enabled', 'true') === 'true',
        auto_backup_interval_hours: parseInt(getSetting('auto_backup_interval_hours', '24'), 10) || 24,
        email_alerts_enabled: getSetting('email_alerts_enabled', 'true') === 'true',
      },
    });
  } catch (err) {
    console.error('Update backup schedule error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/backup/create — Create an encrypted & checksummed snapshot of DB + evidence files
router.post('/create', (req, res) => {
  try {
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const backup = createBackupSnapshot({
      userId: req.user.id,
      username: req.user.username,
      notes,
      triggerType: 'manual',
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.status(201).json({ backup });
  } catch (err) {
    console.error('Create backup error:', err);
    res.status(500).json({ error: 'Failed to create backup.' });
  }
});

// GET /api/backup/:id/download — Download encrypted backup file
router.get('/:id/download', (req, res) => {
  try {
    const b = getOne('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!b) return res.status(404).json({ error: 'Backup not found.' });
    const fullPath = path.join(BACKUPS_DIR, path.basename(b.filename));
    if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Backup file missing on disk.' });

    createAuditLog(req.user.id, 'DOWNLOAD', 'backup', b.id, `Downloaded backup ${b.filename}`, req.ip, req.headers['user-agent']);
    res.download(fullPath, b.filename);
  } catch (err) {
    console.error('Download backup error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/backup/:id/verify — Verify encrypted archive & internal SHA-256 checksums without restoring
router.post('/:id/verify', (req, res) => {
  try {
    const b = getOne('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!b) return res.status(404).json({ error: 'Backup not found.' });
    const fullPath = path.join(BACKUPS_DIR, path.basename(b.filename));
    if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Backup file missing on disk.' });

    const archiveBuf = fs.readFileSync(fullPath);
    const archiveHash = crypto.createHash('sha256').update(archiveBuf).digest('hex');
    if (archiveHash !== b.sha256_hash) {
      return res.json({ verified: false, message: 'Backup archive SHA-256 mismatch!' });
    }

    const bundle = decryptBackupPayload(archiveBuf);
    const dbBuf = Buffer.from(bundle.database_base64, 'base64');
    const dbHash = crypto.createHash('sha256').update(dbBuf).digest('hex');
    if (dbHash !== bundle.database_sha256) {
      return res.json({ verified: false, message: 'Database snapshot checksum failed!' });
    }

    for (const f of (bundle.evidence_files || [])) {
      const h = crypto.createHash('sha256').update(Buffer.from(f.content_base64, 'base64')).digest('hex');
      if (h !== f.sha256_hash) {
        return res.json({ verified: false, message: `Corrupted evidence file inside backup: ${f.filename}` });
      }
    }

    res.json({
      verified: true,
      archive_sha256: archiveHash,
      database_sha256: dbHash,
      evidence_files: (bundle.evidence_files || []).length,
      message: `Backup verified: AES-256-GCM auth tag & ${(bundle.evidence_files || []).length + 1} SHA-256 checksums intact.`,
    });
  } catch (err) {
    console.error('Verify backup error:', err);
    res.status(400).json({ verified: false, error: err.message || 'Backup verification failed.' });
  }
});

// POST /api/backup/:id/restore — Restore database & evidence files from a stored encrypted backup
router.post('/:id/restore', async (req, res) => {
  try {
    const b = getOne('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!b) return res.status(404).json({ error: 'Backup not found.' });
    const fullPath = path.join(BACKUPS_DIR, path.basename(b.filename));
    if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Backup file missing on disk.' });

    const archiveBuf = fs.readFileSync(fullPath);
    const archiveHash = crypto.createHash('sha256').update(archiveBuf).digest('hex');
    if (archiveHash !== b.sha256_hash) {
      return res.status(400).json({ error: 'Backup archive SHA-256 verification failed. Restore aborted.' });
    }

    const existingBackups = getAll('SELECT * FROM backups');
    const bundle = decryptBackupPayload(archiveBuf);
    const restoredFiles = validateAndRestoreBundle(bundle);
    await reloadDatabase();

    // Preserve catalog entries for backup archives that still exist on disk
    for (const row of existingBackups) {
      const p = path.join(BACKUPS_DIR, path.basename(row.filename));
      if (fs.existsSync(p) && !getOne('SELECT id FROM backups WHERE filename = ?', [row.filename])) {
        runInsert(
          `INSERT INTO backups (id, filename, size_bytes, sha256_hash, evidence_count, trigger_type, notes, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
          [row.id, row.filename, row.size_bytes, row.sha256_hash, row.evidence_count, row.trigger_type, row.notes, row.created_by, row.created_at]
        );
      }
    }

    createAuditLog(req.user.id, 'UPDATE', 'backup', b.id, `Restored vault from backup ${b.filename} (${restoredFiles} files)`, req.ip, req.headers['user-agent']);
    createNotification({
      targetRole: 'admin',
      type: 'backup',
      severity: 'warning',
      title: 'Vault Restored From Backup',
      message: `${req.user.full_name} restored the database and ${restoredFiles} evidence file(s) from "${b.filename}".`,
      link: '/backup',
    });
    dispatchEmailAlert({
      eventType: 'backup_restore',
      subject: `[Forensic Vault] Vault Restored from ${b.filename}`,
      body: `Administrator ${req.user.full_name} restored the SQLite database and ${restoredFiles} evidence file(s) from "${b.filename}".`,
    });

    res.json({ message: `Vault restored cleanly from ${b.filename} (${restoredFiles} evidence file(s)).`, restored_files: restoredFiles });
  } catch (err) {
    console.error('Restore backup error:', err);
    res.status(400).json({ error: err.message || 'Failed to restore backup.' });
  }
});

// POST /api/backup/restore-upload — Restore directly from an uploaded .fvbackup file
router.post('/restore-upload', uploadBackup.single('backup'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No backup file uploaded.' });
    const bundle = decryptBackupPayload(req.file.buffer);
    const restoredFiles = validateAndRestoreBundle(bundle);
    await reloadDatabase();

    createAuditLog(req.user.id, 'UPDATE', 'backup', null, `Restored vault from uploaded backup "${req.file.originalname}" (${restoredFiles} files)`, req.ip, req.headers['user-agent']);
    res.json({ message: `Restored vault from uploaded archive "${req.file.originalname}" (${restoredFiles} evidence file(s)).`, restored_files: restoredFiles });
  } catch (err) {
    console.error('Restore uploaded backup error:', err);
    res.status(400).json({ error: err.message || 'Invalid or corrupted backup file.' });
  }
});

// DELETE /api/backup/:id — Delete a stored backup
router.delete('/:id', (req, res) => {
  try {
    const b = getOne('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!b) return res.status(404).json({ error: 'Backup not found.' });
    const fullPath = path.join(BACKUPS_DIR, path.basename(b.filename));
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    runStmt('DELETE FROM backups WHERE id = ?', [b.id]);
    createAuditLog(req.user.id, 'DELETE', 'backup', b.id, `Deleted backup ${b.filename}`, req.ip, req.headers['user-agent']);
    res.json({ message: `Backup ${b.filename} deleted.` });
  } catch (err) {
    console.error('Delete backup error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
