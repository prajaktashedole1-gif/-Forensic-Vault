const crypto = require('crypto');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');
const { DB_PATH, saveDb, getOne, runInsert, createAuditLog, createNotification, getSetting } = require('../database');
const { JWT_SECRET } = require('../middleware/auth');

const BACKUPS_DIR = path.join('/tmp', 'forensic-vault', 'backups');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function getBackupKey() {
  const secret = process.env.BACKUP_SECRET || JWT_SECRET;
  return crypto.createHash('sha256').update(`fv-backup-key::${secret}`).digest();
}

function encryptBackupPayload(bundleObj) {
  const jsonBuf = Buffer.from(JSON.stringify(bundleObj), 'utf8');
  const compressed = zlib.gzipSync(jsonBuf);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getBackupKey(), iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope = {
    format: 'FORENSIC_VAULT_BACKUP_V1',
    cipher: 'aes-256-gcm',
    compression: 'gzip',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    payload: encrypted.toString('base64'),
  };
  return Buffer.from(JSON.stringify(envelope), 'utf8');
}

function decryptBackupPayload(fileBuffer) {
  let envelope;
  try {
    envelope = JSON.parse(fileBuffer.toString('utf8'));
  } catch {
    throw new Error('Invalid backup file format.');
  }
  if (envelope.format !== 'FORENSIC_VAULT_BACKUP_V1' || !envelope.iv || !envelope.authTag || !envelope.payload) {
    throw new Error('Unrecognized backup envelope.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', getBackupKey(), Buffer.from(envelope.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'hex'));
  const compressed = Buffer.concat([
    decipher.update(Buffer.from(envelope.payload, 'base64')),
    decipher.final(),
  ]);
  const jsonBuf = zlib.gunzipSync(compressed);
  return JSON.parse(jsonBuf.toString('utf8'));
}

function validateAndRestoreBundle(bundle) {
  if (!bundle || !bundle.database_base64 || !bundle.database_sha256) {
    throw new Error('Backup payload missing database image.');
  }
  const dbBuf = Buffer.from(bundle.database_base64, 'base64');
  const actualDbHash = crypto.createHash('sha256').update(dbBuf).digest('hex');
  if (actualDbHash !== bundle.database_sha256) {
    throw new Error('Database checksum mismatch inside backup!');
  }

  const files = Array.isArray(bundle.evidence_files) ? bundle.evidence_files : [];
  for (const f of files) {
    const fileBuf = Buffer.from(f.content_base64, 'base64');
    const h = crypto.createHash('sha256').update(fileBuf).digest('hex');
    if (h !== f.sha256_hash) {
      throw new Error(`Evidence file checksum mismatch for ${f.filename}!`);
    }
  }

  fs.writeFileSync(DB_PATH, dbBuf);
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  for (const f of files) {
    const safeName = path.basename(f.filename);
    fs.writeFileSync(path.join(UPLOADS_DIR, safeName), Buffer.from(f.content_base64, 'base64'));
  }
  return files.length;
}

function createBackupSnapshot({ userId = null, username = 'system-scheduler', notes = null, triggerType = 'manual', ip = null, userAgent = null }) {
  saveDb();
  const dbBuf = fs.readFileSync(DB_PATH);
  const dbHash = crypto.createHash('sha256').update(dbBuf).digest('hex');

  const evidenceFiles = [];
  if (fs.existsSync(UPLOADS_DIR)) {
    for (const name of fs.readdirSync(UPLOADS_DIR)) {
      const fullPath = path.join(UPLOADS_DIR, name);
      if (fs.statSync(fullPath).isFile()) {
        const buf = fs.readFileSync(fullPath);
        evidenceFiles.push({
          filename: name,
          size_bytes: buf.length,
          sha256_hash: crypto.createHash('sha256').update(buf).digest('hex'),
          content_base64: buf.toString('base64'),
        });
      }
    }
  }

  const bundle = {
    version: '3.1.0',
    trigger_type: triggerType,
    created_at: new Date().toISOString(),
    created_by: username,
    database_sha256: dbHash,
    database_base64: dbBuf.toString('base64'),
    evidence_files: evidenceFiles,
  };

  const archiveBuf = encryptBackupPayload(bundle);
  const archiveHash = crypto.createHash('sha256').update(archiveBuf).digest('hex');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `forensic_vault_${triggerType}_${stamp}.fvbackup`;
  fs.writeFileSync(path.join(BACKUPS_DIR, filename), archiveBuf);

  const result = runInsert(
    `INSERT INTO backups (filename, size_bytes, sha256_hash, evidence_count, trigger_type, notes, created_by) VALUES (?,?,?,?,?,?,?)`,
    [filename, archiveBuf.length, archiveHash, evidenceFiles.length, triggerType, notes, userId]
  );

  const backup = getOne(
    `SELECT b.*, u.full_name as created_by_name FROM backups b LEFT JOIN users u ON b.created_by=u.id WHERE b.id=?`,
    [result.lastInsertRowid]
  );

  createAuditLog(userId, 'CREATE', 'backup', backup.id, `Created ${triggerType} encrypted backup ${filename} (${evidenceFiles.length} evidence files)`, ip, userAgent);
  createNotification({
    targetRole: 'admin',
    type: 'backup',
    severity: 'success',
    title: triggerType === 'automated' ? 'Automated Encrypted Backup Completed' : 'Encrypted Backup Created',
    message: `Snapshot "${filename}" created (${evidenceFiles.length} files, SHA-256 verified).`,
    link: '/backup',
  });

  return backup;
}

let schedulerTimer = null;

function startBackupScheduler() {
  if (schedulerTimer) clearInterval(schedulerTimer);
  // Check every 30 minutes whether an automated snapshot is due
  schedulerTimer = setInterval(() => {
    try {
      const enabled = getSetting('auto_backup_enabled', 'true') === 'true';
      if (!enabled) return;

      const intervalHours = Math.max(1, parseInt(getSetting('auto_backup_interval_hours', '24'), 10) || 24);
      const latest = getOne("SELECT created_at FROM backups ORDER BY id DESC LIMIT 1");
      if (!latest) {
        createBackupSnapshot({ notes: 'Initial automated snapshot', triggerType: 'automated' });
        return;
      }
      const ageMs = Date.now() - new Date(latest.created_at).getTime();
      if (ageMs >= intervalHours * 60 * 60 * 1000) {
        createBackupSnapshot({ notes: `Scheduled automated snapshot (${intervalHours}h policy)`, triggerType: 'automated' });
      }
    } catch (err) {
      console.error('Automated backup scheduler error:', err.message);
    }
  }, 30 * 60 * 1000);
}

module.exports = {
  BACKUPS_DIR,
  UPLOADS_DIR,
  encryptBackupPayload,
  decryptBackupPayload,
  validateAndRestoreBundle,
  createBackupSnapshot,
  startBackupScheduler,
};
