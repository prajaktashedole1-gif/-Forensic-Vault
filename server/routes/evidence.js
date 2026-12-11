const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { getOne, getAll, runInsert, runStmt, appendCustodyEntry, createAuditLog, createNotification } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { dispatchEmailAlert } = require('../services/emailService');

const router = express.Router();
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Secure File Upload Policy
const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.vbs', '.vbe',
  '.ps1', '.psm1', '.sh', '.dll', '.sys', '.pif', '.jar', '.php', '.hta', '.cpl',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.txt', '.log', '.csv', '.json', '.xml', '.html', '.htm', '.eml', '.msg', '.md', '.yaml', '.yml',
  '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp',
  '.doc', '.docx', '.xls', '.xlsx', '.zip', '.pcap', '.pcapng',
]);

function sanitizeFilename(name) {
  return path.basename(String(name || 'evidence.bin')).replace(/[\x00-\x1f<>:"/\\|?*]/g, '_');
}

function validateFileSignature(filePath, ext) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(16);
  const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
  fs.closeSync(fd);
  if (bytesRead === 0) return { valid: true }; // allow 0-byte placeholder text logs if needed

  // Block MZ/PE Windows executables or ELF Linux binaries disguised under safe extensions
  if (bytesRead >= 2 && buf[0] === 0x4D && buf[1] === 0x5A) {
    return { valid: false, reason: 'Executable PE/MZ header blocked for security.' };
  }
  if (bytesRead >= 4 && buf[0] === 0x7F && buf[1] === 0x45 && buf[2] === 0x4C && buf[3] === 0x46) {
    return { valid: false, reason: 'Executable ELF binary header blocked for security.' };
  }

  if (ext === '.png') {
    const isPng = bytesRead >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
    if (!isPng) return { valid: false, reason: 'Invalid PNG file signature.' };
  } else if (ext === '.jpg' || ext === '.jpeg') {
    const isJpeg = bytesRead >= 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
    if (!isJpeg) return { valid: false, reason: 'Invalid JPEG file signature.' };
  } else if (ext === '.pdf') {
    const isPdf = bytesRead >= 5 && buf.slice(0, 5).toString('ascii') === '%PDF-';
    if (!isPdf) return { valid: false, reason: 'Invalid PDF header signature.' };
  } else if (ext === '.zip') {
    const isZip = bytesRead >= 4 && buf[0] === 0x50 && buf[1] === 0x4B && (buf[2] === 0x03 || buf[2] === 0x05);
    if (!isZip) return { valid: false, reason: 'Invalid ZIP archive signature.' };
  }
  return { valid: true };
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(sanitizeFilename(file.originalname)).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(sanitizeFilename(file.originalname)).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', `Executable or unsafe file type "${ext}" is blocked.`));
    }
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', `Unsupported file extension "${ext || 'none'}". Allowed: TXT, EML, LOG, CSV, JSON, PDF, PNG, JPG, ZIP, PCAP, etc.`));
    }
    cb(null, true);
  },
});

function handleUploadMiddleware(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large. Maximum size is 50MB.' });
      return res.status(400).json({ error: err.field || err.message || 'Invalid file upload.' });
    }
    next();
  });
}

router.use(authenticateToken);

function computeFileHash(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function extractMetadata(filePath, originalName, mimetype, fileSize) {
  const stats = fs.statSync(filePath);
  const ext = path.extname(originalName).toLowerCase();

  const metadata = {
    file_name: originalName,
    file_extension: ext || 'unknown',
    file_type: mimetype || 'application/octet-stream',
    file_size_bytes: fileSize,
    file_size_readable: formatFileSize(fileSize),
    created_at: stats.birthtime ? stats.birthtime.toISOString() : null,
    modified_at: stats.mtime ? stats.mtime.toISOString() : null,
    accessed_at: stats.atime ? stats.atime.toISOString() : null,
  };

  if (['.txt', '.log', '.csv', '.json', '.xml', '.html', '.htm', '.eml', '.msg', '.md', '.yaml', '.yml'].includes(ext)) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      metadata.line_count = content.split('\n').length;
      metadata.word_count = content.split(/\s+/).filter(w => w.length > 0).length;
      metadata.character_count = content.length;
      metadata.encoding = 'utf-8';
    } catch (e) { /* binary */ }
  }

  if (ext === '.pdf') {
    try {
      const header = Buffer.alloc(1024);
      const fd = fs.openSync(filePath, 'r');
      fs.readSync(fd, header, 0, 1024, 0);
      fs.closeSync(fd);
      const headerStr = header.toString('utf8', 0, 1024);
      const versionMatch = headerStr.match(/%PDF-(\d+\.\d+)/);
      if (versionMatch) metadata.pdf_version = versionMatch[1];
    } catch (e) { /* ignore */ }
  }

  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext)) {
    metadata.media_type = 'image';
    try {
      const buf = fs.readFileSync(filePath);
      if (ext === '.png' && buf.length >= 24) {
        metadata.width = buf.readUInt32BE(16);
        metadata.height = buf.readUInt32BE(20);
      } else if (['.jpg', '.jpeg'].includes(ext)) {
        let offset = 2;
        while (offset < buf.length - 8) {
          if (buf[offset] !== 0xFF) break;
          const marker = buf[offset + 1];
          if (marker === 0xC0 || marker === 0xC2) {
            metadata.height = buf.readUInt16BE(offset + 5);
            metadata.width = buf.readUInt16BE(offset + 7);
            break;
          }
          const segLen = buf.readUInt16BE(offset + 2);
          offset += segLen + 2;
        }
      }
    } catch (e) { /* ignore */ }
  }

  return metadata;
}

// GET /api/evidence/check-duplicate/:hash
router.get('/check-duplicate/:hash', (req, res) => {
  try {
    const hash = String(req.params.hash || '').trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      return res.status(400).json({ error: 'Invalid SHA-256 hash format.' });
    }
    const matches = getAll(
      `SELECT e.id, e.original_name, e.case_id, e.file_size, e.created_at, e.is_verified,
        c.case_number, c.title as case_title, u.full_name as uploaded_by_name
       FROM evidence e
       LEFT JOIN cases c ON e.case_id = c.id
       LEFT JOIN users u ON e.uploaded_by = u.id
       WHERE LOWER(e.sha256_hash) = ?
       ORDER BY e.created_at DESC`,
      [hash]
    );
    res.json({ is_duplicate: matches.length > 0, count: matches.length, matches });
  } catch (err) {
    console.error('Duplicate check error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/evidence/duplicates
router.get('/duplicates', (req, res) => {
  try {
    const groups = getAll(`
      SELECT LOWER(sha256_hash) as sha256_hash, COUNT(*) as copy_count
      FROM evidence
      GROUP BY LOWER(sha256_hash)
      HAVING COUNT(*) > 1
    `);

    const duplicateGroups = groups.map(g => {
      const items = getAll(
        `SELECT e.id, e.original_name, e.case_id, e.file_size, e.file_type, e.created_at, e.is_verified,
          c.case_number, c.title as case_title, u.full_name as uploaded_by_name
         FROM evidence e
         LEFT JOIN cases c ON e.case_id = c.id
         LEFT JOIN users u ON e.uploaded_by = u.id
         WHERE LOWER(e.sha256_hash) = ?
         ORDER BY e.created_at ASC`,
        [g.sha256_hash]
      );
      return { sha256_hash: g.sha256_hash, copy_count: g.copy_count, items };
    });

    res.json({ duplicate_groups: duplicateGroups, total_groups: duplicateGroups.length });
  } catch (err) {
    console.error('List duplicates error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/evidence
router.get('/', (req, res) => {
  try {
    const {
      page = 1, limit = 10, search = '', case_id = '',
      file_type = '', verified = '', tag = '', date_from = '', date_to = '',
      duplicates_only = '', sort = 'created_at', order = 'DESC',
    } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (search) {
      where.push('(e.original_name LIKE ? OR e.sha256_hash LIKE ? OR e.description LIKE ? OR e.tags LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    if (case_id) { where.push('e.case_id = ?'); params.push(parseInt(case_id, 10)); }
    if (verified === '1' || verified === '0') { where.push('e.is_verified = ?'); params.push(parseInt(verified, 10)); }
    if (tag) { where.push('e.tags LIKE ?'); params.push(`%${tag}%`); }
    if (date_from) { where.push('date(e.created_at) >= date(?)'); params.push(date_from); }
    if (date_to) { where.push('date(e.created_at) <= date(?)'); params.push(date_to); }
    if (file_type === 'image') {
      where.push("e.file_type LIKE 'image/%'");
    } else if (file_type === 'pdf') {
      where.push("(e.file_type LIKE '%pdf%' OR LOWER(e.original_name) LIKE '%.pdf')");
    } else if (file_type === 'text') {
      where.push("(e.file_type LIKE 'text/%' OR LOWER(e.original_name) LIKE '%.eml' OR LOWER(e.original_name) LIKE '%.log' OR LOWER(e.original_name) LIKE '%.json' OR LOWER(e.original_name) LIKE '%.csv')");
    } else if (file_type === 'other') {
      where.push("(e.file_type NOT LIKE 'image/%' AND e.file_type NOT LIKE '%pdf%' AND e.file_type NOT LIKE 'text/%')");
    }
    if (duplicates_only === 'true' || duplicates_only === '1') {
      where.push('LOWER(e.sha256_hash) IN (SELECT LOWER(sha256_hash) FROM evidence GROUP BY LOWER(sha256_hash) HAVING COUNT(*) > 1)');
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';
    const validSorts = ['created_at', 'original_name', 'file_size', 'file_type'];
    const sortCol = validSorts.includes(sort) ? sort : 'created_at';
    const sortOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const total = getOne(`SELECT COUNT(*) as total FROM evidence e ${whereClause}`, params).total;
    const evidence = getAll(`
      SELECT e.*, u.full_name as uploaded_by_name, c.case_number, c.title as case_title,
        (SELECT COUNT(*) FROM evidence e2 WHERE LOWER(e2.sha256_hash) = LOWER(e.sha256_hash)) as hash_occurrences
      FROM evidence e LEFT JOIN users u ON e.uploaded_by=u.id LEFT JOIN cases c ON e.case_id=c.id
      ${whereClause} ORDER BY e.${sortCol} ${sortOrder} LIMIT ? OFFSET ?
    `, [...params, limitNum, offset]);

    res.json({ evidence, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (err) { console.error('List evidence error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });

    const item = getOne(`
      SELECT e.*, u.full_name as uploaded_by_name, c.case_number, c.title as case_title
      FROM evidence e LEFT JOIN users u ON e.uploaded_by=u.id LEFT JOIN cases c ON e.case_id=c.id WHERE e.id=?
    `, [id]);
    if (!item) return res.status(404).json({ error: 'Evidence not found.' });

    if (item.metadata) {
      try { item.metadata = JSON.parse(item.metadata); } catch (e) { item.metadata = null; }
    }

    const custody = getAll(
      `SELECT coc.*, u.full_name as performed_by_name, u.role as performed_by_role
       FROM chain_of_custody coc LEFT JOIN users u ON coc.performed_by=u.id
       WHERE coc.evidence_id=? ORDER BY coc.id DESC`,
      [id]
    );

    const duplicates = getAll(
      `SELECT e.id, e.original_name, e.case_id, e.created_at, c.case_number, c.title as case_title
       FROM evidence e LEFT JOIN cases c ON e.case_id=c.id
       WHERE LOWER(e.sha256_hash)=LOWER(?) AND e.id != ?
       ORDER BY e.created_at DESC`,
      [item.sha256_hash, item.id]
    );

    const analysis = getOne(`SELECT ea.*, u.full_name as analyzed_by_name FROM evidence_analysis ea LEFT JOIN users u ON ea.analyzed_by=u.id WHERE ea.evidence_id=? ORDER BY ea.created_at DESC LIMIT 1`, [id]);
    if (analysis && analysis.findings) {
      try { analysis.findings = JSON.parse(analysis.findings); } catch (e) { /* keep */ }
    }

    res.json({ evidence: item, custody, duplicates, analysis });
  } catch (err) { console.error('Get evidence error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/upload', requireRole('admin', 'investigator'), handleUploadMiddleware, (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
    const safeOriginalName = sanitizeFilename(req.file.originalname);
    const ext = path.extname(safeOriginalName).toLowerCase();

    // Magic-byte validation on disk
    const sigCheck = validateFileSignature(req.file.path, ext);
    if (!sigCheck.valid) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: sigCheck.reason });
    }

    const { case_id, description, tags } = req.body;
    const caseIdNum = parseInt(case_id, 10);
    if (!Number.isInteger(caseIdNum) || caseIdNum <= 0) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Valid Case ID is required.' });
    }

    const caseItem = getOne('SELECT id, case_number, assigned_to, created_by FROM cases WHERE id = ?', [caseIdNum]);
    if (!caseItem) { fs.unlinkSync(req.file.path); return res.status(404).json({ error: 'Case not found.' }); }

    const sha256Hash = computeFileHash(req.file.path);

    const duplicates = getAll(
      `SELECT e.id, e.original_name, e.case_id, e.created_at, c.case_number, c.title as case_title
       FROM evidence e LEFT JOIN cases c ON e.case_id=c.id
       WHERE LOWER(e.sha256_hash) = LOWER(?)`,
      [sha256Hash]
    );

    const metadata = extractMetadata(req.file.path, safeOriginalName, req.file.mimetype, req.file.size);
    const metadataJson = JSON.stringify(metadata);

    const result = runInsert(
      `INSERT INTO evidence (case_id, file_name, original_name, file_size, file_type, sha256_hash, description, tags, uploaded_by, storage_path, metadata) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [caseIdNum, req.file.filename, safeOriginalName, req.file.size, req.file.mimetype || 'application/octet-stream', sha256Hash, description || null, tags || null, req.user.id, req.file.path, metadataJson]
    );

    const evidenceId = result.lastInsertRowid;
    appendCustodyEntry({
      evidenceId,
      action: 'uploaded',
      performedBy: req.user.id,
      details: `File "${safeOriginalName}" uploaded to case ${caseItem.case_number}`,
      ipAddress: req.ip,
    });

    createAuditLog(req.user.id, 'UPLOAD', 'evidence', evidenceId, `Uploaded "${safeOriginalName}" (SHA-256: ${sha256Hash})`, req.ip, req.headers['user-agent']);
    runStmt('UPDATE cases SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [caseIdNum]);

    createNotification({
      type: duplicates.length > 0 ? 'duplicate_alert' : 'evidence_upload',
      severity: duplicates.length > 0 ? 'warning' : 'info',
      title: duplicates.length > 0 ? `Duplicate Evidence Detected` : `New Evidence Uploaded`,
      message: duplicates.length > 0
        ? `"${safeOriginalName}" uploaded to ${caseItem.case_number} matches ${duplicates.length} existing record(s) by SHA-256.`
        : `${req.user.full_name} uploaded "${safeOriginalName}" to ${caseItem.case_number}.`,
      link: `/evidence/${evidenceId}`,
    });

    if (duplicates.length > 0) {
      dispatchEmailAlert({
        eventType: 'duplicate_alert',
        subject: `[Forensic Vault] Duplicate SHA-256 Evidence Detected (${caseItem.case_number})`,
        body: `Uploaded file "${safeOriginalName}" in case ${caseItem.case_number} matches ${duplicates.length} existing vault record(s).\nSHA-256: ${sha256Hash}`,
      });
    }

    const evidence = getOne(`SELECT e.*, u.full_name as uploaded_by_name, c.case_number FROM evidence e LEFT JOIN users u ON e.uploaded_by=u.id LEFT JOIN cases c ON e.case_id=c.id WHERE e.id=?`, [evidenceId]);
    if (evidence && evidence.metadata) {
      try { evidence.metadata = JSON.parse(evidence.metadata); } catch (e) { /* keep */ }
    }

    res.status(201).json({
      evidence,
      duplicate_detected: duplicates.length > 0,
      duplicates,
    });
  } catch (err) {
    console.error('Upload evidence error:', err);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.get('/:id/download', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const item = getOne('SELECT * FROM evidence WHERE id = ?', [id]);
    if (!item) return res.status(404).json({ error: 'Evidence not found.' });
    if (!fs.existsSync(item.storage_path)) return res.status(404).json({ error: 'File not found on disk.' });

    appendCustodyEntry({
      evidenceId: item.id,
      action: 'downloaded',
      performedBy: req.user.id,
      details: `Downloaded by ${req.user.full_name}`,
      ipAddress: req.ip,
    });
    createAuditLog(req.user.id, 'DOWNLOAD', 'evidence', item.id, `Downloaded "${item.original_name}"`, req.ip, req.headers['user-agent']);
    res.download(item.storage_path, item.original_name);
  } catch (err) { console.error('Download error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

// GET /api/evidence/:id/preview — Safe inline preview for images, PDFs, and text-based files
router.get('/:id/preview', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const item = getOne('SELECT * FROM evidence WHERE id = ?', [id]);
    if (!item) return res.status(404).json({ error: 'Evidence not found.' });
    if (!fs.existsSync(item.storage_path)) return res.status(404).json({ error: 'File not found on disk.' });

    const ext = path.extname(item.original_name).toLowerCase();
    const imageExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'];
    const textExts = ['.txt', '.log', '.csv', '.json', '.xml', '.html', '.htm', '.eml', '.msg', '.md', '.yaml', '.yml'];

    if (imageExts.includes(ext) || (item.file_type || '').startsWith('image/')) {
      res.setHeader('Content-Type', item.file_type || 'image/png');
      res.setHeader('Content-Disposition', 'inline');
      return fs.createReadStream(item.storage_path).pipe(res);
    }

    if (ext === '.pdf' || item.file_type === 'application/pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline');
      return fs.createReadStream(item.storage_path).pipe(res);
    }

    if (textExts.includes(ext) || (item.file_type || '').startsWith('text/') || ['application/json', 'application/xml'].includes(item.file_type)) {
      const MAX_PREVIEW = 100 * 1024;
      const stat = fs.statSync(item.storage_path);
      const fd = fs.openSync(item.storage_path, 'r');
      const len = Math.min(stat.size, MAX_PREVIEW);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, 0);
      fs.closeSync(fd);
      return res.json({
        kind: 'text',
        content: buf.toString('utf8'),
        truncated: stat.size > MAX_PREVIEW,
        total_bytes: stat.size,
      });
    }

    return res.json({ kind: 'unsupported', message: `Inline preview is not available for ${ext || item.file_type} files. Use Download to inspect locally.` });
  } catch (err) {
    console.error('Preview error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.post('/:id/verify', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const item = getOne('SELECT * FROM evidence WHERE id = ?', [id]);
    if (!item) return res.status(404).json({ error: 'Evidence not found.' });
    if (!fs.existsSync(item.storage_path)) return res.status(404).json({ error: 'File not found on disk.' });

    const currentHash = computeFileHash(item.storage_path);
    const isVerified = currentHash === item.sha256_hash;
    runStmt('UPDATE evidence SET is_verified = ? WHERE id = ?', [isVerified ? 1 : 0, item.id]);

    const verifyDetails = isVerified
      ? `Integrity VERIFIED — hash matches (${currentHash.substring(0, 16)}...)`
      : `INTEGRITY MISMATCH! Stored: ${item.sha256_hash.substring(0, 16)}..., Current: ${currentHash.substring(0, 16)}...`;

    appendCustodyEntry({
      evidenceId: item.id,
      action: 'verified',
      performedBy: req.user.id,
      details: verifyDetails,
      ipAddress: req.ip,
    });

    createAuditLog(req.user.id, 'VERIFY', 'evidence', item.id,
      `Verification ${isVerified ? 'PASSED' : 'FAILED'} for "${item.original_name}"`, req.ip, req.headers['user-agent']);

    if (!isVerified) {
      createNotification({
        type: 'integrity_alert',
        severity: 'critical',
        title: `INTEGRITY MISMATCH ALERT`,
        message: `SHA-256 verification FAILED for "${item.original_name}". Potential tampering detected!`,
        link: `/evidence/${item.id}`,
      });
      dispatchEmailAlert({
        eventType: 'integrity_alert',
        subject: `[CRITICAL] Forensic Vault Integrity Mismatch: ${item.original_name}`,
        body: `SHA-256 verification FAILED for "${item.original_name}" (ID #${item.id}).\nStored: ${item.sha256_hash}\nCurrent: ${currentHash}\nVerified By: ${req.user.full_name}`,
      });
    }

    const verifyCount = getOne('SELECT COUNT(*) as count FROM chain_of_custody WHERE evidence_id=? AND action=?', [item.id, 'verified']);

    res.json({
      verified: isVerified,
      status: isVerified ? 'VERIFIED' : 'INTEGRITY MISMATCH',
      stored_hash: item.sha256_hash,
      current_hash: currentHash,
      verification_count: verifyCount ? verifyCount.count : 1,
      verified_at: new Date().toISOString(),
      verified_by: req.user.full_name,
      message: isVerified ? 'Evidence integrity verified successfully.' : 'WARNING: Integrity check FAILED. Evidence may have been tampered with.',
    });
  } catch (err) { console.error('Verify error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.delete('/:id', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const item = getOne('SELECT e.*, c.assigned_to, c.created_by FROM evidence e LEFT JOIN cases c ON e.case_id=c.id WHERE e.id = ?', [id]);
    if (!item) return res.status(404).json({ error: 'Evidence not found.' });

    if (req.user.role === 'investigator' && item.uploaded_by !== req.user.id && item.assigned_to !== req.user.id && item.created_by !== req.user.id) {
      return res.status(403).json({ error: 'Investigators can only delete evidence from their assigned or uploaded items.' });
    }

    if (fs.existsSync(item.storage_path)) fs.unlinkSync(item.storage_path);
    runStmt('DELETE FROM evidence WHERE id = ?', [item.id]);
    createAuditLog(req.user.id, 'DELETE', 'evidence', item.id, `Deleted "${item.original_name}"`, req.ip, req.headers['user-agent']);
    res.json({ message: `Evidence "${item.original_name}" deleted.` });
  } catch (err) { console.error('Delete evidence error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
