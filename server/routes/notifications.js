const express = require('express');
const jwt = require('jsonwebtoken');
const { getOne, getAll, runStmt } = require('../database');
const { authenticateToken, requireRole, JWT_SECRET } = require('../middleware/auth');
const { addClient, removeClient } = require('../services/notificationBus');
const { dispatchEmailAlert } = require('../services/emailService');

const router = express.Router();

function normalizePriority(sev) {
  if (sev === 'critical') return 'critical';
  if (sev === 'high' || sev === 'warning') return 'high';
  if (sev === 'medium') return 'medium';
  return 'low';
}

// SSE stream endpoint (accepts ?token=... or Authorization header)
router.get('/stream', (req, res) => {
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(' ')[1]);
  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  let user;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    user = getOne('SELECT id, username, role, is_active FROM users WHERE id = ?', [decoded.userId]);
    if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid user.' });
    if (decoded.jti) {
      const s = getOne('SELECT revoked FROM user_sessions WHERE jti = ?', [decoded.jti]);
      if (s && s.revoked) return res.status(401).json({ error: 'Session revoked.' });
    }
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ status: 'connected', userId: user.id })}\n\n`);

  const client = { res, userId: user.id, role: user.role };
  addClient(client);

  const heartbeat = setInterval(() => {
    try { res.write(': keep-alive\n\n'); } catch { /* closed */ }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient(client);
  });
});

router.use(authenticateToken);

// GET /api/notifications/preferences — Get current user's notification preferences
router.get('/preferences', (req, res) => {
  try {
    let prefs = getOne('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user.id]);
    if (!prefs) {
      runStmt('INSERT OR IGNORE INTO notification_preferences (user_id) VALUES (?)', [req.user.id]);
      prefs = getOne('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user.id]);
    }
    res.json({ preferences: prefs });
  } catch (err) {
    console.error('Get preferences error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/notifications/preferences — Update current user's notification preferences
router.put('/preferences', (req, res) => {
  try {
    const { critical_alerts, high_alerts, medium_alerts, low_alerts, email_enabled, sse_enabled } = req.body;
    runStmt('INSERT OR IGNORE INTO notification_preferences (user_id) VALUES (?)', [req.user.id]);
    runStmt(
      `UPDATE notification_preferences SET
        critical_alerts = COALESCE(?, critical_alerts),
        high_alerts = COALESCE(?, high_alerts),
        medium_alerts = COALESCE(?, medium_alerts),
        low_alerts = COALESCE(?, low_alerts),
        email_enabled = COALESCE(?, email_enabled),
        sse_enabled = COALESCE(?, sse_enabled),
        updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?`,
      [
        critical_alerts !== undefined ? (critical_alerts ? 1 : 0) : null,
        high_alerts !== undefined ? (high_alerts ? 1 : 0) : null,
        medium_alerts !== undefined ? (medium_alerts ? 1 : 0) : null,
        low_alerts !== undefined ? (low_alerts ? 1 : 0) : null,
        email_enabled !== undefined ? (email_enabled ? 1 : 0) : null,
        sse_enabled !== undefined ? (sse_enabled ? 1 : 0) : null,
        req.user.id,
      ]
    );
    const prefs = getOne('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user.id]);
    res.json({ preferences: prefs, message: 'Notification preferences saved.' });
  } catch (err) {
    console.error('Update preferences error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/notifications — Get notifications with optional ?priority= & ?status=unread|read
router.get('/', (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
    const priority = req.query.priority || '';
    const status = req.query.status || '';

    const where = ['(user_id IS NULL OR user_id = ?)', '(target_role IS NULL OR target_role = ?)'];
    const params = [req.user.id, req.user.role];

    if (status === 'unread') where.push('is_read = 0');
    else if (status === 'read') where.push('is_read = 1');

    if (priority === 'critical') where.push("severity = 'critical'");
    else if (priority === 'high') where.push("severity IN ('high','warning')");
    else if (priority === 'medium') where.push("severity = 'medium'");
    else if (priority === 'low') where.push("severity IN ('low','info','success')");

    const raw = getAll(
      `SELECT * FROM notifications WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`,
      [...params, limit]
    );
    const notifications = raw.map(n => ({ ...n, priority: normalizePriority(n.severity) }));

    const unreadRow = getOne(
      `SELECT COUNT(*) as count FROM notifications
       WHERE is_read = 0 AND (user_id IS NULL OR user_id = ?) AND (target_role IS NULL OR target_role = ?)`,
      [req.user.id, req.user.role]
    );
    res.json({ notifications, unread_count: unreadRow ? unreadRow.count : 0 });
  } catch (err) {
    console.error('List notifications error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', (req, res) => {
  try {
    runStmt(
      `UPDATE notifications SET is_read = 1
       WHERE (user_id IS NULL OR user_id = ?) AND (target_role IS NULL OR target_role = ?)`,
      [req.user.id, req.user.role]
    );
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Read all notifications error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', (req, res) => {
  try {
    const notif = getOne('SELECT * FROM notifications WHERE id = ?', [req.params.id]);
    if (!notif) return res.status(404).json({ error: 'Notification not found.' });
    runStmt('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    console.error('Read notification error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// PUT /api/notifications/:id/unread
router.put('/:id/unread', (req, res) => {
  try {
    const notif = getOne('SELECT * FROM notifications WHERE id = ?', [req.params.id]);
    if (!notif) return res.status(404).json({ error: 'Notification not found.' });
    runStmt('UPDATE notifications SET is_read = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notification marked as unread.' });
  } catch (err) {
    console.error('Unread notification error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/notifications/emails — View dispatched/logged email alerts
router.get('/emails', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const emails = getAll('SELECT * FROM email_alerts ORDER BY id DESC LIMIT 50');
    res.json({ emails });
  } catch (err) {
    console.error('List email alerts error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/notifications/test-email — Trigger test email alert (Admin only)
router.post('/test-email', requireRole('admin'), async (req, res) => {
  try {
    const dispatched = await dispatchEmailAlert({
      eventType: 'system_test',
      subject: '[Forensic Vault] Test Email Alert Verification',
      body: `This is an automated test email alert triggered by ${req.user.full_name} (${req.user.email}) at ${new Date().toISOString()}.`,
      recipientEmails: req.body?.recipient ? [String(req.body.recipient)] : null,
    });
    res.json({ message: `Dispatched ${dispatched.length} email alert(s).`, dispatched });
  } catch (err) {
    console.error('Test email error:', err);
    res.status(500).json({ error: 'Failed to dispatch test email.' });
  }
});

module.exports = router;
