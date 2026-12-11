const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { broadcastNotification } = require('./services/notificationBus');

const DB_PATH = path.join(__dirname, 'forensic_vault.db');

let SQLModule = null;
let db;

async function initDatabase() {
  if (!SQLModule) SQLModule = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQLModule.Database(fileBuffer);
  } else {
    db = new SQLModule.Database();
  }

  db.run('PRAGMA foreign_keys = ON');
  createTables();
  migrateSchema();
  seedIfEmpty();
  saveDb();
  return db;
}

async function reloadDatabase() {
  if (!SQLModule) SQLModule = await initSqlJs();
  if (!fs.existsSync(DB_PATH)) throw new Error('Database file not found on disk.');
  const fileBuffer = fs.readFileSync(DB_PATH);
  if (db) {
    try { db.close(); } catch (e) { /* ignore */ }
  }
  db = new SQLModule.Database(fileBuffer);
  db.run('PRAGMA foreign_keys = ON');
  createTables();
  migrateSchema();
  saveDb();
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized.');
  return db;
}

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// Auto-save periodically
setInterval(() => { if (db) saveDb(); }, 5000);

// Sanitize params: replace undefined with null
function sanitize(params) {
  return params.map(p => p === undefined ? null : p);
}

function getOne(sql, params = []) {
  const stmt = db.prepare(sql);
  const safe = sanitize(params);
  if (safe.length) stmt.bind(safe);
  let row = null;
  if (stmt.step()) row = stmt.getAsObject();
  stmt.free();
  return row;
}

function getAll(sql, params = []) {
  const stmt = db.prepare(sql);
  const safe = sanitize(params);
  if (safe.length) stmt.bind(safe);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function runStmt(sql, params = []) {
  db.run(sql, sanitize(params));
  saveDb();
}

function runInsert(sql, params = []) {
  db.run(sql, sanitize(params));
  const id = db.exec("SELECT last_insert_rowid() as id")[0].values[0][0];
  saveDb();
  return { lastInsertRowid: id };
}

function createTables() {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT CHECK(role IN ('admin','investigator','auditor','viewer')) NOT NULL DEFAULT 'investigator',
    avatar_url TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_number TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT CHECK(status IN ('open','in_progress','closed','archived')) DEFAULT 'open',
    priority TEXT CHECK(priority IN ('low','medium','high','critical')) DEFAULT 'medium',
    assigned_to INTEGER REFERENCES users(id),
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    closed_at DATETIME
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS evidence (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER REFERENCES cases(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    file_type TEXT NOT NULL,
    sha256_hash TEXT NOT NULL,
    description TEXT,
    tags TEXT,
    uploaded_by INTEGER REFERENCES users(id),
    storage_path TEXT NOT NULL,
    is_verified INTEGER DEFAULT 1,
    metadata TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chain_of_custody (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    evidence_id INTEGER REFERENCES evidence(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    performed_by INTEGER REFERENCES users(id),
    details TEXT,
    ip_address TEXT,
    prev_hash TEXT,
    entry_hash TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id INTEGER,
    details TEXT,
    ip_address TEXT,
    user_agent TEXT,
    prev_hash TEXT,
    entry_hash TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS case_relationships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id_1 INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    case_id_2 INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL DEFAULT 'related',
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(case_id_1, case_id_2)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS evidence_analysis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    evidence_id INTEGER NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
    risk_level TEXT CHECK(risk_level IN ('low','medium','high','critical')) NOT NULL DEFAULT 'low',
    findings TEXT NOT NULL,
    summary TEXT,
    analyzed_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Phase 3: Real-time Notifications table (supports low/medium/high/critical + legacy info/success/warning)
  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    target_role TEXT,
    type TEXT NOT NULL,
    severity TEXT CHECK(severity IN ('low','medium','high','critical','info','success','warning')) NOT NULL DEFAULT 'low',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Phase 4: User Sessions, Notification Preferences & Issued Reports Verification Ledger
  db.run(`CREATE TABLE IF NOT EXISTS user_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    jti TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address TEXT,
    user_agent TEXT,
    revoked INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    critical_alerts INTEGER DEFAULT 1,
    high_alerts INTEGER DEFAULT 1,
    medium_alerts INTEGER DEFAULT 1,
    low_alerts INTEGER DEFAULT 1,
    email_enabled INTEGER DEFAULT 1,
    sse_enabled INTEGER DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS issued_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_uid TEXT UNIQUE NOT NULL,
    report_type TEXT NOT NULL,
    entity_id INTEGER,
    evidence_sha256 TEXT,
    ledger_valid INTEGER DEFAULT 1,
    issued_by INTEGER REFERENCES users(id),
    summary TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Phase 3: Backups metadata table
  db.run(`CREATE TABLE IF NOT EXISTS backups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256_hash TEXT NOT NULL,
    evidence_count INTEGER DEFAULT 0,
    trigger_type TEXT DEFAULT 'manual',
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Phase 4: Email Alerts & System Settings tables
  db.run(`CREATE TABLE IF NOT EXISTS email_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipient_email TEXT NOT NULL,
    recipient_name TEXT,
    event_type TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT CHECK(status IN ('sent','logged','failed')) NOT NULL DEFAULT 'logged',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
}

function computeCustodyHash({ evidence_id, action, performed_by, details, ip_address, prev_hash, created_at }) {
  const payload = JSON.stringify({
    evidence_id: Number(evidence_id),
    action: action || '',
    performed_by: performed_by != null ? Number(performed_by) : null,
    details: details || null,
    ip_address: ip_address || null,
    prev_hash: prev_hash || 'GENESIS',
    created_at: created_at || '',
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function computeAuditHash({ user_id, action, entity_type, entity_id, details, ip_address, user_agent, prev_hash, created_at }) {
  const payload = JSON.stringify({
    user_id: user_id != null ? Number(user_id) : null,
    action: action || '',
    entity_type: entity_type || null,
    entity_id: entity_id != null ? Number(entity_id) : null,
    details: details || null,
    ip_address: ip_address || null,
    user_agent: user_agent || null,
    prev_hash: prev_hash || 'GENESIS',
    created_at: created_at || '',
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

// Safely migrate existing databases without losing existing data
function migrateSchema() {
  try {
    const evCols = getAll("PRAGMA table_info(evidence)");
    if (!evCols.some(c => c.name === 'metadata')) {
      db.run('ALTER TABLE evidence ADD COLUMN metadata TEXT');
      console.log('Migration: Added metadata column to evidence table.');
    }
  } catch (e) { /* ignore */ }

  // Add hash-chain columns to chain_of_custody if missing & backfill existing entries
  try {
    const cocCols = getAll("PRAGMA table_info(chain_of_custody)");
    let added = false;
    if (!cocCols.some(c => c.name === 'prev_hash')) {
      db.run('ALTER TABLE chain_of_custody ADD COLUMN prev_hash TEXT');
      added = true;
    }
    if (!cocCols.some(c => c.name === 'entry_hash')) {
      db.run('ALTER TABLE chain_of_custody ADD COLUMN entry_hash TEXT');
      added = true;
    }
    if (added) {
      console.log('Migration: Added prev_hash/entry_hash columns to chain_of_custody.');
    }
    // Backfill any unhashed custody rows per evidence item chronologically
    const unhashedEv = getAll('SELECT DISTINCT evidence_id FROM chain_of_custody WHERE entry_hash IS NULL');
    for (const row of unhashedEv) {
      const entries = getAll('SELECT * FROM chain_of_custody WHERE evidence_id=? ORDER BY id ASC', [row.evidence_id]);
      let prev = 'GENESIS';
      for (const entry of entries) {
        if (!entry.entry_hash) {
          const hash = computeCustodyHash({
            evidence_id: entry.evidence_id,
            action: entry.action,
            performed_by: entry.performed_by,
            details: entry.details,
            ip_address: entry.ip_address,
            prev_hash: prev,
            created_at: entry.created_at,
          });
          db.run('UPDATE chain_of_custody SET prev_hash=?, entry_hash=? WHERE id=?', [prev, hash, entry.id]);
          prev = hash;
        } else {
          prev = entry.entry_hash;
        }
      }
    }
  } catch (e) {
    console.error('Custody migration warning:', e.message);
  }

  // Add hash-chain columns to audit_logs if missing & backfill existing entries
  try {
    const alCols = getAll("PRAGMA table_info(audit_logs)");
    let addedAudit = false;
    if (!alCols.some(c => c.name === 'prev_hash')) {
      db.run('ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT');
      addedAudit = true;
    }
    if (!alCols.some(c => c.name === 'entry_hash')) {
      db.run('ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT');
      addedAudit = true;
    }
    if (addedAudit) {
      console.log('Migration: Added prev_hash/entry_hash columns to audit_logs.');
    }
    const unhashedAudit = getOne('SELECT COUNT(*) as c FROM audit_logs WHERE entry_hash IS NULL');
    if (unhashedAudit && unhashedAudit.c > 0) {
      const logs = getAll('SELECT * FROM audit_logs ORDER BY id ASC');
      let prev = 'GENESIS';
      for (const entry of logs) {
        if (!entry.entry_hash) {
          const hash = computeAuditHash({
            user_id: entry.user_id,
            action: entry.action,
            entity_type: entry.entity_type,
            entity_id: entry.entity_id,
            details: entry.details,
            ip_address: entry.ip_address,
            user_agent: entry.user_agent,
            prev_hash: prev,
            created_at: entry.created_at,
          });
          db.run('UPDATE audit_logs SET prev_hash=?, entry_hash=? WHERE id=?', [prev, hash, entry.id]);
          prev = hash;
        } else {
          prev = entry.entry_hash;
        }
      }
    }
  } catch (e) {
    console.error('Audit log migration warning:', e.message);
  }

  // Add trigger_type column to backups if missing
  try {
    const bCols = getAll("PRAGMA table_info(backups)");
    if (!bCols.some(c => c.name === 'trigger_type')) {
      db.run("ALTER TABLE backups ADD COLUMN trigger_type TEXT DEFAULT 'manual'");
      console.log('Migration: Added trigger_type column to backups.');
    }
  } catch (e) { /* ignore */ }

  // Ensure default system settings exist
  try {
    db.run("INSERT OR IGNORE INTO system_settings (key, value) VALUES ('auto_backup_enabled', 'true')");
    db.run("INSERT OR IGNORE INTO system_settings (key, value) VALUES ('auto_backup_interval_hours', '24')");
    db.run("INSERT OR IGNORE INTO system_settings (key, value) VALUES ('email_alerts_enabled', 'true')");
  } catch (e) { /* ignore */ }

  // Migrate notifications CHECK constraint to allow low/medium/high/critical safely
  try {
    const nTbl = getOne("SELECT sql FROM sqlite_master WHERE type='table' AND name='notifications'");
    if (nTbl && nTbl.sql && !nTbl.sql.includes("'high'")) {
      console.log('Migration: Expanding notifications severity constraint...');
      db.run('PRAGMA foreign_keys = OFF');
      db.run('ALTER TABLE notifications RENAME TO notifications_old');
      db.run(`CREATE TABLE notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        target_role TEXT,
        type TEXT NOT NULL,
        severity TEXT CHECK(severity IN ('low','medium','high','critical','info','success','warning')) NOT NULL DEFAULT 'low',
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        link TEXT,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);
      db.run('INSERT INTO notifications SELECT * FROM notifications_old');
      db.run('DROP TABLE notifications_old');
      db.run('PRAGMA foreign_keys = ON');
    }
  } catch (e) { console.error('Notifications migration warning:', e.message); }

  // Update users CHECK constraint to include 'viewer' without altering AUTOINCREMENT
  try {
    const tbl = getOne("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'");
    if (tbl && tbl.sql && !tbl.sql.includes("'viewer'")) {
      console.log('Migration: Updating users table to support viewer role...');
      db.run('PRAGMA foreign_keys = OFF');
      db.run('ALTER TABLE users RENAME TO users_old');
      db.run(`CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT CHECK(role IN ('admin','investigator','auditor','viewer')) NOT NULL DEFAULT 'investigator',
        avatar_url TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME
      )`);
      db.run('INSERT INTO users SELECT * FROM users_old');
      db.run('DROP TABLE users_old');
      db.run('PRAGMA foreign_keys = ON');
      console.log('Migration: Users table updated successfully.');
    }
  } catch (e2) {
    console.error('Migration warning:', e2.message);
  }
}

function seedIfEmpty() {
  const row = getOne('SELECT COUNT(*) as count FROM users');
  if (row && row.count > 0) return;

  console.log('Seeding database with initial data...');
  db.run('PRAGMA foreign_keys = OFF');
  const salt = bcrypt.genSaltSync(10);

  const insertUser = (u, e, p, n, r, d) => db.run('INSERT INTO users (username,email,password_hash,full_name,role,is_active,created_at) VALUES (?,?,?,?,?,1,?)', [u, e, bcrypt.hashSync(p, salt), n, r, d]);
  insertUser('admin', 'admin@forensicvault.com', 'admin123', 'Dr. Sarah Mitchell', 'admin', '2024-01-15 09:00:00');
  insertUser('investigator', 'investigator@forensicvault.com', 'invest123', 'Det. James Carter', 'investigator', '2024-02-01 10:30:00');
  insertUser('auditor', 'auditor@forensicvault.com', 'audit123', 'Rachel Nguyen', 'auditor', '2024-03-10 14:00:00');
  insertUser('viewer', 'viewer@forensicvault.com', 'viewer123', 'Alex Thompson', 'viewer', '2024-04-05 11:00:00');

  const insertCase = (cn,t,d,s,p,a,cb,ca,ua,cla) => db.run('INSERT INTO cases (case_number,title,description,status,priority,assigned_to,created_by,created_at,updated_at,closed_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [cn,t,d,s,p,a,cb,ca,ua,cla]);
  insertCase('FV-2024-0001','Cybercrime Investigation - Phishing Attack','Investigation into a large-scale phishing campaign targeting financial institutions. Multiple employee credentials were compromised through sophisticated spear-phishing emails.','in_progress','critical',2,1,'2024-01-20 08:30:00','2024-06-15 14:20:00',null);
  insertCase('FV-2024-0002','Data Breach Analysis - Corporate Espionage','Analysis of unauthorized data exfiltration from the R&D department. Over 50GB of proprietary data transferred to external servers.','open','high',2,1,'2024-03-05 11:00:00','2024-07-01 09:45:00',null);
  insertCase('FV-2024-0003','Ransomware Incident Response - Healthcare Network','Response to ransomware attack on metropolitan hospital network. Attack vector traced to compromised VPN credentials. Bitcoin ransom demand of 15 BTC.','closed','critical',2,1,'2024-02-14 06:15:00','2024-05-20 16:30:00','2024-05-20 16:30:00');
  insertCase('FV-2024-0004','Intellectual Property Theft - Source Code Leak','Investigation into unauthorized distribution of proprietary source code on public repositories.','in_progress','medium',2,1,'2024-04-10 09:00:00','2024-06-28 11:15:00',null);
  insertCase('FV-2024-0005','Financial Fraud - Cryptocurrency Laundering','Multi-jurisdictional investigation into cryptocurrency laundering. Estimated $2.3M in illicit funds traced across 47 wallets.','archived','low',null,1,'2023-11-01 13:00:00','2024-04-15 10:00:00','2024-04-01 17:00:00');

  db.run('INSERT INTO case_relationships (case_id_1, case_id_2, relationship_type, created_by) VALUES (1,2,?,1)', ['related']);
  db.run('INSERT INTO case_relationships (case_id_1, case_id_2, relationship_type, created_by) VALUES (1,3,?,1)', ['linked_investigation']);

  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
  const iA = (uid,act,et,eid,det,ip,d) => db.run('INSERT INTO audit_logs (user_id,action,entity_type,entity_id,details,ip_address,user_agent,created_at) VALUES (?,?,?,?,?,?,?,?)', [uid,act,et,eid,det,ip,ua,d]);
  iA(1,'LOGIN','user',1,'Admin logged in','192.168.1.10','2024-06-01 08:00:00');
  iA(1,'CREATE','case',1,'Created case FV-2024-0001','192.168.1.10','2024-01-20 08:30:00');
  iA(1,'CREATE','case',2,'Created case FV-2024-0002','192.168.1.10','2024-03-05 11:00:00');
  iA(2,'LOGIN','user',2,'Investigator logged in','192.168.1.25','2024-06-10 09:15:00');
  iA(2,'UPDATE','case',1,'Updated case status to in_progress','192.168.1.25','2024-06-15 14:20:00');
  iA(1,'CREATE','case',3,'Created case FV-2024-0003','192.168.1.10','2024-02-14 06:15:00');
  iA(2,'UPDATE','case',3,'Closed case FV-2024-0003','192.168.1.25','2024-05-20 16:30:00');
  iA(3,'LOGIN','user',3,'Auditor logged in','192.168.1.40','2024-07-01 10:00:00');
  iA(3,'VIEW','case',1,'Auditor reviewed case FV-2024-0001','192.168.1.40','2024-07-01 10:15:00');
  iA(1,'CREATE','user',3,'Created auditor account','192.168.1.10','2024-03-10 14:00:00');
  iA(1,'CREATE','case',4,'Created case FV-2024-0004','192.168.1.10','2024-04-10 09:00:00');
  iA(1,'CREATE','case',5,'Created case FV-2024-0005','192.168.1.10','2023-11-01 13:00:00');

  // Seed initial notifications
  db.run('INSERT INTO notifications (user_id, target_role, type, severity, title, message, link) VALUES (NULL, NULL, ?, ?, ?, ?, ?)',
    ['case_update', 'warning', 'Critical Case Active', 'Case FV-2024-0001 (Phishing Attack) is marked CRITICAL and In Progress.', '/cases/1']);
  db.run('INSERT INTO notifications (user_id, target_role, type, severity, title, message, link) VALUES (NULL, ?, ?, ?, ?, ?, ?)',
    ['admin', 'system', 'info', 'System Ready', 'Hash-linked Chain of Custody and Backup Ledger initialized.', '/backup']);

  console.log('Database seeded successfully.');
  db.run('PRAGMA foreign_keys = ON');
}

function appendCustodyEntry({ evidenceId, action, performedBy, details, ipAddress }) {
  const latest = getOne('SELECT entry_hash FROM chain_of_custody WHERE evidence_id=? ORDER BY id DESC LIMIT 1', [evidenceId]);
  const prevHash = latest?.entry_hash || 'GENESIS';
  const createdAt = new Date().toISOString();
  const entryHash = computeCustodyHash({
    evidence_id: evidenceId,
    action,
    performed_by: performedBy,
    details,
    ip_address: ipAddress,
    prev_hash: prevHash,
    created_at: createdAt,
  });

  const result = runInsert(
    `INSERT INTO chain_of_custody (evidence_id, action, performed_by, details, ip_address, prev_hash, entry_hash, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    [parseInt(evidenceId), action, performedBy, details || null, ipAddress || null, prevHash, entryHash, createdAt]
  );
  return getOne(`SELECT coc.*, u.full_name as performed_by_name, u.role as performed_by_role FROM chain_of_custody coc LEFT JOIN users u ON coc.performed_by=u.id WHERE coc.id=?`, [result.lastInsertRowid]);
}

function createAuditLog(userId, action, entityType, entityId, details, ipAddress, userAgent) {
  const latest = getOne('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1');
  const prevHash = latest?.entry_hash || 'GENESIS';
  const createdAt = new Date().toISOString();
  const entryHash = computeAuditHash({
    user_id: userId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
    ip_address: ipAddress,
    user_agent: userAgent,
    prev_hash: prevHash,
    created_at: createdAt,
  });

  db.run(
    'INSERT INTO audit_logs (user_id,action,entity_type,entity_id,details,ip_address,user_agent,prev_hash,entry_hash,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    sanitize([userId, action, entityType, entityId, details, ipAddress, userAgent, prevHash, entryHash, createdAt])
  );
  saveDb();
}

function getSetting(key, fallback = null) {
  const row = getOne('SELECT value FROM system_settings WHERE key = ?', [key]);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  runStmt(
    'INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP',
    [key, String(value)]
  );
}

function createNotification({ userId = null, targetRole = null, type = 'info', severity = 'info', title, message, link = null }) {
  const createdAt = new Date().toISOString();
  const result = runInsert(
    `INSERT INTO notifications (user_id, target_role, type, severity, title, message, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,0,?)`,
    [userId, targetRole, type, severity, title, message, link, createdAt]
  );
  const notification = getOne('SELECT * FROM notifications WHERE id=?', [result.lastInsertRowid]);
  if (notification) broadcastNotification(notification);
  return notification;
}

module.exports = {
  DB_PATH,
  initDatabase,
  reloadDatabase,
  getDb,
  saveDb,
  getOne,
  getAll,
  runStmt,
  runInsert,
  computeCustodyHash,
  computeAuditHash,
  appendCustodyEntry,
  createAuditLog,
  createNotification,
  getSetting,
  setSetting,
};
